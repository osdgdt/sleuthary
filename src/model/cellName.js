// A cell as the printed map labels it: R3 C5 (with the name of the floor in a building).
import { hasFloors, localRow, sectorIndexAlong } from "./sectors.js";

export function cellName(puzzle, { row, col }) {
  const grid = puzzle.grid;
  const base = `R${localRow(grid, row) + 1} C${col + 1}`;
  return hasFloors(grid) ? `${grid.sectors[sectorIndexAlong(grid, row)]?.name ?? ""} ${base}`.trim() : base;
}
