// I passaggi del libro salvati nel repository privato (storage/bookStepsSync.js), con un GitHub finto.
import { useBackendForTests } from "../src/storage/storage.js";
import * as store from "../src/storage/puzzleStore.js";
import { getSource, saveSource, saveWriteToken } from "../src/storage/privateSource.js";
import {
  bookStepsIndex,
  getBookSteps,
  isStuckCase,
  nextToWrite,
  placeOfCase,
  putBookSteps,
  setStuckCases,
} from "../src/storage/bookStepsStore.js";
import {
  canSaveBookSteps,
  checkKey,
  fetchBookSteps,
  saveBookSteps,
  savePendingBookSteps,
  saveTimes,
} from "../src/storage/bookStepsSync.js";
import { recordSolveEntry } from "../src/storage/solveHistoryStore.js";
import { addFact, addGroup, emptyBook } from "../src/model/bookSteps.js";
import { addCharacter, createPuzzle } from "../src/model/puzzle.js";
import { assert, assertEqual } from "./assert.js";

const ID = "coll_libro-finto_007";
const FILE = "passaggi/libro-finto/007.json";

// Files with a version each; a write must name the version it replaces, as on GitHub.
function fakeGitHub() {
  const files = new Map();
  const calls = [];
  let version = 0;
  const refused = new Set(); // the keys GitHub does not know
  let blind = false; // it does not see the repository
  let mood = "ok"; // "offline" | "expired" | "readonly"
  const answer = (status, body) => ({ ok: status < 300, status, json: async () => body });
  const text = (content) => new TextDecoder().decode(Uint8Array.from(atob(content), (c) => c.charCodeAt(0)));
  const pack = (data) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data))));
  return {
    files,
    calls,
    refuse: (key) => refused.add(`Bearer ${key}`),
    hide: () => (blind = true),
    setMood: (value) => (mood = value),
    put: (path, data) => files.set(path, { sha: `v${++version}`, content: pack(data) }),
    read: (path) => JSON.parse(text(files.get(path).content)),
    fetchImpl: async (url, { method, body, headers }) => {
      if (mood === "offline") throw new TypeError("network");
      const path = decodeURIComponent(new URL(url).pathname.split("/contents/")[1]);
      calls.push({ method, path, key: headers.Authorization, host: new URL(url).host });
      if (mood === "expired" || refused.has(headers.Authorization)) return answer(401, {});
      if (path === "") return blind ? answer(404, {}) : answer(200, []);
      if (method === "PUT") {
        if (mood === "readonly") return answer(403, {});
        const sent = JSON.parse(body);
        if (files.has(path) && files.get(path).sha !== sent.sha) return answer(sent.sha ? 409 : 422, {});
        files.set(path, { sha: `v${++version}`, content: sent.content });
        return answer(200, { content: { sha: files.get(path).sha } });
      }
      if (files.has(path)) return answer(200, files.get(path));
      const inside = [...files].filter(([name]) => name.startsWith(`${path}/`));
      if (inside.length) return answer(200, inside.map(([name, { sha }]) => ({ name: name.slice(path.length + 1), sha }))); // prettier-ignore
      return answer(404, {});
    },
  };
}

function bookWith(puzzle, row) {
  const book = emptyBook();
  addFact(book, addGroup(book), { type: "at", characterId: puzzle.characters[0].id, cell: { row, col: 0 } });
  return book;
}

async function withDevice(fn) {
  const data = new Map();
  useBackendForTests({
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    key: (i) => [...data.keys()][i],
    get length() {
      return data.size;
    },
  });
  try {
    const puzzle = createPuzzle("7. Finto");
    puzzle.id = ID;
    addCharacter(puzzle, "Anna", "person1", false);
    store.save(puzzle);
    await fn({ puzzle, github: fakeGitHub() });
  } finally {
    useBackendForTests(null);
  }
}

const rejects = async (promise) => {
  try {
    await promise;
  } catch (err) {
    return err.message;
  }
  return null;
};

export const tests = [
  {
    name: "passaggi su GitHub: il prossimo caso da scrivere è prima uno in cui il solver si ferma, poi uno qualsiasi, mai uno scritto",
    fn: () =>
      withDevice(() => {
        const ids = [1, 2, 3, 4].map((n) => `coll_libro-finto_00${n}`);
        const done = (n) => putBookSteps(ids[n - 1], { editedAt: "2026-01-01T10:00:00Z", book: emptyBook(), checks: {} }, "done");
        assertEqual(nextToWrite(ids), ids[0]);
        setStuckCases({ "libro-finto": [2, 4] });
        assertEqual(nextToWrite(ids), ids[1]);
        assertEqual(nextToWrite(ids, ids[1]), ids[3], "quello dopo");
        done(4);
        assertEqual(nextToWrite(ids, ids[2]), ids[1], "dalla fine si torna in cima");
        done(2);
        assertEqual(nextToWrite(ids, ids[0]), ids[2]);
        [1, 3].forEach(done);
        assertEqual(nextToWrite(ids), null);
      }),
  },
  {
    name: "passaggi su GitHub: senza la chiave che scrive non si salva; con la chiave un file per caso, poi niente da salvare",
    fn: () =>
      withDevice(async ({ puzzle, github }) => {
        assertEqual(JSON.stringify(placeOfCase(ID)), '{"collection":"libro-finto","number":"007"}');
        assertEqual(placeOfCase("lib_1"), null);
        putBookSteps(ID, { editedAt: "2026-01-01T10:00:00Z", book: bookWith(puzzle, 0), checks: {} }, "partial");
        assertEqual(await saveBookSteps(ID, github), "nothing");
        assertEqual(github.calls.length, 0, "nessuna chiamata senza chiave");
        saveWriteToken("chiave-w");
        assert(canSaveBookSteps());
        assertEqual(await savePendingBookSteps(github), 1);
        assertEqual(github.read(FILE).book.steps.length, 1);
        assertEqual(bookStepsIndex()[ID].pending, false);
        assertEqual(await savePendingBookSteps(github), 0);
        assert(github.calls.every((c) => c.host === "api.github.com" && c.key === "Bearer chiave-w"));
        saveWriteToken("");
        assert(!canSaveBookSteps(), "la chiave si toglie");
      }),
  },
  {
    name: "passaggi su GitHub: la chiave che scrive resta quando si cambia quella che legge",
    fn: () =>
      withDevice(async () => {
        saveSource({ repo: "a/b", paths: ["x.json"], token: "legge" });
        saveWriteToken("scrive", { shareTimes: true });
        saveSource({ repo: "a/b", paths: ["y.json"], token: "legge2" });
        assertEqual([getSource().token, getSource().writeToken, getSource().shareTimes].join(), "legge2,scrive,true");
        saveSource({ repo: "altro/repo", paths: ["y.json"], token: "legge2" });
        assertEqual(getSource().writeToken, undefined, "un altro repository vuole la sua chiave");
      }),
  },
  {
    name: "passaggi su GitHub: se la chiave che legge è scaduta si usa quella che scrive, e viceversa",
    fn: () =>
      withDevice(async ({ puzzle, github }) => {
        const file = { format: "murdoku-book-steps", version: 1, editedAt: "2026-01-01T10:00:00Z", book: bookWith(puzzle, 1), checks: {} };
        github.put(FILE, file);
        saveSource({ repo: "a/b", paths: ["x.json"], token: "legge" });
        saveWriteToken("scrive");
        github.refuse("legge");
        assertEqual(await fetchBookSteps(["libro-finto"], github), 1, "legge con quella che scrive");
        github.refuse("scrive");
        assert(await rejects(fetchBookSteps(["libro-finto"], github)), "tutte e due rifiutate: lo dice");
        saveWriteToken("scaduta");
        github.refuse("scaduta");
        saveSource({ repo: "a/b", paths: ["x.json"], token: "legge-nuova" });
        assertEqual(await fetchBookSteps(["libro-finto"], github), 0, "legge con l'altra");
      }),
  },
  {
    name: "passaggi su GitHub: una chiave appena incollata si prova, e quello che non va si dice",
    fn: () =>
      withDevice(async ({ github }) => {
        assertEqual(await rejects(checkKey("a/b", "buona", github)), null);
        github.refuse("sbagliata");
        assert(/non riconosce/.test(await rejects(checkKey("a/b", "sbagliata", github))));
        github.hide();
        assert(/non vede/.test(await rejects(checkKey("a/b", "buona", github))));
      }),
  },
  {
    name: "passaggi su GitHub: due dispositivi sullo stesso caso, vince chi ha scritto per ultimo",
    fn: () =>
      withDevice(async ({ puzzle, github }) => {
        saveWriteToken("chiave-w");
        const file = (editedAt, row) => ({ format: "murdoku-book-steps", version: 1, editedAt, book: bookWith(puzzle, row), checks: {} });
        github.put(FILE, file("2026-01-01T10:00:00Z", 1));
        putBookSteps(ID, { editedAt: "2026-01-02T10:00:00Z", book: bookWith(puzzle, 2), checks: {} }, "partial");
        assertEqual(await saveBookSteps(ID, github), "saved", "il mio è più nuovo");
        assertEqual(github.read(FILE).book.steps[0].conclusion.cell.row, 2);
        github.put(FILE, file("2026-01-05T10:00:00Z", 3));
        putBookSteps(ID, { ...getBookSteps(ID), editedAt: "2026-01-03T10:00:00Z" });
        assertEqual(await saveBookSteps(ID, github), "newer", "quello di là è più nuovo: arriva qui");
        assertEqual(getBookSteps(ID).book.steps[0].conclusion.cell.row, 3);
        assertEqual(github.read(FILE).book.steps[0].conclusion.cell.row, 3);
      }),
  },
  {
    name: "passaggi su GitHub: scaricare porta quelli nuovi, non tocca i più recenti di qui e rilegge solo i file cambiati",
    fn: () =>
      withDevice(async ({ puzzle, github }) => {
        saveWriteToken("chiave-w");
        assertEqual(await fetchBookSteps(["libro-finto"], github), 0, "ancora niente");
        github.put(FILE, {
          format: "murdoku-book-steps",
          version: 1,
          editedAt: "2026-01-01T10:00:00Z",
          book: bookWith(puzzle, 1),
          checks: {},
        });
        github.put("passaggi/bloccati.json", { "libro-finto": [7] });
        assertEqual(await fetchBookSteps(["libro-finto"], github), 1);
        assertEqual(bookStepsIndex()[ID].progress, "done");
        assert(isStuckCase(ID) && !isStuckCase("coll_libro-finto_008"));
        const before = github.calls.filter((c) => c.path === FILE).length;
        assertEqual(await fetchBookSteps(["libro-finto"], github), 0);
        assertEqual(github.calls.filter((c) => c.path === FILE).length, before, "non è cambiato: non si rilegge");
        github.put(FILE, { format: "altro", editedAt: "2027-01-01T10:00:00Z" });
        assertEqual(await fetchBookSteps(["libro-finto"], github), 0, "un file estraneo si ignora");
        assertEqual(getBookSteps(ID).book.steps.length, 1);
      }),
  },
  {
    name: "passaggi su GitHub: senza rete, con la chiave scaduta o di sola lettura si dice perché e niente si perde",
    fn: () =>
      withDevice(async ({ puzzle, github }) => {
        saveWriteToken("chiave-w");
        putBookSteps(ID, { editedAt: "2026-01-01T10:00:00Z", book: bookWith(puzzle, 0), checks: {} }, "partial");
        const said = {};
        for (const mood of ["offline", "expired", "readonly"]) {
          github.setMood(mood);
          said[mood] = await rejects(saveBookSteps(ID, github));
          assertEqual(bookStepsIndex()[ID].pending, true);
        }
        assert(said.offline.includes("connessione") && said.expired.includes("scaduta") && said.readonly.includes("read and write"));
        github.setMood("ok");
        assertEqual(await savePendingBookSteps(github), 1);
      }),
  },
  {
    name: "tempi: si salvano solo se lo si chiede, una volta sola, e solo quelli delle raccolte",
    fn: () =>
      withDevice(async ({ github }) => {
        recordSolveEntry({ key: `puzzle:${ID}`, title: "7", elapsedSeconds: 300, hintsUsed: 2, checks: 1, at: 1000 });
        recordSolveEntry({ key: "puzzle:mio", title: "mio", elapsedSeconds: 10, hintsUsed: 0, at: 2000 });
        saveWriteToken("chiave-w");
        assertEqual(await saveTimes(github), 0);
        saveWriteToken("chiave-w", { shareTimes: true });
        assertEqual(await saveTimes(github), 1);
        assertEqual(await saveTimes(github), 0);
        assertEqual(
          JSON.stringify(github.read("passaggi/tempi.json").solves),
          '[{"case":"libro-finto/007","at":1000,"seconds":300,"hints":2,"checks":1}]'
        );
      }),
  },
];
