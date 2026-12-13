// Cases in layers: the map is made of concentric rings, like an onion. The outer edge is layer 1, the next ring in is layer 2,
// and so on down to the heart. `grid.rings = true`; without the field nothing changes. Rings are independent of the rooms.
export const hasRings = (grid) => grid?.rings === true;

// The layer of a cell, counted from 1 (the edge of the map).
export const ringOf = (grid, row, col) => Math.min(row, col, grid.size.rows - 1 - row, grid.size.cols - 1 - col) + 1;

// How many layers the map has: the last one is the heart.
export const ringTotal = (grid) => Math.ceil(Math.min(grid.size.rows, grid.size.cols) / 2);

export function setRings(grid, on) {
  if (on) grid.rings = true;
  else delete grid.rings;
}
