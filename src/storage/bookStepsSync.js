// The steps copied from the books, kept in the player's PRIVATE repository (storage/privateSource.js): one small file per case,
// passaggi/<collection>/<number>.json, so that two devices working on different cases never meet. Written with a key of its own
// that can write (typed once, kept in this browser, sent only to api.github.com, in a header); read with either key.
//
// Two devices that changed the SAME case: the one edited last wins, whole (the other version stays in the history of the repository).
import { getSource, keysToRead } from "./privateSource.js";
import { caseAt, getBookSteps, pendingBookSteps, placeOfCase, putBookSteps, setStuckCases } from "./bookStepsStore.js";
import { recentSolves } from "./solveHistoryStore.js";
import * as store from "./puzzleStore.js";
import { deductionsProblems } from "../model/deductions.js";
import { bookProgress } from "../model/bookSteps.js";
import { t } from "../i18n/i18n.js";

const API = "https://api.github.com";
const FOLDER = "passaggi";
const FORMAT = "murdoku-book-steps";
const STUCK_FILE = `${FOLDER}/bloccati.json`;
const TIMES_FILE = `${FOLDER}/tempi.json`;
const AT_ONCE = 6;

export const canSaveBookSteps = () => !!getSource()?.writeToken;

const encode = (text) => {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
};
const decode = (base64) => new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

class GitHubError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// `token`: a key, or a list of keys to try in turn when GitHub refuses one.
async function call(source, path, { token, method = "GET", body, fetchImpl }) {
  const url = `${API}/repos/${source.repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
  const [key, ...others] = [token].flat();
  let response;
  try {
    response = await fetchImpl(url, {
      method,
      headers: { Authorization: `Bearer ${key}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      body: body && JSON.stringify(body),
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  } catch {
    throw new GitHubError(0, t("Impossibile raggiungere GitHub: controlla la connessione."));
  }
  if (response.ok) return response.json();
  const { status } = response;
  if (status === 401 && others.length > 0) return call(source, path, { token: others, method, body, fetchImpl });
  if (status === 401) throw new GitHubError(status, t("GitHub ha rifiutato la chiave: è scaduta o sbagliata."));
  if (status === 403)
    throw new GitHubError(status, t("La chiave non può scrivere in questo repository: serve il permesso «Contents: read and write»."));
  throw new GitHubError(status, t("GitHub ha risposto con un errore ({n}).", { n: status }));
}

// A key just typed in the window: does GitHub know it, and does it see the repository? Throws a sentence for the person when not.
// (Whether it can write is only known by writing: `call` says it then.)
export async function checkKey(repo, key, { fetchImpl = globalThis.fetch } = {}) {
  try {
    await call({ repo }, "", { token: key, fetchImpl });
  } catch (err) {
    if (err.status === 404)
      throw new Error(t("La chiave è valida, ma non vede il repository {repo}: sceglilo in «Repository access».", { repo }));
    if (err.status === 401) throw new Error(t("GitHub non riconosce questa chiave: ricopiala per intero, col bottone di copia."));
    throw err;
  }
}

// A file with its version: { data, sha }, or null when there is none (or it is not one of ours).
async function readFile(source, path, options) {
  try {
    const file = await call(source, path, options);
    return { sha: file.sha, data: JSON.parse(decode(file.content ?? "")) };
  } catch (err) {
    if (err.status === 404) return null;
    if (err instanceof SyntaxError) return null;
    throw err;
  }
}

const recordOf = ({ data, sha }) =>
  data?.format === FORMAT && typeof data.editedAt === "string" && data.book
    ? { editedAt: data.editedAt, book: data.book, checks: data.checks ?? {}, sha, savedAt: data.editedAt }
    : null;

// Takes in what is on GitHub for a case, unless what is here was edited later. Returns whether anything changed here.
function takeIn(id, remote) {
  const puzzle = store.get(id);
  if (!remote || !puzzle || deductionsProblems({ ...puzzle, deductions: remote.book }).length > 0) return false;
  const local = getBookSteps(id);
  if (local && local.editedAt >= remote.editedAt) {
    if (local.sha !== remote.sha) putBookSteps(id, { ...local, sha: remote.sha });
    return false;
  }
  putBookSteps(id, remote, bookProgress(puzzle, remote.book));
  return true;
}

// Saves the steps of one case. Returns "saved" | "nothing" | "newer" (GitHub had a later version: it is here now).
export async function saveBookSteps(id, { fetchImpl = globalThis.fetch } = {}) {
  const source = getSource();
  const place = placeOfCase(id);
  const token = source?.writeToken;
  if (!token || !place) return "nothing";
  const path = `${FOLDER}/${place.collection}/${place.number}.json`;
  const options = { token, fetchImpl };
  for (let attempt = 0; attempt < 3; attempt++) {
    const record = getBookSteps(id);
    if (!record || record.savedAt === record.editedAt) return "nothing";
    const { editedAt, book, checks } = record;
    const title = store.get(id)?.title ?? place.number;
    const content = encode(`${JSON.stringify({ format: FORMAT, version: 1, title, editedAt, book, checks })}\n`);
    try {
      const done = await call(source, path, {
        ...options,
        method: "PUT",
        body: { message: `Passaggi: ${place.collection}, ${title}`, content, ...(record.sha ? { sha: record.sha } : {}) },
      });
      const now = getBookSteps(id); // (it may have been edited again while it was being sent)
      if (now) putBookSteps(id, { ...now, sha: done.content?.sha, savedAt: editedAt });
      return "saved";
    } catch (err) {
      // 409, 422: the file there is not the version this record comes from
      if (err.status !== 409 && err.status !== 422 && !(err.status === 404 && record.sha)) throw err;
      const there = await readFile(source, path, options);
      if (!there) putBookSteps(id, { ...record, sha: undefined });
      else if (takeIn(id, recordOf(there))) return "newer";
      else putBookSteps(id, { ...getBookSteps(id), sha: there.sha });
    }
  }
  throw new Error(t("Il file su GitHub continua a cambiare: riprova tra poco."));
}

// Everything still to be saved, one case after the other (GitHub refuses two writes at once on a branch).
export async function savePendingBookSteps(options = {}) {
  let saved = 0;
  if (canSaveBookSteps()) for (const id of pendingBookSteps()) if ((await saveBookSteps(id, options)) === "saved") saved++;
  return saved;
}

// Brings in what other devices saved, for the collections that are here (`keys`). Only the files that changed are read.
export async function fetchBookSteps(keys, { fetchImpl = globalThis.fetch } = {}) {
  const source = getSource();
  if (!source) return 0;
  const options = { token: keysToRead(source), fetchImpl };
  let changed = 0;
  for (const key of keys) {
    let files;
    try {
      files = await call(source, `${FOLDER}/${key}`, options);
    } catch (err) {
      if (err.status === 404) continue; // nothing written yet for this book
      throw err;
    }
    const wanted = (Array.isArray(files) ? files : []).filter(
      ({ name, sha }) => /^\d+\.json$/.test(name) && getBookSteps(caseAt(key, name.slice(0, -5)))?.sha !== sha
    );
    for (let i = 0; i < wanted.length; i += AT_ONCE) {
      const read = await Promise.all(wanted.slice(i, i + AT_ONCE).map(({ name }) => readFile(source, `${FOLDER}/${key}/${name}`, options)));
      read.forEach((file, j) => {
        if (file && takeIn(caseAt(key, wanted[i + j].name.slice(0, -5)), recordOf(file))) changed++;
      });
    }
  }
  const stuck = await readFile(source, STUCK_FILE, options);
  if (stuck?.data && typeof stuck.data === "object") setStuckCases(stuck.data);
  return changed;
}

// The player's own times on the cases of the collections, when they chose to keep them (`shareTimes`): added to those already there.
export async function saveTimes({ fetchImpl = globalThis.fetch } = {}) {
  const source = getSource();
  if (!source?.writeToken || !source.shareTimes) return 0;
  const mine = recentSolves(200)
    .map((s) => ({ place: placeOfCase(s.key.replace(/^puzzle:/, "")), s }))
    .filter(({ place }) => place)
    .map(({ place, s }) => ({
      case: `${place.collection}/${place.number}`,
      at: s.at,
      seconds: s.elapsedSeconds,
      hints: s.hintsUsed,
      checks: s.checks ?? 0,
    }));
  const options = { token: source.writeToken, fetchImpl };
  for (let attempt = 0; attempt < 3; attempt++) {
    const there = await readFile(source, TIMES_FILE, options);
    const known = Array.isArray(there?.data?.solves) ? there.data.solves : [];
    const seen = new Set(known.map((s) => `${s.case} ${s.at}`));
    const fresh = mine.filter((s) => !seen.has(`${s.case} ${s.at}`));
    if (fresh.length === 0) return 0;
    const solves = [...known, ...fresh].sort((a, b) => a.at - b.at);
    const content = encode(`${JSON.stringify({ format: "murdoku-times", version: 1, solves }, null, 1)}\n`);
    try {
      await call(source, TIMES_FILE, {
        ...options,
        method: "PUT",
        body: { message: "Tempi dei casi", content, ...(there ? { sha: there.sha } : {}) },
      });
      return fresh.length;
    } catch (err) {
      if (err.status !== 409 && err.status !== 422) throw err;
    }
  }
  return 0;
}
