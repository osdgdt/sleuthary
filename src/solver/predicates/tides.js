// Clue types about the tides (model/clues/tides.js). The islets depend only on the map, so they are worked out once.
import { isUnder, isletsAt } from "../../model/tides.js";
import { idsOf } from "../../model/targetSets.js";
import { posOfCharacter, anyOf, countVerdict } from "./helpers.js";

const tideOf = (params) => (params.tide === 2 ? 2 : 1);

export const builders = {
  underAt: ({ puzzle, ownerId, params }) => {
    const tide = tideOf(params);
    return (pm) => {
      const at = posOfCharacter(pm, ownerId);
      return at ? isUnder(puzzle.grid, at.row, at.col, tide) : undefined;
    };
  },

  // (the target may be a set of people: on the same islet as any of them; whoever is in the water is on no islet)
  sameIslet: ({ puzzle, ownerId, params }) => {
    const islets = isletsAt(puzzle.grid, tideOf(params));
    const ids = idsOf(params.targetId).filter((id) => id !== ownerId);
    return (pm) => {
      const a = posOfCharacter(pm, ownerId);
      if (!a || ids.length === 0) return undefined;
      const mine = islets.get(`${a.row},${a.col}`);
      if (mine === undefined) return false;
      return anyOf(
        ids.map((id) => {
          const b = posOfCharacter(pm, id);
          return b ? islets.get(`${b.row},${b.col}`) === mine : undefined;
        })
      );
    };
  },

  // (says nothing true of somebody in the water: they have no islet)
  isletMates: ({ puzzle, ownerId, params }) => {
    const islets = isletsAt(puzzle.grid, tideOf(params));
    const wanted = Number.isFinite(params.count) ? params.count : 1;
    return (pm, isComplete) => {
      const at = posOfCharacter(pm, ownerId);
      if (!at) return undefined;
      const mine = islets.get(`${at.row},${at.col}`);
      if (mine === undefined) return false;
      let lo = 0;
      let open = 0;
      for (const character of puzzle.characters) {
        if (character.id === ownerId) continue;
        const pos = posOfCharacter(pm, character.id);
        if (!pos) open++;
        else if (islets.get(`${pos.row},${pos.col}`) === mine) lo++;
      }
      return countVerdict(lo, isComplete ? lo : lo + open, wanted, params.countCompare);
    };
  },
};
