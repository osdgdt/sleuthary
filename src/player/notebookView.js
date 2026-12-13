// The torn notebook (model/notebook.js) on the page: the pages have no names until the case is solved, then each gets its
// owner back one after the other.
import { el } from "../util/dom.js";
import { hasNotebook, pagesOf, suspectsOf, names } from "../model/notebook.js";
import { describeClue } from "../model/clueTypes.js";
import { buildPredicate } from "../solver/predicates/index.js";
import { matchPages } from "../solver/predicates/notebook.js";
import { t } from "../i18n/i18n.js";

export function notebookCard(puzzle) {
  return el("div", { class: "clue-card generic notebook" }, [
    el("div", { class: "row" }, [el("strong", {}, t("📓 Le pagine strappate"))]),
    el(
      "ul",
      {},
      pagesOf(puzzle).map((clue) => el("li", { "data-page": clue.id }, describeClue(clue, puzzle)))
    ),
  ]);
}

// `placements`: Map characterId -> { row, col } of the solved board.
export function notebookFinale(cluesEl, puzzle, placements) {
  if (!hasNotebook(puzzle.grid) || !cluesEl) return;
  const pages = pagesOf(puzzle);
  const suspects = suspectsOf(puzzle);
  const allowed = pages.map((clue) =>
    suspects.map((id) => !names(clue, id) && buildPredicate({ ...clue, characterId: id }, puzzle)(placements, true) === true)
  );
  const owners = matchPages(allowed);
  if (!owners) return;
  pages.forEach((clue, i) => {
    const line = cluesEl.querySelector(`[data-page="${clue.id}"]`);
    const owner = puzzle.characters.find((c) => c.id === suspects[owners[i]]);
    if (!line || !owner) return;
    line.style.setProperty("--order", String(i));
    line.prepend(el("strong", { class: "page-owner" }, `${owner.name}: `));
  });
}
