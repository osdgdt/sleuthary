// Clue types about the layers of a case in rings (model/clues/rings.js). Layer 1 is the edge of the map.
import { ringOf } from "../../model/rings.js";
import { idsOf } from "../../model/targetSets.js";
import { posOfCharacter, anyOf, countVerdict } from "./helpers.js";

const ORDER = {
  inner: (mine, theirs) => mine > theirs,
  outer: (mine, theirs) => mine < theirs,
  same: (mine, theirs) => mine === theirs,
  justInside: (mine, theirs) => mine === theirs + 1,
  justOutside: (mine, theirs) => mine === theirs - 1,
};

export const builders = {
  onRing: ({ puzzle, ownerId, params }) => {
    const wanted = Number.isFinite(params.ring) ? params.ring : 1;
    return (pm) => {
      const at = posOfCharacter(pm, ownerId);
      return at ? ringOf(puzzle.grid, at.row, at.col) === wanted : undefined;
    };
  },

  // (the target may be a set of people: any of them)
  ringOrder: ({ puzzle, ownerId, params }) => {
    const order = ORDER[params.relation];
    const ids = idsOf(params.targetId).filter((id) => id !== ownerId);
    return (pm) => {
      const a = posOfCharacter(pm, ownerId);
      if (!a || !order || ids.length === 0) return undefined;
      const mine = ringOf(puzzle.grid, a.row, a.col);
      return anyOf(
        ids.map((id) => {
          const b = posOfCharacter(pm, id);
          return b ? order(mine, ringOf(puzzle.grid, b.row, b.col)) : undefined;
        })
      );
    };
  },

  ringMates: ({ puzzle, ownerId, params }) => {
    const wanted = Number.isFinite(params.count) ? params.count : 1;
    return (pm, isComplete) => {
      const at = posOfCharacter(pm, ownerId);
      if (!at) return undefined;
      const mine = ringOf(puzzle.grid, at.row, at.col);
      let lo = 0;
      let open = 0;
      for (const character of puzzle.characters) {
        if (character.id === ownerId) continue;
        const pos = posOfCharacter(pm, character.id);
        if (!pos) open++;
        else if (ringOf(puzzle.grid, pos.row, pos.col) === mine) lo++;
      }
      return countVerdict(lo, isComplete ? lo : lo + open, wanted, params.countCompare);
    };
  },
};
