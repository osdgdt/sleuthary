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
import { zoneDisplayName } from "../model/placeNames.js";
import { placedByPath } from "../model/deductionsEdit.js";
import * as steps from "../model/bookSteps.js";
import { lineCells } from "../player/board.js";
import { kindCells, specialAreas } from "../player/areas.js";
import { makeMark } from "../player/boardView.js";
import { characterIndexForKey, stepForKey, steppedCharacter } from "../player/characterKeys.js";
import { describeDeductions } from "../solver/deductions/describe.js";
import { cellsOfClue } from "../solver/deductions/clueCells.js";
import { SOLVER_VERSION } from "../solver/techniques/catalog.js";
import { techniqueName } from "../solver/techniques/names.js";
import { factHolds } from "../solver/deductions/holds.js";
import { cancelSolver, entailsAsync, findPremisesAsync, reachAsync } from "../solver/solverClient.js";
import * as store from "../storage/puzzleStore.js";
import { getCollections } from "../storage/collectionStore.js";
import { bookStepsFor, isPending, isStuckCase, nextToWrite, placeOfCase, putBookSteps } from "../storage/bookStepsStore.js";
import { canSaveBookSteps, fetchBookSteps, saveBookSteps, savePendingBookSteps } from "../storage/bookStepsSync.js";
import { openClueWizard, refreshClueWizard, setupClueWizard } from "./clueWizard.js";
import { openKeyDialog } from "./bookStepsKey.js";
import { pickPhoto, wirePhoto } from "./bookStepsPhoto.js";

wireThemeToggle();

const id = new URLSearchParams(location.search).get("id");
const puzzle = id && placeOfCase(id) ? store.get(id) : null;
const boardEl = qs("#board");
const toolsEl = qs("#steps-tools");
const panelEl = qs("#steps-panel");
const barEl = qs("#steps-bar");

const SAVE_DELAY_MS = 30_000;
const CHECK_TIME_MS = 45_000;
const REACH_TIME_MS = 15_000; // for what the human solver makes of a fact
const MAX_LISTED = 8; // cells named in a sentence; more are only counted
const MAX_CLUES = 3; // clues quoted in a sentence
const MAX_NOTES = 9; // a person with this many cells left, or fewer, has their initial on them
const k = ({ row, col }) => `${row}:${col}`;

// ---- the state of the page ----------------------------------------------------------------------------------------------
let record = null; // see bookStepsStore.js
let undoStack = [];
let open = null; // the index of the step being written, or null
let insertAt = null; // where the next new step goes, when it is not at the end: before this index
let person = null; // whom the next fact is about
let mode = "at"; // "at" | "only" | "not" | "empty"
let pending = []; // the cells tapped so far (all the modes but "at")
let trial = false; // the book got there by trying
let cited = []; // the clues the book cites for the next fact
let shown = null; // a fact whose counterexample is on the map: its id
let looked = null; // a fact whose cells are on the map: its id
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
  undoStack.push({ book: before, open, person });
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
  insertAt = null;
  person = last.person; // (saying where somebody is lets them go)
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

// Three rounds: first whether each fact follows, which is what the author waits for; then, for those that do, whether the human solver
// would find it by itself (asked again when the solver has learnt something since: SOLVER_VERSION); last, the slowest, which clues and
// which facts it takes (it goes into `premises`, and is what the sentence quotes).
const wantsPremises = (step) => ["yes", "more"].includes(answerOf(step)) && !record.checks[step.id].found;

const wantsReach = (step) => ["yes", "more"].includes(answerOf(step)) && record.checks[step.id].reach?.solver !== SOLVER_VERSION;

async function runChecks() {
  if (checking !== null) return; // the loop is running: it looks for the next one by itself
  for (;;) {
    const list = book()?.steps ?? [];
    const step = list.find((s) => answerOf(s) === null) ?? list.find(wantsReach) ?? list.find(wantsPremises);
    if (!step) break;
    const asked = answerOf(step) === null;
    const reaching = !asked && wantsReach(step);
    const { before, key } = askedOf(step);
    checking = step.id;
    if (asked) renderStatuses();
    let result;
    try {
      result = await (asked ? followOf : reaching ? reachedBy : premisesOf)(step, before);
    } catch (err) {
      if (err?.name === "AbortError") {
        checking = null;
        return;
      }
      result = asked ? { answer: "unknown" } : reaching ? { reach: { how: "unknown", solver: SOLVER_VERSION } } : { found: true }; // too long, or the worker failed: not decided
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

async function reachedBy(step, before) {
  const query = { facts: before.map((s) => s.conclusion), conclusion: step.conclusion, timeMs: REACH_TIME_MS };
  const { how, technique } = await reachAsync(puzzle, query, { timeMs: CHECK_TIME_MS });
  return { reach: { how, ...(technique ? { technique } : {}), solver: SOLVER_VERSION } };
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
  if (open === null || open >= target.groups.length) open = steps.addGroup(target, insertAt ?? undefined);
  insertAt = null;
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
  if (conclusion.type === "at") person = null; // nothing more to say of them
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
  const wrote = open;
  open = null;
  insertAt = null;
  render();
  if (wrote !== null) panelEl.querySelectorAll(".steps-done")[wrote]?.scrollIntoView({ block: "nearest" });
}

// How many steps of the book the next fact comes after (null: all of them).
const written = () => (open === null ? insertAt : open + 1);
const domainsNow = () => steps.domainsAfter(puzzle, book() ?? steps.emptyBook(), written());

function toggleCells(cells) {
  const known = new Set(pending.map(k));
  const all = cells.every((cell) => known.has(k(cell)));
  const touched = new Set(cells.map(k));
  pending = all ? pending.filter((cell) => !touched.has(k(cell))) : [...pending, ...cells.filter((cell) => !known.has(k(cell)))];
}

// A cell crossed while dragging is always added, never taken off.
function onDrag(row, col) {
  if (pending.some((cell) => cell.row === row && cell.col === col)) return;
  onCells([{ row, col }]);
}

// Many cells at once (a room, a row, the cells of a role): with nothing else said, they are the only ones left for the person.
function onArea(cells) {
  if (mode === "at" && person) mode = "only";
  onCells(cells);
}

// The cells one of the person's clues leaves them, ready to be put in (and the clue is the one the book cites).
function startFromClue(clue) {
  const now = domainsNow().get(clue.characterId);
  const cells = cellsOfClue(puzzle, clue).filter((cell) => now.has(k(cell)));
  if (cells.length === now.size || cells.length === 0) notice = t("Da solo questo indizio non toglie altre caselle.");
  else {
    notice = "";
    mode = "only";
    pending = cells;
    if (!cited.includes(clue.id)) cited = [...cited, clue.id];
  }
  render();
  toMap();
}

// On a phone the clues and the steps are under the map: what they show on it is worth nothing out of sight.
function toMap() {
  if (toolsEl.getBoundingClientRect().top < 0) toolsEl.scrollIntoView({ block: "start" });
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
  looked = null;
  if (mode === "at") {
    if (usable.length === 1) putFact({ type: "at", characterId: person, cell: usable[0] });
  } else toggleCells(usable);
  render();
}

function pickPerson(characterId) {
  if (!putPending()) return render();
  person = person === characterId ? null : characterId;
  looked = null;
  if (person && mode === "empty") mode = "at";
  render();
  panelEl.scrollTop = 0; // (their clues are at the top)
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
  const leaveFor = async (to) => {
    closeStep();
    if (record && isPending(record) && canSaveBookSteps()) await saveNow();
    location.href = `steps.html?id=${encodeURIComponent(to)}`;
  };
  const go = (to) => {
    if (!to) return null;
    const n = Number(placeOfCase(to).number);
    const back = at > ids.indexOf(to);
    const words = back ? t("Caso precedente") : t("Caso successivo");
    return button(back ? `◀ ${n}` : `${n} ▶`, () => leaveFor(to), { title: words, "aria-label": `${words}: ${n}` });
  };
  const next = book() && steps.bookProgress(puzzle, book()) === "done" ? nextToWrite(ids, puzzle.id) : null;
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
    next
      ? button(t("Prossimo da scrivere: {n} ▶", { n: Number(placeOfCase(next).number) }), () => leaveFor(next), {
          class: "primary",
          "data-key": "next-to-write",
        })
      : "",
    !next && isStuckCase(puzzle.id)
      ? el("span", { class: "steps-stuck" }, t("⭐ Qui il solver si blocca: i passi del libro valgono doppio"))
      : "",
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

// Where the keyboard is, among buttons about to be drawn again: a selector for the same one, or null.
function focusOf(parent) {
  const at = document.activeElement;
  if (!parent.contains(at) || !at.matches(":focus-visible")) return null;
  const name = ["data-key", "data-person", "data-mode"].find((attribute) => at.hasAttribute(attribute));
  return name ? `[${name}="${at.getAttribute(name)}"]` : null;
}

function renderTools() {
  const peopleScroll = toolsEl.querySelector(".steps-people")?.scrollLeft ?? 0;
  const roomScroll = toolsEl.querySelector(".steps-rooms")?.scrollLeft ?? 0;
  const focused = focusOf(toolsEl);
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
    ["at", t("È qui"), "E"],
    ["only", t("Solo qui"), "S"],
    ["not", t("Non è qui"), "N"],
    ["empty", t("Nessuno qui"), "X"],
  ];
  toolsEl.append(
    people,
    el("div", { class: "steps-modes", role: "group", "aria-label": t("Che cosa dice il passo") }, [
      ...modes.map(([value, label, letter]) =>
        button(label, () => pickMode(value), {
          class: mode === value ? "selected" : "",
          "aria-pressed": String(mode === value),
          "data-mode": value,
          title: t("Tasto {n}", { n: letter }),
        })
      ),
      button(t("Altro fatto…"), otherFact, { "data-key": "other-fact" }),
    ])
  );
  toolsEl.append(
    el(
      "div",
      { class: "steps-rooms", role: "group", "aria-label": t("Zone intere") },
      places.map(({ name, cells, mark, color }) =>
        button([mark ? el("span", { class: "steps-swatch", style: `--swatch:${color}` }, mark) : null, name], () => onArea(cells))
      )
    ),
    // always there and always as tall, so that the map never moves under the finger
    el("div", { class: "steps-now" }, [
      notice
        ? el("p", { class: "steps-notice", role: "alert" }, notice)
        : el("p", { class: "muted steps-tip" }, pending.length ? t("Caselle scelte: {n}", { n: pending.length }) : tipOf()),
      pending.length
        ? button("✕", () => ((pending = []), render()), {
            title: t("Lascia perdere le caselle scelte"),
            "aria-label": t("Lascia perdere le caselle scelte"),
          })
        : null,
      pending.length ? button(t("✓ Aggiungi"), () => (putPending(), render()), { class: "primary", "data-key": "put" }) : null,
      button("↶", undo, { disabled: undoStack.length === 0, title: t("Annulla"), "aria-label": t("Annulla"), "data-key": "undo" }),
      button(t("✓ Fine del passo"), closeStep, {
        class: pending.length ? "" : "primary",
        "data-key": "close-step",
        disabled: open === null && !pending.length,
      }),
    ])
  );
  toolsEl.querySelector(".steps-people").scrollLeft = peopleScroll;
  toolsEl.querySelector(".steps-rooms").scrollLeft = roomScroll;
  if (focused) toolsEl.querySelector(focused)?.focus({ preventScroll: true });
}

// What to do next, in a line.
function tipOf() {
  if (mode === "empty") return t("Tocca le caselle dove non c'è nessuno, o una zona intera.");
  if (!person) return t("Scegli una persona, poi tocca la mappa.");
  const name = nameOf(person);
  if (mode === "at") return t("Tocca la casella dove sta {name}.", { name });
  return mode === "only"
    ? t("Tocca le caselle che restano a {name}, o una zona intera.", { name })
    : t("Tocca le caselle dove {name} non sta, o una zona intera.", { name });
}

// The rooms, then the cells of the roles and of the seals: each a tap.
const allPlaces = () => {
  const all = steps.standableCells(puzzle.grid);
  const rooms = puzzle.grid.zones.map((zone) => ({
    name: zoneDisplayName(zone),
    cells: all.filter(({ row, col }) => puzzle.grid.cells[row][col].zoneId === zone.id),
  }));
  const others = specialAreas(puzzle).map(({ id: area, name, mark, color }) => ({
    name,
    mark,
    color,
    cells: kindCells(puzzle.grid, area).standable,
  }));
  return [...rooms, ...others].filter(({ cells }) => cells.length);
};

function renderMap() {
  const domains = domainsNow();
  const groups = (book()?.groups ?? []).slice(0, written() ?? undefined);
  const ids = new Set(groups.flatMap((g) => g.steps));
  const facts = (book()?.steps ?? []).filter((s) => ids.has(s.id)).map((s) => s.conclusion);
  const placed = placedByPath({ steps: facts.map((conclusion) => ({ conclusion })) });
  const people = new Map(puzzle.characters.map((c) => [c.id, c]));
  const at = new Map([...placed].map(([who, cell]) => [k(cell), people.get(who)]));
  const nobody = new Set(facts.filter((f) => f.type === "empty").flatMap((f) => f.cells.map(k)));
  const lines = [...placed.values()].map(({ row, col }) => new Set([...linesOf(row, col)].map(k)));
  const chosen = new Set(pending.map(k));
  const ghosts = new Map((shown !== null ? (counterexamples.get(shown) ?? []) : []).map((p) => [k(p), people.get(p.characterId)]));
  const seen = looked === null ? null : cellsOfFact(looked);
  const token = (character, extra) => {
    const node = el("div", { class: `char-token ${extra}`, title: character.name });
    node.style.color = character.isVictim ? "var(--danger)" : characterColor(character);
    node.innerHTML = portraitOf(character);
    return node;
  };
  const tap = (row, col) => onCells([{ row, col }]);
  renderBoard(boardEl, puzzle.grid, {
    roles: puzzle.roles,
    // (dragging chooses more cells; with one to say, a finger that drags scrolls the page)
    ...(mode === "at" ? { onCellClick: tap } : { onCellTap: tap, onCellEnter: onDrag }),
    onLabelTap: (kind, index) => onArea(lineCells(puzzle.grid, kind, index)),
    decorateCell: (node, row, col) => {
      const here = `${row}:${col}`;
      if (seen?.cells.has(here)) node.classList.add(seen.keep ? "steps-keep" : "steps-out");
      if (chosen.has(here)) node.classList.add(mode === "only" ? "steps-keep" : "steps-out");
      const who = at.get(here);
      if (who) return void node.appendChild(token(who, ""));
      if (ghosts.has(here)) node.appendChild(token(ghosts.get(here), "steps-ghost"));
      if (!isOccupiable(puzzle.grid, row, col)) return;
      if (nobody.has(here)) return void node.classList.add("x-mark");
      if (person && !seen && !placed.has(person) && (!domains.get(person).has(here) || lines.some((line) => line.has(here))))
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
// The cells a fact is about: those left to the person, or those it takes away.
function cellsOfFact(factId) {
  const step = book()?.steps.find((other) => other.id === factId);
  const fact = step?.conclusion;
  if (fact?.type === "empty") return { cells: new Set(fact.cells.map(k)), keep: false };
  const who = fact?.characterId ?? fact?.clue?.characterId;
  if (!who) return null;
  const left = steps.domainsAt(puzzle, book(), factId).get(who);
  return fact.type === "not" && left.size > fact.cells.length
    ? { cells: new Set(fact.cells.map(k)), keep: false }
    : { cells: left, keep: true };
}
// The cells that share the row or the column (as the rules count them) with a cell.
function linesOf(row, col) {
  const { rowKey, colKey } = keys;
  return steps
    .standableCells(puzzle.grid)
    .filter((c) => rowKey(c.row, c.col) === rowKey(row, col) || colKey(c.row, c.col) === colKey(row, col));
}
let keys = null;
let places = [];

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

// What the human solver makes of a fact of the book: what it finds by itself, and what it could learn.
function reachLine(step) {
  const reach = ["yes", "more"].includes(answerOf(step)) ? record.checks[step.id].reach : null;
  if (reach?.solver !== SOLVER_VERSION || reach.how === "known") return null;
  const words = {
    reasoning: () => t("🧠 Il solver ci arriva: {name}", { name: techniqueName(reach.technique) }),
    trying: () => t("🧪 Il solver ci arriva solo per tentativi"),
    no: () => t("🎓 Il solver non ci arriva: questo passo gli insegna qualcosa"),
    unknown: () => t("Troppo lungo per dire se il solver ci arriva"),
  }[reach.how];
  return words ? el("span", { class: `steps-reach is-${reach.how}` }, words()) : null;
}

function factRow(step, line, writable) {
  const status = button("", () => {
    if (statusOf(step)[0] !== "no") return;
    shown = shown === step.id ? null : step.id;
    looked = null;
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
      button(
        line?.text ?? "",
        () => {
          looked = looked === step.id ? null : step.id;
          shown = null;
          render();
          if (looked !== null) toMap();
        },
        {
          class: "steps-say",
          "aria-pressed": String(looked === step.id),
          title: t("Mostra le caselle sulla mappa"),
          "data-key": `say-${step.id}`,
        }
      ),
      step.rule === "hypothesis" ? el("em", {}, ` ${t("(per tentativi)")}`) : null,
      state === "no" || state === "more" ? el("span", { class: `steps-why is-${state}` }, words) : null,
      reachLine(step),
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
      rows: "2",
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
  const cite = (clue, on) => {
    cited = on ? [...cited, clue.id] : cited.filter((c) => c !== clue.id);
    renderSteps();
  };
  // what the person says is under the eyes while one writes about them; a tap says the book cites it
  const own = person ? puzzle.clues.filter((c) => c.characterId === person) : [];
  const theirs = own.length
    ? el("div", { class: "steps-own" }, [
        el("strong", {}, t("Indizi di {name}", { name: nameOf(person) })),
        ...own.map((clue) =>
          el("div", { class: "steps-own-row" }, [
            button(describeClue(clue, puzzle), () => cite(clue, !cited.includes(clue.id)), {
              class: "steps-cite" + (cited.includes(clue.id) ? " on" : ""),
              "aria-pressed": String(cited.includes(clue.id)),
              title: t("Tocca se il libro lo cita"),
            }),
            button(t("▦ Caselle"), () => startFromClue(clue), {
              title: t("Scegli sulla mappa le caselle che questo indizio lascia a {name}", { name: nameOf(person) }),
            }),
          ])
        ),
      ])
    : null;
  const others = cited.length > 0 && cited.some((c) => !own.some((clue) => clue.id === c));
  const clues = el("details", { class: "steps-clues", open: others }, [
    el("summary", {}, t("Indizi citati dal libro per il prossimo fatto ({n})", { n: cited.length })),
    el(
      "div",
      { class: "steps-clue-list" },
      puzzle.clues.map((clue) =>
        el("label", {}, [
          el("input", {
            type: "checkbox",
            checked: cited.includes(clue.id),
            onChange: (e) => cite(clue, e.target.checked),
          }),
          clueName(clue),
        ])
      )
    ),
  ]);
  const isNew = index === null || index === book().groups.length;
  const title = !isNew
    ? t("Passo {n}", { n: index + 1 })
    : insertAt !== null
      ? t("Nuovo passo, prima del passo {n}", { n: insertAt + 1 })
      : t("Nuovo passo");
  return el("section", { class: "steps-writer panel" }, [
    el("div", { class: "steps-done-head" }, [
      el("h2", {}, title),
      insertAt !== null
        ? button(t("In fondo"), () => ((insertAt = null), render()), { title: t("Scrivi il passo nuovo dopo gli altri") })
        : null,
      button(t("📷 Foto della pagina"), pickPhoto, { "data-key": "photo", title: t("Aprila accanto alla mappa (o incollala con Ctrl+V)") }),
    ]),
    group?.steps.length ? el("ul", { class: "steps-facts" }, factsOf(group, true)) : null,
    theirs,
    text,
    clues,
    el("label", { class: "steps-trial" }, [
      el("input", { type: "checkbox", checked: trial, onChange: (e) => (trial = e.target.checked) }),
      t("Il libro ci arriva per tentativi («se fosse qui…»)"),
    ]),
    // (on a phone the other one is above the map, out of sight from here)
    button(t("✓ Fine del passo"), closeStep, { class: "primary steps-close-here", disabled: open === null && !pending.length }),
  ]);
}

function renderSteps() {
  const typing = panelEl.contains(document.activeElement) && document.activeElement.tagName === "TEXTAREA" ? document.activeElement : null;
  if (typing) return renderStatuses(); // never under the author's fingers
  const focused = focusOf(panelEl);
  const listScroll = panelEl.querySelector(".steps-list")?.scrollTop ?? 0;
  const clueScroll = panelEl.querySelector(".steps-clue-list")?.scrollTop ?? 0;
  clear(panelEl);
  const target = book();
  // (what a fact leans on is said only once it is known)
  const quiet = new Set((target?.steps ?? []).filter((s) => !record.checks[s.id]?.found && !s.cited).map((s) => s.id));
  const told = target ? describeDeductions(puzzle, target, { maxCells: MAX_LISTED, maxClues: MAX_CLUES, areas: true, quiet }) : [];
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
      panelEl.querySelector(".steps-writer").scrollIntoView({ block: "nearest" });
    };
    const before = () => {
      closeStep();
      insertAt = index;
      render();
      panelEl.querySelector(".steps-writer").scrollIntoView({ block: "nearest" });
    };
    list.appendChild(
      el("li", { class: "panel steps-done", value: String(index + 1) }, [
        el("div", { class: "steps-done-head" }, [
          el("strong", { role: "button", tabindex: "0", onClick: edit, onKeydown: onActivateKey(edit) }, t("Passo {n}", { n: index + 1 })),
          button("＋", before, {
            title: t("Scrivi un passo prima del passo {n}", { n: index + 1 }),
            "aria-label": t("Scrivi un passo prima del passo {n}", { n: index + 1 }),
            "data-key": `before-${index}`,
          }),
          button("✎", edit, {
            title: t("Riapri il passo {n}", { n: index + 1 }),
            "aria-label": t("Riapri il passo {n}", { n: index + 1 }),
          }),
          button(
            "🗑",
            () => {
              if (!confirm(t("Togliere il passo {n}?", { n: index + 1 }))) return;
              open = null;
              insertAt = null;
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
          insertAt = null;
          change((into) => Object.assign(into, steps.emptyBook()));
          render();
        },
        { class: "danger steps-wipe" }
      )
    );
  list.scrollTop = listScroll;
  const clueList = panelEl.querySelector(".steps-clue-list");
  if (clueList) clueList.scrollTop = clueScroll;
  if (focused) panelEl.querySelector(focused)?.focus({ preventScroll: true });
}

function render() {
  renderBar();
  renderTools();
  renderMap();
  renderSteps();
  refreshClueWizard();
}

// ---- start ------------------------------------------------------------------------------------------------------------------
async function bringIn() {
  const before = record?.editedAt;
  try {
    await fetchBookSteps([placeOfCase(puzzle.id).collection]);
    cloud = { state: "idle", text: "" };
  } catch (err) {
    cloud = { state: "error", text: err.message };
  }
  try {
    // what is waiting is saved even when the others' could not be read
    if ((await savePendingBookSteps()) > 0) cloud = { state: "idle", text: "" };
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
  const key = e.key.toLowerCase();
  const modeOf = { e: "at", s: "only", n: "not", x: "empty" }[key];
  if (modeOf) return pickMode(modeOf);
  const step = stepForKey(e.key);
  if (step) {
    const free = puzzle.characters.filter((c) => c.id === person || !placedByPath(book()).has(c.id));
    const next = steppedCharacter(free, person, step);
    if (next && next.id !== person) pickPerson(next.id);
    return;
  }
  // Enter puts the cells in, and then ends the step (on a button or on the map it is that button's, or that cell's)
  if (e.key === "Enter" && target === document.body) {
    if (pending.length) (putPending(), render());
    else if (open !== null) closeStep();
    return;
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
  places = allPlaces();
  record = bookStepsFor(puzzle);
  qs("#steps-title").textContent = puzzle.title;
  document.title = `${puzzle.title} - ${t("Passaggi del libro")}`;
  qs("#steps-back").href = `player.html?raccolta=${encodeURIComponent(placeOfCase(puzzle.id).collection)}`;
  setupClueWizard({ getPuzzle: () => puzzle, onChange: () => {}, boardEl });
  document.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    // (a sentence half written counts too: going to look at the photo on a phone may be the last thing this page sees)
    if (document.activeElement?.tagName === "TEXTAREA") document.activeElement.dispatchEvent(new Event("change"));
    saveNow();
  });
  // a tap on the legend under the map is that room, or the cells of that role
  boardEl.addEventListener("click", (e) => {
    const kind = e.target.closest("[data-kind]")?.dataset.kind;
    if (kind) onArea(kindCells(puzzle.grid, kind).standable);
  });
  // (a mouse wheel goes up and down: over the line of the areas it goes along)
  toolsEl.addEventListener(
    "wheel",
    (e) => {
      const line = e.target.closest(".steps-rooms");
      if (!line || !e.deltaY || line.scrollWidth <= line.clientWidth) return;
      e.preventDefault();
      line.scrollLeft += e.deltaY;
    },
    { passive: false }
  );
  wirePhoto();
  window.addEventListener("online", saveNow);
  window.addEventListener("pagehide", () => cancelSolver("entails"));
  render();
  bringIn();
}
