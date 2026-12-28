// What a fact of a book follows from, as few things as possible. `findPremises` starts from the clues it is given and, when they are not
// enough, from all of them: on a big case it then runs out of time while taking them out one by one, and what is left is everything. Here
// the clues are tried in growing groups (hers, those that name her, those about the scene, all); and when many are left, once more taking
// out the clues before the earlier facts (findPremises does the opposite, and leaves a dozen clues where one fact would do).
const { findPremises } = await import("../../src/solver/deductions/fromSolver.js");
const { entails, entailmentContext } = await import("../../src/solver/deductions/entails.js");

const TRIAL = 250_000; // work for each «would it follow without this one?»
const WHOLE = 1_500_000; // and for «does it follow at all?»

function cluesFirst(puzzle, conclusion, scope) {
  const context = entailmentContext(puzzle);
  const follows = (facts, clueIds) =>
    entails(puzzle, { facts: facts.map((f) => f.fact), clueIds, conclusion, maxWork: TRIAL, context }) === "yes";
  let facts = scope;
  let clues = puzzle.clues.map((c) => c.id);
  if (!follows(facts, clues)) return null;
  // half of them at a time while it works, then one by one
  for (let size = Math.ceil(clues.length / 2); size >= 1; size = size > 1 ? Math.ceil(size / 2) : 0)
    for (let i = 0; i < clues.length;) {
      const without = clues.filter((_, at) => at < i || at >= i + size);
      if (follows(facts, without)) clues = without;
      else i += size;
    }
  for (const fact of [...facts]) {
    const without = facts.filter((f) => f !== fact);
    if (follows(without, clues)) facts = without;
  }
  return { clues, steps: facts.map((f) => f.id) };
}

// -> { clues, steps, loose } or null; `loose`: nearly every clue of a case that has many: they were not really taken out.
export function fewestPremises(puzzle, conclusion, scope, cited = []) {
  const who = conclusion.characterId;
  const names = (clue) => who && JSON.stringify(clue.params ?? {}).includes(`"${who}"`);
  const own = puzzle.clues.filter((c) => c.characterId === who && who);
  const naming = puzzle.clues.filter((c) => own.includes(c) || names(c));
  const scene = puzzle.clues.filter((c) => naming.includes(c) || !c.characterId);
  const written = puzzle.clues.filter((c) => cited.includes(c.id));
  const groups = [own, naming, scene, written, puzzle.clues];
  let best = null;
  const tried = new Set();
  for (const clues of groups) {
    const key = clues.map((c) => c.id).join();
    if (tried.has(key)) continue;
    tried.add(key);
    const found = findPremises(
      { ...puzzle, clues },
      { conclusion, scope, clueIds: clues.map((c) => c.id), maxWork: WHOLE, trialWork: TRIAL }
    );
    if (!found) continue;
    if (!best || found.clues.length + found.steps.length < best.clues.length + best.steps.length) best = found;
    if (clues !== own || best.clues.length + best.steps.length <= 4) break;
  }
  if (!best) return null;
  const size = (x) => x.clues.length + x.steps.length;
  if (best.clues.length > 5 && scope.length > 0) {
    const other = cluesFirst(puzzle, conclusion, scope);
    if (other && size(other) < size(best)) best = other;
  }
  return { ...best, loose: puzzle.clues.length > 5 && best.clues.length >= puzzle.clues.length * 0.8 };
}
