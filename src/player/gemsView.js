// The look of a gem rush (model/gems.js): a gem whose two rivals are both on the map shows how it ended, with a ring and a trail
// of the colour of whoever grabbed it, or a grey dashed ring when it stays on the ground.
import { gemCells, gemOwner, hasGems, stepsTo } from "../model/gems.js";

// `placed`: [{ id, row, col, color }] of the people on the board.
export function paintGems(container, grid, placed) {
  if (!hasGems(grid)) return;
  container.classList.add("gem-case");
  for (const old of container.querySelectorAll(".gem-mark")) old.remove();
  const mark = (row, col, className, color) => {
    const cell = container.querySelector(`.board-cell[data-row="${row}"][data-col="${col}"]`);
    if (!cell) return;
    const node = document.createElement("span");
    node.className = `gem-mark ${className}`;
    node.setAttribute("aria-hidden", "true");
    if (color) node.style.setProperty("--gem", color);
    cell.append(node);
  };
  for (const gem of gemCells(grid)) {
    container.querySelector(`.board-cell[data-row="${gem.row}"][data-col="${gem.col}"]`)?.classList.add("gem-cell"); // its X stays light
    const { owner, rivals } = gemOwner(gem, placed);
    const winner = placed.find((p) => p.id === owner);
    if (rivals < 2 && !(winner && stepsTo(gem, winner) === 0)) continue; // the other rival is still to come
    mark(gem.row, gem.col, winner ? "gem-taken" : "gem-left", winner?.color);
    if (!winner) continue;
    const dr = Math.sign(winner.row - gem.row);
    const dc = Math.sign(winner.col - gem.col);
    for (let row = gem.row + dr, col = gem.col + dc; row !== winner.row || col !== winner.col; row += dr, col += dc)
      mark(row, col, dr ? "gem-trail-v" : "gem-trail-h", winner.color);
  }
}
