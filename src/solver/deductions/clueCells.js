// The cells a person can stand on by one of the clues ALONE: what a clue of theirs says before anybody else is placed. The first
// thing most steps of a book say («Anna, next to a tiger, is in R4 C11 or R5 C12»), so the page of the steps picks them at a tap.
//
//   cellsOfClue(puzzle, clue) -> [{ row, col }], or null when the clue is nobody's
//
// Never too few: a cell goes only when the clue is false with that person there, whoever is anywhere else (and whatever role
// they have: the roles the case declares are part of the solution and are not looked at).
import { unaryDomains } from "../solver.js";
import { buildPredicate } from "../predicates/index.js";
import { solveWithRoles } from "../roles.js";
import { isOccupiable } from "../../model/grid.js";
import { hasRoles } from "../../model/roles.js";
import { hasHiddenNames } from "../../model/placeNames.js";
import { hasFloatingShips } from "../../model/terrain.js";

export function cellsOfClue(puzzle, clue) {
  const owner = puzzle.characters.find((c) => c.id === clue?.characterId);
  if (!owner) return null;
  const all = [];
  for (let row = 0; row < puzzle.grid.size.rows; row++)
    for (let col = 0; col < puzzle.grid.size.cols; col++) if (isOccupiable(puzzle.grid, row, col)) all.push({ row, col });
  // places without a name and ships nobody has put down yet: what the clue means depends on more than the person
  if (hasHiddenNames(puzzle) || hasFloatingShips(puzzle)) return all;
  const alone = { ...puzzle, clues: [clue] };
  const judge = (seen) => {
    const predicate = buildPredicate(clue, seen);
    return unaryDomains(seen, [owner, owner], [{ predicate }], all).get(owner.id); // (two: the others are still to be placed)
  };
  if (!hasRoles(puzzle)) return judge(alone);
  // with roles: the cells where SOME role makes it possible, as the search itself would try them
  const kept = new Set();
  solveWithRoles(alone, {}, (seen, options = {}) => {
    const search = options.roleSearch;
    for (const role of search ? search.choicesFor(owner.id) : [null]) {
      if (search) search.live.set(owner.id, role);
      for (const { row, col } of judge(seen)) kept.add(`${row}:${col}`);
      if (search) search.live.delete(owner.id);
    }
    return [];
  });
  return all.filter(({ row, col }) => kept.has(`${row}:${col}`));
}
