// Clue types about the order of the rooms, parity and counts along a direction (model/clues/order.js).
import { idsOf } from "../../model/targetSets.js";
import { posOfCharacter, anyOf, zoneAt, personHasProperty, countVerdict } from "./helpers.js";

export const builders = {
  // Every chosen room has an even (or odd) number of people. Settled only when everybody is placed.
  roomsParity: ({ puzzle, params }) => {
    const rooms = idsOf(params.zoneIds);
    const wantedRest = params.parity === "odd" ? 1 : 0;
    return (pm, isComplete) => {
      const counts = new Map(rooms.map((id) => [id, 0]));
      for (const c of puzzle.characters) {
        const pos = posOfCharacter(pm, c.id);
        if (!pos) continue;
        const z = zoneAt(puzzle, pos);
        if (counts.has(z)) counts.set(z, counts.get(z) + 1);
      }
      let wrong = 0;
      let placed = 0;
      for (const n of counts.values()) if (n % 2 !== wantedRest) wrong++;
      for (const c of puzzle.characters) if (posOfCharacter(pm, c.id)) placed++;
      // each person still to place can put right the parity of one room at most
      if (wrong > puzzle.characters.length - placed) return false;
      if (!isComplete) return undefined;
      return wrong === 0;
    };
  },

  zoneOrder: ({ puzzle, ownerId, params }) => {
    const index = (pos) => {
      const z = zoneAt(puzzle, pos);
      return z === null ? -1 : puzzle.grid.zones.findIndex((zone) => zone.id === z);
    };
    const order = (mine, theirs) => {
      if (mine < 0 || theirs < 0) return false;
      switch (params.relation) {
        case "before":
          return mine < theirs;
        case "justAfter":
          return mine === theirs + 1;
        case "justBefore":
          return mine === theirs - 1;
        default:
          return mine > theirs;
      }
    };
    return (pm) => {
      const a = posOfCharacter(pm, ownerId);
      const ids = idsOf(params.targetId);
      if (!a || ids.length === 0) return undefined;
      const mine = index(a);
      return anyOf(
        ids.map((id) => {
          const b = posOfCharacter(pm, id);
          return b ? order(mine, index(b)) : undefined;
        })
      );
    };
  },

  countInDirection: ({ puzzle, ownerId, params }) => {
    const wanted = Number.isFinite(params.count) ? params.count : 1;
    const beyond = (a, b) =>
      params.direction === "north"
        ? b.row < a.row
        : params.direction === "south"
          ? b.row > a.row
          : params.direction === "west"
            ? b.col < a.col
            : b.col > a.col;
    return (pm, isComplete) => {
      const a = posOfCharacter(pm, ownerId);
      if (!a) return undefined;
      let yes = 0;
      let maybe = 0;
      for (const c of puzzle.characters) {
        if (c.id === ownerId) continue;
        const has = params.property ? personHasProperty(puzzle, pm, c, params, isComplete) : true;
        if (has === false) continue;
        const pos = posOfCharacter(pm, c.id);
        if (!pos) {
          maybe++;
          continue;
        }
        if (!beyond(a, pos)) continue;
        if (has === true) yes++;
        else maybe++;
      }
      return countVerdict(yes, yes + maybe, wanted, params.countCompare);
    };
  },
};
