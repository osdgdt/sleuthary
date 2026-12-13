// The look of a case that ends in checkmate (model/mate.js): the cells the placed pieces attack carry a red mark; when the
// case is solved the lines of attack light up one piece after the other and the king falls.
import { hasMate, attackedCells } from "../model/mate.js";

// `placed`: Map characterId -> { row, col } of the people on the board.
export function paintMate(container, puzzle, placed) {
  if (!hasMate(puzzle.grid)) return;
  container.classList.add("mate-case");
  const hits = new Map();
  puzzle.characters.forEach((character, order) => {
    for (const cell of attackedCells(puzzle, placed, character)) {
      const k = `${cell.row},${cell.col}`;
      if (!hits.has(k)) hits.set(k, order);
    }
  });
  for (const cell of container.querySelectorAll(".board-cell[data-row]")) {
    let layer = cell.querySelector(":scope > .attack-layer");
    if (!layer) {
      layer = document.createElement("span");
      layer.className = "attack-layer";
      layer.setAttribute("aria-hidden", "true");
      cell.prepend(layer);
    }
    const order = hits.get(`${cell.dataset.row},${cell.dataset.col}`);
    layer.classList.toggle("attacked", order !== undefined);
    layer.style.setProperty("--order", String(order ?? 0));
  }
}

export function mateFinale(container) {
  container.classList.add("mate-finale");
}
