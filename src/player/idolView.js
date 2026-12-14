// The end of a case with a hidden idol (model/idol.js): the idol appears, the mad ones shake and their clues are struck out.
import { el } from "../util/dom.js";
import { hasIdol, seesIdol } from "../model/idol.js";
import { buildPredicate } from "../solver/predicates/index.js";
import { idolCellsFor } from "../solver/predicates/idol.js";

// `placements`: Map characterId -> { row, col } of the solved board.
export function idolFinale(boardEl, cluesEl, puzzle, placements) {
  if (!hasIdol(puzzle.grid)) return;
  const checks = puzzle.clues.map((clue) => ({ clue, predicate: buildPredicate(clue, puzzle) }));
  const [idol] = idolCellsFor(puzzle, checks, placements);
  if (!idol) return;
  boardEl.classList.add("idol-finale"); // the idol and the mad ones show in full colour, whoever is selected
  boardEl.querySelector(`.board-cell[data-row="${idol.row}"][data-col="${idol.col}"]`)?.append(el("span", { class: "idol" }, "🐙"));
  for (const [id, pos] of placements) {
    if (!seesIdol(pos, idol)) continue;
    boardEl.querySelector(`.board-cell[data-row="${pos.row}"][data-col="${pos.col}"]`)?.classList.add("mad");
    cluesEl?.querySelector(`[data-character="${id}"]`)?.classList.add("mad");
  }
}
