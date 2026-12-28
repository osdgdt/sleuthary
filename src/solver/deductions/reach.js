// Would the human solver (techniques/engine.js) find this fact by itself, starting from what has been said before it? Asked of every
// fact copied from a book (the page steps.html, tools/book-report.mjs): the facts it does not find are the reasonings it lacks.
//
//   reachOf(puzzle, { facts, conclusion, maxWork, deadline }) -> { how, technique? }
//     how  "known"      it is nothing new: the facts before already say it
//          "reasoning"  it gets there; `technique` is the hardest reasoning it needed (the easiest level that is enough is looked for)
//          "trying"     only by supposing the contrary and finding a contradiction (what a person calls trying)
//          "no"         not even so
//          "unknown"    the budget ended first
import { humanSolve } from "../techniques/engine.js";
import { LEVELS, techniqueById } from "../techniques/catalog.js";
import { isOccupiable } from "../../model/grid.js";
import { domainsFrom } from "../../model/deductionsEdit.js";

const key = ({ row, col }) => `${row}:${col}`;
const MAX_WORK = 6_000_000; // for each time the solver runs
const REASONED = LEVELS.filter((level) => level !== "expert");

export function reachOf(puzzle, { facts, conclusion, maxWork = MAX_WORK, deadline = null }) {
  const cells = [];
  for (let row = 0; row < puzzle.grid.size.rows; row++)
    for (let col = 0; col < puzzle.grid.size.cols; col++) if (isOccupiable(puzzle.grid, row, col)) cells.push({ row, col });
  const byKey = new Map(cells.map((cell) => [key(cell), cell]));
  // what has been said: cells left to each person, and the facts said as clues, which count as clues
  const left = domainsFrom(puzzle.characters, cells, facts);
  const said = facts.filter((fact) => fact.type === "clue").map((fact, i) => ({ ...fact.clue, id: `said_${i}` }));
  const known = { ...puzzle, clues: [...puzzle.clues, ...said] };
  const domains = new Map([...left].map(([id, keys]) => [id, [...keys].map((k) => byKey.get(k)).filter(Boolean)]));
  let gaveUp = false;
  const solve = (options, source = known) => {
    const result = humanSolve(source, { domains, maxLevel: "hard", maxWork, deadline, ...options });
    if (result.status === "limit") gaveUp = true;
    return result;
  };

  if (conclusion.type === "clue") {
    // a clue is found when its contrary cannot be
    const contrary = { ...conclusion.clue, id: "contrary", negate: !conclusion.clue.negate };
    for (const maxLevel of REASONED) {
      const result = solve({ maxLevel }, { ...known, clues: [...known.clues, contrary] });
      if (result.status === "contradiction") return { how: "reasoning", technique: hardestOf(result.steps) };
    }
    return { how: gaveUp ? "unknown" : "no" };
  }

  const wanted = targetsOf(puzzle, conclusion, domains); // [{ id, cell }]: the cells that must go
  if (wanted.length === 0) return { how: "known" };
  for (const maxLevel of REASONED) {
    const result = solve({ maxLevel });
    const upTo = stepsUntil(result.steps, wanted);
    if (upTo) return { how: "reasoning", technique: hardestOf(upTo) };
  }
  for (const { id, cell } of wanted) {
    const result = solve({ placements: [[id, cell]] });
    if (result.status !== "contradiction") return { how: gaveUp ? "unknown" : "no" };
  }
  return { how: "trying" };
}

// The cells a conclusion takes away, among those still possible.
function targetsOf(puzzle, conclusion, domains) {
  const among = (id, test) => (domains.get(id) ?? []).filter(test).map((cell) => ({ id, cell }));
  if (conclusion.type === "at") return among(conclusion.characterId, (cell) => key(cell) !== key(conclusion.cell));
  const out = new Set(conclusion.cells.map(key));
  const about = conclusion.type === "empty" ? puzzle.characters.map((c) => c.id) : [conclusion.characterId];
  return about.flatMap((id) => among(id, (cell) => out.has(key(cell))));
}

// The solver's steps up to the one that has taken all those cells away, or null.
function stepsUntil(steps, wanted) {
  const missing = new Map(wanted.map(({ id, cell }) => [`${id}|${key(cell)}`, cell]));
  for (const [i, step] of steps.entries()) {
    for (const cell of step.eliminated ?? []) missing.delete(`${step.characterId}|${key(cell)}`);
    // placed: every other cell of theirs is gone
    if (step.placed)
      for (const name of [...missing.keys()])
        if (name.startsWith(`${step.characterId}|`) && name !== `${step.characterId}|${key(step.placed)}`) missing.delete(name);
    if (missing.size === 0) return steps.slice(0, i + 1);
  }
  return null;
}

const hardestOf = (steps) =>
  steps.reduce((best, { technique }) => (!best || techniqueById(technique).index > techniqueById(best).index ? technique : best), null);
