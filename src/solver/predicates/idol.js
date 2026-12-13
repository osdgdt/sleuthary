// The hidden idol (model/idol.js) turns the clues into one rule: there is a cell for the idol such that the clues of whoever
// sees it are all false and the clues of everybody else are all true. Clues that are nobody's are always true.
import { idolSpots, seesIdol } from "../../model/idol.js";
import { posOfCharacter } from "./helpers.js";

// What the clues already demand: who must be mad (some clue of theirs is false) and who must be sane. null: impossible.
function demands(clueChecks, pm, isComplete) {
  const mad = new Set();
  const sane = new Set();
  for (const { clue, predicate } of clueChecks) {
    const verdict = predicate(pm, isComplete);
    if (verdict === undefined) continue;
    const owner = clue.characterId;
    if (!owner) {
      if (verdict === false) return null;
      continue;
    }
    (verdict ? sane : mad).add(owner);
    if (mad.has(owner) && sane.has(owner)) return null;
  }
  return { mad, sane };
}

function fits(spot, puzzle, pm, { mad, sane }) {
  let rowTaken = false;
  let colTaken = false;
  for (const c of puzzle.characters) {
    const pos = posOfCharacter(pm, c.id);
    if (!pos) continue;
    if (pos.row === spot.row && pos.col === spot.col) return false;
    rowTaken ||= pos.row === spot.row;
    colTaken ||= pos.col === spot.col;
    const sees = seesIdol(pos, spot);
    if ((sees && sane.has(c.id)) || (!sees && mad.has(c.id))) return false;
  }
  // a mad person still to be placed needs a free row or column of the idol
  let waiting = 0;
  for (const id of mad) if (!posOfCharacter(pm, id)) waiting++;
  return waiting <= (rowTaken ? 0 : 1) + (colTaken ? 0 : 1);
}

// The cells the idol can be on in this placement.
export function idolCellsFor(puzzle, clueChecks, pm, isComplete = true) {
  const found = demands(clueChecks, pm, isComplete);
  if (!found) return [];
  return idolSpots(puzzle.grid).filter((spot) => fits(spot, puzzle, pm, found));
}

export function madnessPredicate(puzzle, clueChecks) {
  const spots = idolSpots(puzzle.grid);
  return (pm, isComplete) => {
    const found = demands(clueChecks, pm, isComplete);
    if (!found || !spots.some((spot) => fits(spot, puzzle, pm, found))) return false;
    return isComplete ? true : undefined;
  };
}
