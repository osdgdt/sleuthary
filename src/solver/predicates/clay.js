// The clay court (model/clay.js): the rule of the case and the clues about the footprints.
import { clayOf, trailAt, pathOf, passesOver, crossings, turns } from "../../model/clay.js";
import { posOfCharacter, countVerdict } from "./helpers.js";

// Everybody but the victim stands at the end of a trail, a trail each; over the victim's cell goes the trail of exactly
// one of them.
export function clayRulePredicate(puzzle) {
  const { grid } = puzzle;
  const clay = clayOf(grid);
  const victim = puzzle.characters.find((c) => c.isVictim);
  const suspects = puzzle.characters.filter((c) => !c.isVictim);
  return (pm, isComplete) => {
    const at = victim && posOfCharacter(pm, victim.id);
    if (at && !clay.onSomePath.has(`${at.row},${at.col}`)) return false;
    const used = new Set();
    let open = 0;
    let over = 0;
    for (const suspect of suspects) {
      const pos = posOfCharacter(pm, suspect.id);
      if (!pos) {
        open++;
        continue;
      }
      const trail = trailAt(grid, pos);
      if (!trail || used.has(trail.index)) return false;
      used.add(trail.index);
      if (at && passesOver(pathOf(grid, pos), at)) over++;
    }
    if (over > 1) return false;
    if (at && over === 0) {
      const stillCan = open > 0 && clay.trails.some((t) => !used.has(t.index) && [...t.paths.values()].some((p) => passesOver(p, at)));
      if (!stillCan) return false;
    }
    return isComplete ? true : undefined;
  };
}

// Two people, judged on the paths they walked.
const pair = (puzzle, ownerId, targetId, judge) => (pm) => {
  const a = posOfCharacter(pm, ownerId);
  const b = posOfCharacter(pm, targetId);
  if (targetId === ownerId) return false;
  const mine = a && pathOf(puzzle.grid, a);
  const theirs = b && pathOf(puzzle.grid, b);
  if ((a && !mine) || (b && !theirs)) return false;
  return mine && theirs ? judge(mine, theirs) : undefined;
};

// One person alone.
const own = (puzzle, ownerId, judge) => (pm) => {
  const at = posOfCharacter(pm, ownerId);
  if (!at) return undefined;
  const trail = trailAt(puzzle.grid, at);
  return trail ? judge(trail, pathOf(puzzle.grid, at)) : false;
};

const wantedOf = (params) => (Number.isFinite(params.count) ? params.count : 1);

export const builders = {
  trailMeets: ({ puzzle, ownerId, params }) =>
    pair(puzzle, ownerId, params.targetId, (a, b) => {
      const n = crossings(a, b);
      return countVerdict(n, n, wantedOf(params), params.countCompare);
    }),
  trailMeetsCount: ({ puzzle, ownerId, params }) => {
    const others = puzzle.characters.filter((c) => !c.isVictim && c.id !== ownerId);
    return (pm, isComplete) => {
      const at = posOfCharacter(pm, ownerId);
      if (!at) return undefined;
      const mine = pathOf(puzzle.grid, at);
      if (!mine) return false;
      let lo = 0;
      let hi = 0;
      for (const other of others) {
        const pos = posOfCharacter(pm, other.id);
        if (!pos) {
          if (!isComplete) hi++;
          continue;
        }
        const theirs = pathOf(puzzle.grid, pos);
        if (theirs && crossings(mine, theirs) > 0) {
          lo++;
          hi++;
        }
      }
      return countVerdict(lo, hi, wantedOf(params), params.countCompare);
    };
  },
  trailSide: ({ puzzle, ownerId, params }) => own(puzzle, ownerId, (trail) => trail.from === params.direction),
  trailTurns: ({ puzzle, ownerId, params }) =>
    own(puzzle, ownerId, (_trail, path) => {
      const n = turns(path);
      return countVerdict(n, n, wantedOf(params), params.countCompare);
    }),
  trailLonger: ({ puzzle, ownerId, params }) => pair(puzzle, ownerId, params.targetId, (a, b) => a.length > b.length),
  trailWet: ({ puzzle, ownerId }) => own(puzzle, ownerId, (trail) => trail.wet),
};
