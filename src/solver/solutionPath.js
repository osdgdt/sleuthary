// The solution of ANY case as a short story, one person at a time, the way a friend would tell it: «she can be here, here or
// here; not here, because of these two clues; so she is there». Who comes next is whoever takes the least explaining.
//
//   solutionPath(puzzle, placements) -> { complete, steps: [Step] }      (`placements`: the one solution of the case)
//   Step = { who, cell: [row, col],
//            own: [clue ids]     the clues that speak of this person and read by themselves, with who is already on the map,
//            cells: [[row, col]] where those clues (and the rows and columns already taken) let them be; `cell` is one of them,
//            ruledOut: [{ cells: [[row, col]], clues: [clue ids], stuck: characterId | null }] }
//                                why not in the others: the fewest clues that make it impossible (each one is needed), and who,
//                                if they were there, would have no cell left
//   `complete: false`: too long to explain in the time a page can wait: from there on the steps (`bare`) only say who is where.
//
// Every «not there» is proved with the strict check of the deductions (deductions/entails.js), with the clues it cites only.
// No words here (it runs in the solver's worker): the page writes them, src/player/solutionWords.js.
import { hasIdol } from "../model/idol.js";
import { hasNotebook } from "../model/notebook.js";
import { isOccupiable } from "../model/grid.js";
import { lineKeyFns } from "../model/sectors.js";
import { entails, entailmentContext, withClues } from "./deductions/entails.js";
import { buildPredicates } from "./predicates/index.js";
import { humanSolve } from "./techniques/engine.js";

const PATH_TIME_MS = 25_000;
const PROOF_WORK = 600_000; // to prove that somebody cannot be in a cell
const TRIAL_WORK = 30_000; // to see whether a clue can be left out of a proof (undecided: it stays)
const STUCK_WORK = 60_000;
const COMPARED = 4; // how many people are looked at closely before choosing who comes next

const pair = ({ row, col }) => [row, col];
const keyOf = ({ row, col }) => `${row},${col}`;

class OutOfTime extends Error {}

// Only where everybody is, the victim last.
function positions(puzzle, placements) {
  const victims = new Set(puzzle.characters.filter((c) => c.isVictim).map((c) => c.id));
  const order = [...placements].sort((a, b) => victims.has(a.characterId) - victims.has(b.characterId));
  return order.map((p) => ({ who: p.characterId, cell: pair(p), own: [], cells: [pair(p)], ruledOut: [], bare: true }));
}

export function solutionPath(puzzle, placements, { onProgress = null, timeMs = PATH_TIME_MS } = {}) {
  const steps = [];
  try {
    tell(puzzle, placements, steps, onProgress, Date.now() + timeMs);
    return { complete: true, steps };
  } catch (error) {
    if (!(error instanceof OutOfTime)) throw error;
    const told = new Set(steps.map((s) => s.who));
    const rest = placements.filter((p) => !told.has(p.characterId));
    return { complete: false, steps: [...steps, ...positions(puzzle, rest)] };
  }
}

// Adds the steps to `steps` as they are found.
function tell(puzzle, placements, steps, onProgress, end) {
  const solution = new Map(placements.map((p) => [p.characterId, { row: p.row, col: p.col }]));
  const context = entailmentContext(puzzle);
  const allClues = puzzle.clues.map((c) => c.id);
  const lines = lineKeyFns(puzzle.grid);
  const lineIds = ({ row, col }) => [
    `r${lines.rowKey(row, col)}`,
    `c${lines.colKey(row, col)}`,
    ...(lines.pillarKey ? [`p${lines.pillarKey(row, col)}`] : []),
  ];
  const cells = [];
  for (let row = 0; row < puzzle.grid.size.rows; row++)
    for (let col = 0; col < puzzle.grid.size.cols; col++) if (isOccupiable(puzzle.grid, row, col)) cells.push({ row, col });
  // where a clue can be taken at its word (a hidden idol makes some of them false, a torn notebook hides whose they are)
  const readable = context.plain && !hasIdol(puzzle.grid) && !hasNotebook(puzzle.grid);
  const predicates = readable ? buildPredicates(puzzle) : [];

  const placed = new Map();
  const facts = () => [...placed].map(([characterId, cell]) => ({ type: "at", characterId, cell }));
  const check = (who, cell, clueIds, maxWork) => {
    if (Date.now() > end) throw new OutOfTime();
    const conclusion = { type: "not", characterId: who, cells: [cell] };
    return entails(puzzle, { facts: facts(), clueIds, conclusion, maxWork, context }) === "yes";
  };

  // What the clues say by themselves about somebody, with the people already on the map.
  function reading(who) {
    const taken = new Set([...placed.values()].flatMap(lineIds));
    const free = cells.filter((cell) => !lineIds(cell).some((line) => taken.has(line)));
    const own = new Set();
    const map = new Map(placed);
    const left = free.filter((cell) => {
      map.set(who, cell);
      const against = predicates.filter(({ clue, predicate }) => clue.id !== null && predicate(map, false) === false).map((x) => x.clue);
      // the person's own clue is the natural one to quote, when there is one
      const quoted = against.find((clue) => clue.characterId === who) ?? against[0];
      if (quoted) own.add(quoted.id);
      return !quoted;
    });
    return { who, left, own: allClues.filter((id) => own.has(id)) };
  }

  // The fewest clues that rule a cell out for somebody (none that could be left out). What was enough once stays enough: people
  // are only added to the map, so the last answer is where the next search starts.
  const enough = new Map();
  function against(who, cell) {
    const id = `${who}|${keyOf(cell)}`;
    const known = enough.get(id);
    if (known?.placed === placed.size) return known.clues;
    let clues = known?.clues ?? allClues;
    if (!known && !check(who, cell, clues, PROOF_WORK)) throw new OutOfTime();
    // first the clues that have nothing to do with this person, so that those about them are the last to go
    const about = (clueId) => {
      const clue = puzzle.clues.find((c) => c.id === clueId);
      return clue.characterId === who ? 2 : JSON.stringify(clue.params ?? {}).includes(`"${who}"`) ? 1 : 0;
    };
    for (const clueId of [...clues].sort((a, b) => about(a) - about(b))) {
      const without = clues.filter((x) => x !== clueId);
      if (check(who, cell, without, TRIAL_WORK)) clues = without;
    }
    enough.set(id, { clues, placed: placed.size });
    return clues;
  }

  // Who would be left without a cell if `who` stood there, reading only these clues.
  function stuckBy(who, cell, clues) {
    const spots = new Map([...placed, [who, cell]]);
    const solved = humanSolve(withClues(puzzle, clues), { maxLevel: "hard", placements: spots, maxWork: STUCK_WORK });
    if (solved.status !== "contradiction" || solved.steps.length === 0) return null;
    // nobody else was placed on the way: the story would be longer than a line
    if (solved.steps.some((s) => s.placed)) return null;
    return solved.steps[solved.steps.length - 1].characterId;
  }

  function explain({ who, left, own }) {
    const target = solution.get(who);
    const groups = new Map();
    for (const cell of left) {
      if (keyOf(cell) === keyOf(target)) continue;
      const clues = against(who, cell);
      const id = clues.join();
      if (!groups.has(id)) groups.set(id, { cells: [], clues });
      groups.get(id).cells.push(cell);
    }
    const ruledOut = [...groups.values()];
    return { who, own, left, ruledOut, cost: ruledOut.reduce((n, g) => n + 2 + g.clues.length, 0) + own.length * 0.1 };
  }

  const everybody = puzzle.characters.map((c) => c.id);
  while (placed.size < everybody.length) {
    onProgress?.(placed.size / everybody.length);
    const waiting = everybody
      .filter((id) => !placed.has(id))
      .map(reading)
      .sort((a, b) => a.left.length - b.left.length);
    let best = null;
    for (const [i, view] of waiting.entries()) {
      // (whoever has one cell left needs no comparing; past a few people the explanations only get longer)
      if (best && (best.cost < 3 || i >= COMPARED)) break;
      const told = explain(view);
      if (!best || told.cost < best.cost) best = told;
    }
    const target = solution.get(best.who);
    steps.push({
      who: best.who,
      cell: pair(target),
      own: best.own,
      cells: best.left.map(pair),
      ruledOut: best.ruledOut.map((group) => {
        const stuck = [...new Set(group.cells.map((cell) => stuckBy(best.who, cell, group.clues)))];
        return { cells: group.cells.map(pair), clues: group.clues, stuck: stuck.length === 1 ? stuck[0] : null };
      }),
    });
    placed.set(best.who, target);
  }
}
