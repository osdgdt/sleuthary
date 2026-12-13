// Cases with a hidden idol: somewhere on the map, on a cell nobody stands on, there is an idol. Whoever stands in its row or
// column sees it, goes mad, and everything said by their clues is FALSE. The player does not know where it is: it is deduced
// together with the positions. `grid.idol = true`; without the field nothing changes.
import { isOccupiable } from "./grid.js";

export const hasIdol = (grid) => grid?.idol === true;

export function setIdol(grid, on) {
  if (on) grid.idol = true;
  else delete grid.idol;
}

export const seesIdol = (position, idol) => position.row === idol.row || position.col === idol.col;

// The cells the idol could be on, by the map alone.
export function idolSpots(grid) {
  const out = [];
  for (let row = 0; row < grid.size.rows; row++)
    for (let col = 0; col < grid.size.cols; col++) if (isOccupiable(grid, row, col)) out.push({ row, col });
  return out;
}
