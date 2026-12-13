// Checkmate (model/mate.js): the rule of the case and the clues about who has whom in their sights.
import { attackedCells, cellsAroundKing, isFurniture } from "../../model/mate.js";
import { idsOf } from "../../model/targetSets.js";
import { posOfCharacter, countVerdict } from "./helpers.js";

const key = (cell) => `${cell.row},${cell.col}`;

// What one placed piece attacks, as two sets of cells: for certain, and possibly.
function reach(puzzle, pm, character) {
  const sure = new Set();
  const maybe = new Set();
  for (const cell of attackedCells(puzzle, pm, character)) {
    maybe.add(key(cell));
    if (cell.sure) sure.add(key(cell));
  }
  return { sure, maybe };
}

export function mateRulePredicate(puzzle) {
  const king = puzzle.characters.find((c) => c.isVictim);
  const pieces = puzzle.characters.filter((c) => !c.isVictim);
  return (pm, isComplete) => {
    const at = king && posOfCharacter(pm, king.id);
    if (!at) return undefined;
    const placed = pieces.filter((c) => posOfCharacter(pm, c.id)).map((c) => reach(puzzle, pm, c));
    const open = pieces.length - placed.length;
    const checking = placed.filter((r) => r.sure.has(key(at))).length;
    if (checking > 1) return false;
    if (open === 0) {
      if (checking === 0 && !placed.some((r) => r.maybe.has(key(at)))) return false;
      const uncovered = cellsAroundKing(puzzle.grid, at).some(
        (cell) => !isFurniture(puzzle.grid, cell) && !placed.some((r) => r.maybe.has(key(cell)))
      );
      if (uncovered) return false;
    }
    if (!isComplete) return undefined;
    return checking === 1;
  };
}

// Who attacks the owner, and whom the owner attacks: at least `lo`, at most `hi`.
function bounds(puzzle, pm, ownerId, isComplete, hits) {
  const at = posOfCharacter(pm, ownerId);
  if (!at) return null;
  let lo = 0;
  let hi = 0;
  for (const other of puzzle.characters) {
    if (other.id === ownerId || other.isVictim) continue;
    const pos = posOfCharacter(pm, other.id);
    if (!pos) {
      if (!isComplete) hi++;
      continue;
    }
    const { sure, maybe } = hits(other, pos, at);
    if (isComplete ? maybe : sure) lo++;
    if (maybe) hi++;
  }
  return { lo, hi };
}

const owner = (puzzle, id) => puzzle.characters.find((c) => c.id === id);
const seenBy = (puzzle, pm, attacker, cell) => {
  const r = reach(puzzle, pm, attacker);
  return { sure: r.sure.has(key(cell)), maybe: r.maybe.has(key(cell)) };
};

export const builders = {
  attacks: ({ puzzle, ownerId, params }) => {
    const ids = idsOf(params.targetId).filter((id) => id !== ownerId);
    return (pm, isComplete) => {
      if (!posOfCharacter(pm, ownerId) || ids.length === 0) return undefined;
      let undecided = false;
      for (const id of ids) {
        const pos = posOfCharacter(pm, id);
        if (!pos) {
          undecided = true;
          continue;
        }
        const hit = seenBy(puzzle, pm, owner(puzzle, ownerId), pos);
        if (isComplete ? hit.maybe : hit.sure) return true;
        if (hit.maybe) undecided = true;
      }
      return undecided ? undefined : false;
    };
  },
  attacksCount: ({ puzzle, ownerId, params }) => {
    const wanted = Number.isFinite(params.count) ? params.count : 1;
    return (pm, isComplete) => {
      const found = bounds(puzzle, pm, ownerId, isComplete, (other, pos) => seenBy(puzzle, pm, owner(puzzle, ownerId), pos));
      return found ? countVerdict(found.lo, found.hi, wanted, params.countCompare) : undefined;
    };
  },
  attackedBy: ({ puzzle, ownerId, params }) => {
    const wanted = Number.isFinite(params.count) ? params.count : 1;
    return (pm, isComplete) => {
      const found = bounds(puzzle, pm, ownerId, isComplete, (other, pos, at) => seenBy(puzzle, pm, other, at));
      return found ? countVerdict(found.lo, found.hi, wanted, params.countCompare) : undefined;
    };
  },
};
