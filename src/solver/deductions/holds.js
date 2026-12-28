// Is a fact of a path (model/deductions.js) true in the solution the case declares? -> true | false | undefined (no solution, or a
// clue that cannot be judged). The quick check of a step copied from a book: one that is false here is a mistake of who copied it.
import { buildPredicate } from "../predicates/index.js";
import { declaredPlacementMap } from "../suggestions.js";
import { withDeclared } from "../../model/declared.js";

export function factHolds(puzzle, fact) {
  const placed = declaredPlacementMap(puzzle);
  if (!placed) return undefined;
  const at = (id) => placed.get(id);
  const same = (a, b) => a.row === b.row && a.col === b.col;
  switch (fact.type) {
    case "at":
      return same(at(fact.characterId), fact.cell);
    case "not":
      return !fact.cells.some((cell) => same(at(fact.characterId), cell));
    case "empty":
      return !fact.cells.some((cell) => [...placed.values()].some((p) => same(p, cell)));
    case "clue":
      try {
        const answer = buildPredicate({ id: "fact", ...fact.clue }, withDeclared(puzzle))(placed, true);
        return typeof answer === "boolean" ? answer : undefined;
      } catch {
        return undefined;
      }
    default:
      return undefined;
  }
}
