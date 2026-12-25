import { gemReader, gemCells, inReach, stepsTo } from "../../model/gems.js";
import { posOfCharacter, countVerdict } from "./helpers.js";

// How many gems a person on the map has: at least `lo`, at most `hi`, whatever the people still to come do.
function haul(gems, id) {
  let lo = 0;
  let hi = 0;
  for (const { owner, others, floor } of gems) {
    if (owner !== id) continue;
    hi++;
    if (!others && !floor) lo++;
  }
  return { lo, hi };
}

export const builders = {
  gemsTaken: ({ puzzle, ownerId, params }) => {
    const read = gemReader(puzzle);
    const wanted = Number.isFinite(params.count) ? params.count : 1;
    return (pm, isComplete) => {
      if (!posOfCharacter(pm, ownerId)) return undefined;
      const { lo, hi } = haul(read(pm, isComplete), ownerId);
      return countVerdict(lo, hi, wanted, params.countCompare);
    };
  },
  gemsMore: ({ puzzle, ownerId, params }) => {
    const read = gemReader(puzzle);
    const { targetId } = params;
    return (pm, isComplete) => {
      if (!targetId || targetId === ownerId || (!pm.has(ownerId) && !pm.has(targetId))) return undefined;
      const gems = read(pm, isComplete);
      const range = (id) => (posOfCharacter(pm, id) ? haul(gems, id) : { lo: 0, hi: gems.filter((g) => g.others).length });
      const mine = range(ownerId);
      const theirs = range(targetId);
      if (mine.lo > theirs.hi) return true;
      return mine.hi <= theirs.lo ? false : undefined;
    };
  },
  // (local: the two of them are the only rivals a gem on the crossing of their lines can have)
  gemsFrom: ({ puzzle, ownerId, params }) => {
    const gems = gemCells(puzzle.grid);
    return (pm) => {
      const at = posOfCharacter(pm, ownerId);
      const other = posOfCharacter(pm, params.targetId);
      if (!at || !other || params.targetId === ownerId) return undefined;
      return gems.some((gem) => inReach(gem, at) && inReach(gem, other) && stepsTo(gem, at) < stepsTo(gem, other));
    };
  },
  gemsLeft: ({ puzzle, params }) => {
    const read = gemReader(puzzle);
    const wanted = Number.isFinite(params.count) ? params.count : 1;
    return (pm, isComplete) => {
      const gems = read(pm, isComplete);
      const hi = gems.filter((g) => g.floor).length;
      const lo = gems.filter((g) => g.floor && !g.others && g.owner === null).length;
      return countVerdict(lo, hi, wanted, params.countCompare);
    };
  },
};
