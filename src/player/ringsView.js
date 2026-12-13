// The look of a case in layers (model/rings.js): each ring of cells has a shade of its own and a line where the next one starts.
import { hasRings, ringOf } from "../model/rings.js";

export function paintRings(container, grid) {
  if (!hasRings(grid)) return;
  container.classList.add("ring-case");
  for (const cell of container.querySelectorAll(".board-cell[data-row]")) {
    if (cell.querySelector(":scope > .ring-layer")) continue;
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    const ring = ringOf(grid, row, col);
    const edge = (r, c) => r >= 0 && c >= 0 && r < grid.size.rows && c < grid.size.cols && ringOf(grid, r, c) > ring;
    const layer = document.createElement("span");
    layer.className = "ring-layer";
    layer.classList.toggle("even", ring % 2 === 0);
    layer.classList.toggle("edge-n", edge(row - 1, col));
    layer.classList.toggle("edge-s", edge(row + 1, col));
    layer.classList.toggle("edge-w", edge(row, col - 1));
    layer.classList.toggle("edge-e", edge(row, col + 1));
    layer.style.setProperty("--ring", String(ring));
    layer.setAttribute("aria-hidden", "true");
    cell.prepend(layer);
  }
}

// The case is solved: the layers peel off one after the other, from the outside in.
export function ringsFinale(container) {
  container.classList.add("rings-finale");
}
