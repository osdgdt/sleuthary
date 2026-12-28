// steps.html?id=<case of a collection>: the steps of the book, copied one at a time (model/bookSteps.js).
//
// A step of the book is made of facts, each put in with a tap: pick a person and say where they are, where they are not or the
// only cells left; or that nobody is in some cells; or anything a clue can say (the window of the clues). A fact that is false in
// the solution of the case is refused at once. Whether it FOLLOWS from the clues and from what was said before is worked out by
// the solver in the background, one fact at a time, while the author goes on. The case itself is never changed here.
//
// Every change is saved on the device at once, and on GitHub half a minute later (storage/bookStepsSync.js), when the page is
// left, and with the button. The photo of the page of the book stays in this tab's memory: it is neither saved nor sent.
import { t } from "../i18n/i18n.js";
import { el, qs, clear, onActivateKey } from "../util/dom.js";
import { wireThemeToggle } from "../util/theme.js";
import { renderBoard } from "../util/boardRender.js";
import { portraitOf } from "../skin/paper/looks.js";
import { characterColor } from "../model/puzzle.js";
import { describeClue } from "../model/clueTypes.js";
import { isOccupiable } from "../model/grid.js";
import { placedByPath } from "../model/deductionsEdit.js";
import * as steps from "../model/bookSteps.js";
import { lineCells } from "../player/board.js";
import { makeMark } from "../player/boardView.js";
import { characterIndexForKey } from "../player/characterKeys.js";
import { describeDeductions } from "../solver/deductions/describe.js";
import { factHolds } from "../solver/deductions/holds.js";
import { cancelSolver, entailsAsync, findPremisesAsync } from "../solver/solverClient.js";
import * as store from "../storage/puzzleStore.js";
import { getCollections } from "../storage/collectionStore.js";
import { bookStepsFor, isPending, isStuckCase, placeOfCase, putBookSteps } from "../storage/bookStepsStore.js";
import { canSaveBookSteps, fetchBookSteps, saveBookSteps, savePendingBookSteps } from "../storage/bookStepsSync.js";
import { openClueWizard, refreshClueWizard, setupClueWizard } from "./clueWizard.js";
import { openKeyDialog } from "./bookStepsKey.js";

wireThemeToggle();

const id = new URLSearchParams(location.search).get("id");
const puzzle = id && placeOfCase(id) ? store.get(id) : null;
const boardEl = qs("#board");
const toolsEl = qs("#steps-tools");
const panelEl = qs("#steps-panel");
const barEl = qs("#steps-bar");
const photoEl = qs("#steps-photo");

const SAVE_DELAY_MS = 30_000;
const CHECK_TIME_MS = 45_000;
const MAX_LISTED = 8; // cells named in a sentence; more are only counted
const MAX_CLUES = 3; // clues quoted in a sentence
const MAX_NOTES = 9; // a person with this many cells left, or fewer, has their initial on them
const k = ({ row, col }) => `${row}:${col}`;

// ---- the state of the page ----------------------------------------------------------------------------------------------
let record = null; // see bookStepsStore.js
let undoStack = [];
let open = null; // the index of the step being written, or null
let person = null; // whom the next fact is about
let mode = "at"; // "at" | "only" | "not" | "empty"
let pending = []; // the cells tapped so far (all the modes but "at")
let trial = false; // the book got there by trying
let cited = []; // the clues the book cites for the next fact
let shown = null; // a fact whose counterexample is on the map: its id
let cloud = { state: "idle", text: "" }; // "idle" | "saving" | "error"
let notice = "";
const counterexamples = new Map(); // fact id -> placements
let checking = null; // the fact being checked: its id

const book = () => record?.book ?? null;
const nameOf = (characterId) => puzzle.characters.find((c) => c.id === characterId)?.name ?? "?";

// ---- changing and saving ------------------------------------------------------------------------------------------------
let saveTimer = null;

function store_() {
  putBookSteps(puzzle.id, record, steps.bookProgress(puzzle, record.book));
}

// One change by the author: kept for the undo, saved here at once and on GitHub in a while.
function change(mutate) {
  const before = JSON.stringify(record?.book ?? null);
  if (!record) record = { editedAt: "", book: steps.emptyBook(), checks: {} };
  mutate(record.book);
  if (JSON.stringify(record.book) === before) return;
  undoStack.push({ book: before, open });
  if (undoStack.length > 100) undoStack.shift();
  record.editedAt = new Date().toISOString();
  store_();
  scheduleSave();
  scheduleChecks();
}

function undo() {
  const last = undoStack.pop();
  if (!last) return;
  record.book = JSON.parse(last.book) ?? steps.emptyBook();
  record.editedAt = new Date().toISOString();
  open = last.open !== null && last.open < record.book.groups.length ? last.open : null;
  pending = [];
  store_();
  scheduleSave();
  scheduleChecks();
  render();
}

function scheduleSave() {
  clearTimeout(saveTimer);
  if (canSaveBookSteps()) saveTimer = setTimeout(saveNow, SAVE_DELAY_MS);
}

async function saveNow() {
  clearTimeout(saveTimer);
  if (!canSaveBookSteps() || !record || cloud.state === "saving") return;
  cloud = { state: "saving", text: "" };
  renderBar();
  try {
    const result = await saveBookSteps(puzzle.id);
    record = bookStepsFor(puzzle) ?? record; // (with the version of the file, or the newer one that was there)
    cloud = { state: "idle", text: "" };
    if (result === "newer") {
      undoStack = [];
      open = null;
      notice = t("Su GitHub c'era una versione più recente di questo caso, scritta da un altro dispositivo: ora vedi quella.");
      render();
    }
    if (isPending(record)) scheduleSave(); // written on while it was being saved
  } catch (err) {
    cloud = { state: "error", text: err.message };
  }
  renderBar();
}

// ---- the check by the solver ----------------------------------------------------------------------------------------------
// What is asked for a fact: it stays answered while the fact, what comes before it and the clues cited do not change.
function askedOf(step) {
  const before = steps.stepsBefore(book(), step.id);
  return { before, key: hash(JSON.stringify([before.map((s) => s.conclusion), step.cited ? step.premises.clues : null, step.conclusion])) };
}
function hash(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
  return `${h.toString(36)}.${text.length}`;
}
// "yes" | "more" (true, but with clues the book does not cite) | "no" | "unknown" | null (not checked yet)
function answerOf(step) {
  const known = record.checks[step.id];
  return known && known.key === askedOf(step).key ? known.answer : null;
}

let checkTimer = null;
function scheduleChecks() {
  clearTimeout(checkTimer);
  checkTimer = setTimeout(() => runChecks().catch(() => {}), 500);
}

// Two rounds: first whether each fact follows, which is what the author waits for; then, for those that do, which clues and which
// facts it takes (it goes into `premises`, and is what the sentence quotes).
const wantsPremises = (step) => ["yes", "more"].includes(answerOf(step)) && !record.checks[step.id].found;

async function runChecks() {
  if (checking !== null) return; // the loop is running: it looks for the next one by itself
  for (;;) {
    const list = book()?.steps ?? [];
    const step = list.find((s) => answerOf(s) === null) ?? list.find(wantsPremises);
    if (!step) break;
    const asked = answerOf(step) === null;
    const { before, key } = askedOf(step);
    checking = step.id;
    if (asked) renderStatuses();
    let result;
    try {
      result = asked ? await followOf(step, before) : await premisesOf(step, before);
    } catch (err) {
      if (err?.name === "AbortError") {
        checking = null;
        return;
      }
      result = asked ? { answer: "unknown" } : { found: true }; // too long, or the worker failed: not decided
    }
    checking = null;
    // the author may have gone on meanwhile: the answer is for the fact as it was asked
    const now = book()?.steps.find((s) => s.id === step.id);
    if (!now || askedOf(now).key !== key) continue;
    const { premises, ...said } = result;
    record.checks[step.id] = { ...(asked ? {} : record.checks[step.id]), key, ...said };
    if (premises) now.premises = premises;
    const alive = new Set(book().steps.map((s) => String(s.id)));
    for (const known of Object.keys(record.checks)) if (!alive.has(known)) delete record.checks[known];
    record.savedAt = undefined;
    store_();
    scheduleSave();
    renderSteps();
  }
  renderStatuses();
}

// Does the fact follow from the clues (those cited, if the book cites any) and from what was said before? -> { answer }
async function followOf(step, before) {
  const all = puzzle.clues.map((c) => c.id);
  const ask = (clueIds) =>
    entailsAsync(puzzle, { facts: before.map((s) => s.conclusion), clueIds, conclusion: step.conclusion }, { timeMs: CHECK_TIME_MS });
  let { answer, counterexample } = await ask(step.cited ? step.premises.clues : all);
  if (answer !== "yes" && step.cited) {
    const wider = await ask(all);
    if (wider.answer === "yes") answer = "more";
    else if (wider.answer === "no") ({ answer, counterexample } = wider);
  }
  if (answer === "no" && counterexample) counterexamples.set(step.id, counterexample);
  return { answer };
}

async function premisesOf(step, before) {
  const own = puzzle.clues.filter((c) => c.characterId && c.characterId === step.conclusion.characterId).map((c) => c.id);
  const query = {
    conclusion: step.conclusion,
    scope: before.map((s) => ({ id: s.id, fact: s.conclusion })),
    clueIds: step.cited ? step.premises.clues : own,
  };
  const found = await findPremisesAsync(puzzle, query, { timeMs: CHECK_TIME_MS });
  if (!found) return { found: true };
  const extra = step.cited ? found.clues.filter((c) => !step.premises.clues.includes(c)) : [];
  return {
    found: true,
    ...(extra.length ? { extra } : {}),
    premises: { clues: step.cited ? step.premises.clues : found.clues, steps: found.steps },
  };
}

// ---- facts ------------------------------------------------------------------------------------------------------------------
function ensureOpen(target) {
  if (open === null || open >= target.groups.length) open = steps.addGroup(target);
  return open;
}

function putFact(conclusion) {
  if (factHolds(puzzle, conclusion) === false) {
    notice = t("Contraddice la soluzione del caso: ricontrolla il passo sul libro.");
    return false;
  }
  change((target) => steps.addFact(target, ensureOpen(target), conclusion, { clues: cited, trial }));
  notice = "";
  pending = [];
  cited = [];
  trial = false;
  return true;
}

// The cells tapped so far become a fact.
function putPending() {
  if (pending.length === 0) return true;
  if (mode === "empty") return putFact({ type: "empty", cells: pending });
  if (mode === "not") return putFact({ type: "not", characterId: person, cells: pending });
  const fact = steps.onlyIn(puzzle, domainsNow(), person, pending);
  if (fact) return putFact(fact);
  notice = t("Questo si sapeva già.");
  pending = [];
  return false;
}

function closeStep() {
  if (!putPending()) return render();
  if (open !== null && record && !record.book.groups[open]?.steps.length && !record.book.groups[open]?.text)
    change((target) => steps.removeGroup(target, open));
  open = null;
  render();
}

const domainsNow = () => steps.domainsAfter(puzzle, book() ?? steps.emptyBook(), open === null ? null : open + 1);

function toggleCells(cells) {
  const known = new Set(pending.map(k));
  const all = cells.every((cell) => known.has(k(cell)));
  const touched = new Set(cells.map(k));
  pending = all ? pending.filter((cell) => !touched.has(k(cell))) : [...pending, ...cells.filter((cell) => !known.has(k(cell)))];
}

function onCells(cells) {
  const usable = cells.filter(({ row, col }) => isOccupiable(puzzle.grid, row, col));
  if (usable.length === 0) return;
  if (mode !== "empty" && !person) {
    notice = t("Prima scegli una persona.");
    return render();
  }
  notice = "";
  shown = null;
  if (mode === "at") {
    if (usable.length === 1) putFact({ type: "at", characterId: person, cell: usable[0] });
  } else toggleCells(usable);
  render();
}

function pickPerson(characterId) {
  if (!putPending()) return render();
  person = person === characterId ? null : characterId;
  if (person && mode === "empty") mode = "at";
  render();
}

function pickMode(next) {
  if (!putPending()) return render();
  mode = next;
  render();
}

function otherFact() {
  if (!putPending()) return render();
  openClueWizard({ ownerId: person, onDone: (clue) => (putFact({ type: "clue", clue }), render()) });
}

// ---- drawing ----------------------------------------------------------------------------------------------------------------
const button = (label, onClick, props = {}) => el("button", { type: "button", onClick, ...props }, label);

function renderBar() {
  clear(barEl);
  const { collection } = placeOfCase(puzzle.id);
  const ids = getCollections().find((c) => c.key === collection)?.ids ?? [];
  const at = ids.indexOf(puzzle.id);
  const go = (to) =>
    to &&
    button(at > ids.indexOf(to) ? t("◀ Caso precedente") : t("Caso successivo ▶"), async () => {
      closeStep();
      if (record && isPending(record) && canSaveBookSteps()) await saveNow();
      location.href = `steps.html?id=${encodeURIComponent(to)}`;
    });
  const placed = book() ? placedByPath(book()).size : 0;
  const unsaved = record && isPending(record);
  const saved = !canSaveBookSteps()
    ? t("Salvato solo su questo dispositivo")
    : cloud.state === "saving"
      ? t("☁ Salvo su GitHub…")
      : cloud.state === "error"
        ? `⚠️ ${cloud.text}`
        : unsaved
          ? t("☁ Da salvare su GitHub")
          : t("☁ Salvato su GitHub");
  barEl.append(
    el("div", { class: "steps-nav" }, [go(ids[at - 1]), go(ids[at + 1])].filter(Boolean)),
    el(
      "span",
      { class: "steps-count" },
      t("Passi: {n}. Persone a posto: {placed} su {total}.", { n: book()?.groups.length ?? 0, placed, total: puzzle.characters.length })
    ),
    isStuckCase(puzzle.id) ? el("span", { class: "steps-stuck" }, t("⭐ Qui il solver si blocca: i passi del libro valgono doppio")) : "",
    el("span", { class: `steps-cloud ${cloud.state}`, role: "status" }, saved),
    canSaveBookSteps() && unsaved ? button(t("Salva ora"), saveNow, { disabled: cloud.state === "saving" }) : "",
    button(canSaveBookSteps() ? t("🔑 Chiave") : t("🔑 Salva su GitHub"), () =>
      openKeyDialog(async () => {
        cloud = { state: "idle", text: "" };
        render();
        await bringIn();
      })
    )
  );
}

function renderTools() {
  clear(toolsEl);
  const people = el("div", { class: "steps-people", role: "group", "aria-label": t("Persone") });
  const placed = placedByPath(book());
  puzzle.characters.forEach((character, i) => {
    const face = el("span", { class: "steps-face", "aria-hidden": "true" });
    face.innerHTML = portraitOf(character);
    const chip = button([face, character.name], () => pickPerson(character.id), {
      class: "steps-person" + (person === character.id ? " selected" : "") + (placed.has(character.id) ? " placed" : ""),
      "aria-pressed": String(person === character.id),
      title: i < 10 ? t("Tasto {n}", { n: (i + 1) % 10 }) : undefined,
      "data-person": character.id,
    });
    chip.style.setProperty("--person", character.isVictim ? "var(--danger)" : characterColor(character));
    people.appendChild(chip);
  });
  const modes = [
    ["at", t("È qui")],
    ["only", t("Solo qui")],
    ["not", t("Non è qui")],
    ["empty", t("Nessuno qui")],
  ];
  toolsEl.append(
    people,
    el("div", { class: "steps-modes", role: "group", "aria-label": t("Che cosa dice il passo") }, [
      ...modes.map(([value, label]) =>
        button(label, () => pickMode(value), {
          class: mode === value ? "selected" : "",
          "aria-pressed": String(mode === value),
          "data-mode": value,
        })
      ),
      button(t("Altro fatto…"), otherFact, { "data-key": "other-fact" }),
    ])
  );
  if (mode !== "at") {
    const rooms = puzzle.grid.zones
      .map((zone) => ({
        zone,
        cells: steps.standableCells(puzzle.grid).filter(({ row, col }) => puzzle.grid.cells[row][col].zoneId === zone.id),
      }))
      .filter(({ cells }) => cells.length);
    toolsEl.append(
      el("p", { class: "muted steps-tip" }, t("Tocca le caselle, l'etichetta di una riga o colonna, o una stanza intera:")),
      el(
        "div",
        { class: "steps-rooms" },
        rooms.map(({ zone, cells }) => button(zone.name, () => onCells(cells)))
      )
    );
  }
  if (pending.length)
    toolsEl.append(
      el("div", { class: "steps-pending" }, [
        el("strong", {}, t("Caselle scelte: {n}", { n: pending.length })),
        button(t("✓ Aggiungi"), () => (putPending(), render()), { class: "primary", "data-key": "put" }),
        button(t("Annulla"), () => ((pending = []), render())),
      ])
    );
  if (notice) toolsEl.append(el("p", { class: "violation steps-notice", role: "alert" }, notice));
}

function renderMap() {
  const domains = domainsNow();
  const upTo = open === null ? null : open + 1;
  const groups = (book()?.groups ?? []).slice(0, upTo ?? undefined);
  const ids = new Set(groups.flatMap((g) => g.steps));
  const facts = (book()?.steps ?? []).filter((s) => ids.has(s.id)).map((s) => s.conclusion);
  const placed = placedByPath({ steps: facts.map((conclusion) => ({ conclusion })) });
  const people = new Map(puzzle.characters.map((c) => [c.id, c]));
  const at = new Map([...placed].map(([who, cell]) => [k(cell), people.get(who)]));
  const nobody = new Set(facts.filter((f) => f.type === "empty").flatMap((f) => f.cells.map(k)));
  const lines = [...placed.values()].map(({ row, col }) => new Set([...linesOf(row, col)].map(k)));
  const chosen = new Set(pending.map(k));
  const ghosts = new Map((shown !== null ? (counterexamples.get(shown) ?? []) : []).map((p) => [k(p), people.get(p.characterId)]));
  const token = (character, extra) => {
    const node = el("div", { class: `char-token ${extra}`, title: character.name });
    node.style.color = character.isVictim ? "var(--danger)" : characterColor(character);
    node.innerHTML = portraitOf(character);
    return node;
  };
  renderBoard(boardEl, puzzle.grid, {
    roles: puzzle.roles,
    onCellClick: (row, col) => onCells([{ row, col }]),
    onLabelTap: mode === "at" ? undefined : (kind, index) => onCells(lineCells(puzzle.grid, kind, index)),
    decorateCell: (node, row, col) => {
      const here = `${row}:${col}`;
      if (chosen.has(here)) node.classList.add(mode === "only" ? "steps-keep" : "steps-out");
      const who = at.get(here);
      if (who) return void node.appendChild(token(who, ""));
      if (ghosts.has(here)) node.appendChild(token(ghosts.get(here), "steps-ghost"));
      if (!isOccupiable(puzzle.grid, row, col)) return;
      if (nobody.has(here)) return void node.classList.add("x-mark");
      if (person && !placed.has(person) && (!domains.get(person).has(here) || lines.some((line) => line.has(here))))
        node.classList.add("steps-dim");
      const notes = puzzle.characters.filter(
        (c) =>
          !placed.has(c.id) && domains.get(c.id).size <= MAX_NOTES && domains.get(c.id).has(here) && !lines.some((line) => line.has(here))
      );
      if (notes.length)
        node.appendChild(
          el(
            "div",
            { class: "steps-notes" },
            notes.map((c) => makeMark(c, person))
          )
        );
    },
  });
}
// The cells that share the row or the column (as the rules count them) with a cell.
function linesOf(row, col) {
  const { rowKey, colKey } = keys;
  return steps
    .standableCells(puzzle.grid)
    .filter((c) => rowKey(c.row, c.col) === rowKey(row, col) || colKey(c.row, c.col) === colKey(row, col));
}
let keys = null;

const MARKS = { yes: "✓", more: "✓", no: "✗", unknown: "?", wait: "·", now: "…" };
function statusOf(step) {
  const answer = answerOf(step);
  if (answer === null && checking === step.id) return ["now", t("Il solver lo sta controllando…")];
  if (answer === "yes") return ["yes", t("Segue dagli indizi e dai passi di prima")];
  if (answer === "more") {
    const extra = (record.checks[step.id].extra ?? []).map((clueId) => clueName(puzzle.clues.find((c) => c.id === clueId)));
    return [
      "more",
      extra.length ? t("Segue, ma serve anche: {clues}", { clues: extra.join("; ") }) : t("Segue, ma non dai soli indizi citati"),
    ];
  }
  if (answer === "no")
    return ["no", t("Non segue da quello che c'è finora: forse manca un passo prima. Tocca per vedere un controesempio.")];
  if (answer === "unknown") return ["unknown", t("Troppo lungo da controllare: non contraddice la soluzione")];
  return ["wait", t("In attesa del controllo")];
}
const clueName = (clue) => (clue ? `${clue.characterId ? `${nameOf(clue.characterId)}: ` : ""}${describeClue(clue, puzzle)}` : "?");

function renderStatuses() {
  for (const node of panelEl.querySelectorAll("[data-fact]")) {
    const step = book()?.steps.find((s) => String(s.id) === node.dataset.fact);
    if (step) paintStatus(node, step);
  }
}
function paintStatus(node, step) {
  const [state, words] = statusOf(step);
  node.className = `steps-status is-${state}`;
  node.textContent = MARKS[state];
  node.title = words;
  node.setAttribute("aria-label", words);
}

function factRow(step, line, writable) {
  const status = button("", () => {
    if (statusOf(step)[0] !== "no") return;
    shown = shown === step.id ? null : step.id;
    if (shown !== null && !counterexamples.has(step.id)) delete record.checks[step.id]; // (found in another visit: looked for again)
    scheduleChecks();
    render();
  });
  status.dataset.fact = String(step.id);
  paintStatus(status, step);
  const [state, words] = statusOf(step);
  return el("li", { class: "steps-fact" }, [
    status,
    el("span", {}, [
      line?.text ?? "",
      step.rule === "hypothesis" ? el("em", {}, ` ${t("(per tentativi)")}`) : null,
      state === "no" || state === "more" ? el("span", { class: `steps-why is-${state}` }, words) : null,
    ]),
    writable
      ? button("×", () => (change((target) => steps.removeFact(target, step.id)), render()), {
          class: "clue-remove",
          title: t("Togli questo fatto"),
          "aria-label": t("Togli questo fatto"),
        })
      : null,
  ]);
}

function writer(index, factsOf) {
  const group = index === null ? null : book().groups[index];
  const text = el(
    "textarea",
    {
      rows: "3",
      maxlength: "1500",
      placeholder: t("La frase del libro (facoltativa: se la lasci vuota la scrive il sito)"),
      "aria-label": t("La frase del libro"),
      onChange: (e) => {
        if (!e.target.value.trim() && open === null) return;
        change((target) => steps.setGroupText(target, ensureOpen(target), e.target.value));
        renderBar(); // (not the map: this comes with the tap that leaves the field, which would miss its cell)
      },
    },
    group?.text ?? ""
  );
  const clues = el("details", { class: "steps-clues", open: cited.length > 0 }, [
    el("summary", {}, t("Indizi citati dal libro per il prossimo fatto ({n})", { n: cited.length })),
    el(
      "div",
      { class: "steps-clue-list" },
      puzzle.clues.map((clue) =>
        el("label", {}, [
          el("input", {
            type: "checkbox",
            checked: cited.includes(clue.id),
            onChange: (e) => {
              cited = e.target.checked ? [...cited, clue.id] : cited.filter((c) => c !== clue.id);
              renderSteps();
            },
          }),
          clueName(clue),
        ])
      )
    ),
  ]);
  return el("section", { class: "steps-writer panel" }, [
    el("h2", {}, index === null || index === book().groups.length ? t("Nuovo passo") : t("Passo {n}", { n: index + 1 })),
    group?.steps.length
      ? el("ul", { class: "steps-facts" }, factsOf(group, true))
      : el("p", { class: "muted" }, t("Scegli una persona e tocca la mappa.")),
    text,
    clues,
    el("label", { class: "steps-trial" }, [
      el("input", { type: "checkbox", checked: trial, onChange: (e) => (trial = e.target.checked) }),
      t("Il libro ci arriva per tentativi («se fosse qui…»)"),
    ]),
    el("div", { class: "field-row" }, [
      button(t("✓ Fine del passo"), closeStep, { class: "primary", "data-key": "close-step", disabled: open === null && !pending.length }),
      button(t("↶ Annulla"), undo, { disabled: undoStack.length === 0 }),
      button(t("📷 Foto della pagina"), pickPhoto, { "data-key": "photo" }),
    ]),
  ]);
}

function renderSteps() {
  const typing = panelEl.contains(document.activeElement) && document.activeElement.tagName === "TEXTAREA" ? document.activeElement : null;
  if (typing) return renderStatuses(); // never under the author's fingers
  const listScroll = panelEl.querySelector(".steps-list")?.scrollTop ?? 0;
  const clueScroll = panelEl.querySelector(".steps-clue-list")?.scrollTop ?? 0;
  clear(panelEl);
  const target = book();
  // (what a fact leans on is said only once it is known)
  const quiet = new Set((target?.steps ?? []).filter((s) => !record.checks[s.id]?.found && !s.cited).map((s) => s.id));
  const told = target ? describeDeductions(puzzle, target, { maxCells: MAX_LISTED, maxClues: MAX_CLUES, quiet }) : [];
  const lines = new Map(told.map((line) => [line.id, line]));
  const byId = new Map((target?.steps ?? []).map((step) => [step.id, step]));
  const factsOf = (group, writable) => group.steps.map((factId) => factRow(byId.get(factId), lines.get(factId), writable));
  panelEl.append(writer(open, factsOf));
  if (steps.isEmptyBook(target) && puzzle.walkthrough?.steps?.length)
    panelEl.append(
      button(
        t("📖 Parti dai passi già scritti per questo caso"),
        () => {
          change((into) => Object.assign(into, steps.bookFromWalkthrough(puzzle, puzzle.walkthrough)));
          open = null;
          render();
        },
        { class: "steps-convert", "data-key": "convert" }
      )
    );
  const list = el("ol", { class: "steps-list" });
  target?.groups.forEach((group, index) => {
    if (index === open) return;
    const edit = () => {
      closeStep();
      open = index;
      render();
      panelEl.scrollTo?.({ top: 0 });
    };
    list.appendChild(
      el("li", { class: "panel steps-done", value: String(index + 1) }, [
        el("div", { class: "steps-done-head" }, [
          el("strong", { role: "button", tabindex: "0", onClick: edit, onKeydown: onActivateKey(edit) }, t("Passo {n}", { n: index + 1 })),
          button("✎", edit, {
            title: t("Riapri il passo {n}", { n: index + 1 }),
            "aria-label": t("Riapri il passo {n}", { n: index + 1 }),
          }),
          button(
            "🗑",
            () => {
              if (!confirm(t("Togliere il passo {n}?", { n: index + 1 }))) return;
              open = null;
              change((into) => steps.removeGroup(into, index));
              render();
            },
            { title: t("Togli il passo {n}", { n: index + 1 }), "aria-label": t("Togli il passo {n}", { n: index + 1 }) }
          ),
        ]),
        group.text ? el("p", { class: "steps-text" }, group.text) : null,
        el("ul", { class: "steps-facts" }, factsOf(group, false)),
      ])
    );
  });
  panelEl.append(list);
  if (target && steps.bookProgress(puzzle, target) === "done")
    panelEl.append(
      el("p", { class: "ok-message" }, [
        t("Tutti hanno un posto: in gioco il tasto «Soluzione del libro» mostra questi passi."),
        " ",
        el("a", { href: `player.html?id=${encodeURIComponent(puzzle.id)}` }, t("Gioca")),
      ])
    );
  if (!steps.isEmptyBook(target))
    panelEl.append(
      button(
        t("🗑 Cancella tutti i passi"),
        () => {
          if (!confirm(t("Cancellare tutti i passi di questo caso?"))) return;
          open = null;
          change((into) => Object.assign(into, steps.emptyBook()));
          render();
        },
        { class: "danger" }
      )
    );
  list.scrollTop = listScroll;
  const clueList = panelEl.querySelector(".steps-clue-list");
  if (clueList) clueList.scrollTop = clueScroll;
}

function render() {
  renderBar();
  renderTools();
  renderMap();
  renderSteps();
  refreshClueWizard();
}

// ---- the photo of the page ------------------------------------------------------------------------------------------------
let photoUrl = null;
function pickPhoto() {
  const input = el("input", { type: "file", accept: "image/*" });
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (!file) return;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = URL.createObjectURL(file);
    showPhoto();
  });
  input.click();
}
function showPhoto() {
  let zoom = 100;
  let turn = 0;
  const image = el("img", { src: photoUrl, alt: t("Foto della pagina del libro") });
  const view = el("div", { class: "steps-photo-view", tabindex: "0" }, image);
  const paint = () => {
    image.style.width = `${zoom}%`;
    image.style.rotate = `${turn}deg`;
    // a photo on its side takes the other room: without these margins its top would be out of reach
    const side = turn % 180 ? (zoom * (1 - image.naturalHeight / (image.naturalWidth || 1))) / 2 : 0;
    image.style.margin = turn % 180 ? `${side}% ${-side}%` : "";
  };
  const by = (step) => () => ((zoom = Math.min(500, Math.max(50, zoom + step))), paint());
  clear(photoEl);
  photoEl.append(
    el("div", { class: "field-row" }, [
      button("−", by(-25), { "aria-label": t("Rimpicciolisci") }),
      button("+", by(25), { "aria-label": t("Ingrandisci") }),
      button("⟳", () => ((turn = (turn + 90) % 360), paint()), { "aria-label": t("Gira la foto") }),
      button(
        t("Chiudi la foto"),
        () => {
          photoEl.classList.add("hidden");
          document.body.classList.remove("with-photo");
          URL.revokeObjectURL(photoUrl);
          photoUrl = null;
          clear(photoEl);
        },
        { "data-key": "photo-close" }
      ),
    ]),
    view,
    el("p", { class: "muted" }, t("La foto resta solo in questa pagina: non viene salvata né inviata."))
  );
  photoEl.classList.remove("hidden");
  document.body.classList.add("with-photo");
  image.addEventListener("load", paint);
  paint();
}

// ---- start ------------------------------------------------------------------------------------------------------------------
async function bringIn() {
  const before = record?.editedAt;
  try {
    await fetchBookSteps([placeOfCase(puzzle.id).collection]);
    await savePendingBookSteps();
    cloud = { state: "idle", text: "" };
  } catch (err) {
    cloud = { state: "error", text: err.message };
  }
  const there = bookStepsFor(puzzle);
  if (there && (record?.editedAt ?? before) === before) record = there; // (unless the author has already begun)
  scheduleChecks();
  render();
}

function onKey(e) {
  const { target } = e;
  if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
  if (document.querySelector("dialog[open]") || document.body.classList.contains("clue-wizard-open") || e.altKey) return;
  if (e.ctrlKey || e.metaKey) {
    if (e.key.toLowerCase() !== "z") return;
    e.preventDefault();
    return undo();
  }
  const index = characterIndexForKey(e.key);
  if (index !== null && puzzle.characters[index]) {
    if (puzzle.characters[index].id !== person) pickPerson(puzzle.characters[index].id); // (a second press does not let them go)
  } else if (e.key === "Escape" && pending.length) ((pending = []), render());
}

if (!puzzle) {
  qs("#steps-layout").replaceChildren(
    el("p", { class: "panel" }, t("Questo caso non è in una raccolta di questo dispositivo: aprilo dall'elenco della raccolta."))
  );
} else {
  const { lineKeyFns } = await import("../model/sectors.js");
  keys = lineKeyFns(puzzle.grid);
  record = bookStepsFor(puzzle);
  qs("#steps-title").textContent = puzzle.title;
  document.title = `${puzzle.title} - ${t("Passaggi del libro")}`;
  qs("#steps-back").href = `player.html?raccolta=${encodeURIComponent(placeOfCase(puzzle.id).collection)}`;
  setupClueWizard({ getPuzzle: () => puzzle, onChange: () => {}, boardEl });
  document.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && saveNow());
  window.addEventListener("online", saveNow);
  window.addEventListener("pagehide", () => cancelSolver("entails"));
  render();
  bringIn();
}
