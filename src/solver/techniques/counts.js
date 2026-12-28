// The groups of cells a case says how many people are in, for the human solver (engine.js, others.js).
import { idsOf } from "../../model/targetSets.js";
import { narrowClue, currentClue } from "../../model/clueUpgrade.js";
import { looseNumbers } from "../../model/clueTypes.js";
import { localRow } from "../../model/sectors.js";
import { isNextTo, personHasProperty, resolveTargetPositions, zoneAt } from "../predicates/helpers.js";

// Clues that say «exactly N people are in this group of cells» (a room; next to a target): the group is fixed by the map.
export function countsOf(ctx, trueClues) {
  if (ctx.counts) return ctx.counts;
  const { puzzle, cells } = ctx;
  const counts = [];
  const near = (targetId) => {
    const targets = resolveTargetPositions(new Map(), puzzle, targetId);
    return targets && targets.length > 0 ? cells.filter((cell) => targets.some((t) => isNextTo(puzzle, cell, t))) : null;
  };
  for (const original of trueClues(puzzle)) {
    if (looseNumbers(currentClue(original)).length > 0) continue; // only «esattamente N»
    const clue = narrowClue(currentClue(original));
    if (clue.negate || clue.characterId) continue;
    const params = clue.params ?? {};
    let k = null;
    let region = null;
    if (clue.type === "peopleIn" && Number.isInteger(params.count)) {
      const index = params.index - 1;
      const inside = (cell) =>
        params.axis === "row"
          ? localRow(puzzle.grid, cell.row) === index
          : params.axis === "col"
            ? cell.col === index
            : idsOf(params.zoneId).includes(zoneAt(puzzle, cell)); // one room, or several counted together
      [k, region] = [params.count, cells.filter(inside)];
    } else if (clue.type === "peopleNear" && Number.isInteger(params.count) && (params.together !== "same" || params.count === 1)) {
      [k, region] = [params.count, near(params.targetId)];
    }
    // «exactly two people were on a bed»: the beds, when it is the cell that tells and not who stands there
    if (clue.type === "exactlyNWithProperty" && Number.isInteger(params.count))
      [k, region] = [params.count, cellsWithProperty(ctx, params)];
    if (k !== null && k >= 1 && region && region.length > 0) counts.push({ clue, k, region });
  }
  return (ctx.counts = counts);
}

// The cells that give a property to whoever stands there, or null when it depends on who they are, or on the others.
function cellsWithProperty(ctx, params) {
  const { puzzle, cells } = ctx;
  if (puzzle.roleOf && JSON.stringify(params.customClue ?? {}).includes("role")) return null;
  const region = [];
  for (const cell of cells) {
    const said = new Set(puzzle.characters.map((c) => personHasProperty(puzzle, new Map([[c.id, cell]]), c, params, false)));
    if (said.size !== 1 || said.has(undefined)) return null;
    if (said.has(true)) region.push(cell);
  }
  return region;
}
