// The steps of a book copied by hand (the page steps.html): a path in the form of model/deductions.js, version 2, written one step
// of the book at a time. A step of the book is a GROUP: its facts (who is where, who is not, nobody here, something said as a
// clue) and, if the author wants, its own words. Nothing here touches the page. The functions that change a path change it in place.
import { BOOK_VERSION, FREE_RULE, MAX_GROUP_TEXT } from "./deductions.js";
import { domainsFrom, placedByPath } from "./deductionsEdit.js";
import { isOccupiable } from "./grid.js";

const key = ({ row, col }) => `${row}:${col}`;

export const emptyBook = () => ({ version: BOOK_VERSION, source: "libro", steps: [], groups: [] });

export function standableCells(grid) {
  const cells = [];
  for (let row = 0; row < grid.size.rows; row++)
    for (let col = 0; col < grid.size.cols; col++) if (isOccupiable(grid, row, col)) cells.push({ row, col });
  return cells;
}

const nextId = (book) => book.steps.reduce((max, step) => Math.max(max, step.id), 0) + 1;

// The steps up to a group (excluded): what the steps of that group may lean on, besides what the group itself has said before.
export const stepsBefore = (book, stepId) =>
  book.steps.slice(
    0,
    book.steps.findIndex((step) => step.id === stepId)
  );

// Where everybody can still be after `count` groups (all of them when null). Map characterId -> Set of "row:col"
export function domainsAfter(puzzle, book, count = null) {
  const groups = count === null ? book.groups : book.groups.slice(0, count);
  const ids = new Set(groups.flatMap((group) => group.steps));
  const facts = book.steps.filter((step) => ids.has(step.id)).map((step) => step.conclusion);
  return domainsFrom(puzzle.characters, standableCells(puzzle.grid), facts);
}

// Where everybody can still be once a fact has been said (what the map shows of a fact that is looked at).
export function domainsAt(puzzle, book, stepId) {
  const upTo = book.steps.slice(0, book.steps.findIndex((step) => step.id === stepId) + 1);
  return domainsFrom(
    puzzle.characters,
    standableCells(puzzle.grid),
    upTo.map((step) => step.conclusion)
  );
}

export function addGroup(book, at = book.groups.length) {
  book.groups.splice(at, 0, { steps: [] });
  return at;
}

// A new fact at the end of a group. `clues`: the clues the book cites (none: the solver looks for them); `trial`: the book got
// there by trying. Returns the step.
export function addFact(book, groupIndex, conclusion, { clues = [], trial = false } = {}) {
  const step = {
    id: nextId(book),
    rule: trial ? "hypothesis" : FREE_RULE,
    premises: { clues: [...clues], steps: [] },
    conclusion,
    ...(clues.length ? { cited: true } : {}),
  };
  const group = book.groups[groupIndex];
  const position = book.groups.slice(0, groupIndex + 1).reduce((sum, g) => sum + g.steps.length, 0);
  book.steps.splice(position, 0, step);
  group.steps.push(step.id);
  step.premises.steps = stepsBefore(book, step.id).map((s) => s.id);
  return step;
}

// Takes steps out, and out of what the others cite.
function dropSteps(book, ids) {
  const gone = new Set(ids);
  book.steps = book.steps.filter((step) => !gone.has(step.id));
  for (const step of book.steps) step.premises.steps = step.premises.steps.filter((id) => !gone.has(id));
  for (const group of book.groups) group.steps = group.steps.filter((id) => !gone.has(id));
}

export const removeFact = (book, stepId) => dropSteps(book, [stepId]);

export function removeGroup(book, index) {
  dropSteps(book, book.groups[index].steps);
  book.groups.splice(index, 1);
}

export function setGroupText(book, index, text) {
  const clean = String(text ?? "")
    .trim()
    .slice(0, MAX_GROUP_TEXT);
  if (clean) book.groups[index].text = clean;
  else delete book.groups[index].text;
}

// The fact «this person can only be in `cells`»: where they are, when it is one cell; else everything else is ruled out.
// null when it says nothing new.
export function onlyIn(puzzle, domains, characterId, cells) {
  if (cells.length === 1) return { type: "at", characterId, cell: { row: cells[0].row, col: cells[0].col } };
  const keep = new Set(cells.map(key));
  const out = standableCells(puzzle.grid).filter((cell) => domains.get(characterId).has(key(cell)) && !keep.has(key(cell)));
  return out.length ? { type: "not", characterId, cells: out } : null;
}

export const isEmptyBook = (book) => !book || (book.steps.length === 0 && !book.groups.some((group) => group.text));

// "todo" | "partial" | "done" (everybody has a place).
export function bookProgress(puzzle, book) {
  if (isEmptyBook(book)) return "todo";
  return puzzle.characters.every((c) => placedByPath(book).has(c.id)) ? "done" : "partial";
}

// The older form of a solution of the book (player/walkthrough.js: words, with the places, the notes and the crosses of each step)
// as steps of this one.
export function bookFromWalkthrough(puzzle, walkthrough) {
  const book = emptyBook();
  const solution = new Map((puzzle.solution?.placements ?? []).map((p) => [p.characterId, { row: p.row, col: p.col }]));
  const cellsOf = (list) => list.map(([row, col]) => ({ row, col })).filter(({ row, col }) => isOccupiable(puzzle.grid, row, col));
  for (const step of walkthrough?.steps ?? []) {
    const at = addGroup(book);
    setGroupText(book, at, step.text);
    for (const { who, cells } of step.maybe ?? []) {
      if ((step.place ?? []).includes(who)) continue; // the place says it all
      const fact = onlyIn(puzzle, domainsAfter(puzzle, book), who, cellsOf(cells));
      if (fact) addFact(book, at, fact);
    }
    for (const { who, cells } of step.exclude ?? []) {
      const list = cellsOf(cells);
      if (list.length) addFact(book, at, who === null ? { type: "empty", cells: list } : { type: "not", characterId: who, cells: list });
    }
    for (const who of step.place ?? []) if (solution.has(who)) addFact(book, at, { type: "at", characterId: who, cell: solution.get(who) });
  }
  return book;
}
