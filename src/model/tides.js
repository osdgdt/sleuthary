// Cases where the sea rises: some areas of the map go under at the first or at the second tide (`zone.sinks = 1 | 2`), while
// nobody moves. What changes is who ends up in the water, and which dry cells are still joined into one islet (orthogonal
// steps between dry cells, whatever the room). Without `sinks` on any area nothing changes.
import { cellAt, isUsable } from "./grid.js";
import { isWaterZone } from "./terrain.js";

export const MAX_TIDE = 2;

const zoneAt = (grid, row, col) => grid.zones.find((z) => z.id === cellAt(grid, row, col)?.zoneId) ?? null;

export const hasTides = (grid) => (grid?.zones ?? []).some((z) => Number.isInteger(z.sinks));

// How many tides this map has (the highest tide that takes something away).
export const tideTotal = (grid) => Math.max(0, ...(grid?.zones ?? []).map((z) => (Number.isInteger(z.sinks) ? z.sinks : 0)));

export function setZoneSinks(grid, zoneId, sinks) {
  const zone = grid.zones.find((z) => z.id === zoneId);
  if (!zone) return false;
  if (sinks >= 1 && sinks <= MAX_TIDE && Number.isInteger(sinks)) zone.sinks = sinks;
  else delete zone.sinks;
  return true;
}

// Is the cell under water at this tide (0 = before any of them)?
export function isUnder(grid, row, col, tide) {
  const zone = zoneAt(grid, row, col);
  return isWaterZone(zone) || (Number.isInteger(zone?.sinks) && zone.sinks <= tide);
}

// The islets of a tide: "row,col" -> number of the islet, for every dry cell of the map.
export function isletsAt(grid, tide) {
  const islets = new Map();
  let next = 0;
  const dry = (row, col) => cellAt(grid, row, col) && isUsable(grid, row, col) && !isUnder(grid, row, col, tide);
  for (let row = 0; row < grid.size.rows; row++)
    for (let col = 0; col < grid.size.cols; col++) {
      if (!dry(row, col) || islets.has(`${row},${col}`)) continue;
      const stack = [[row, col]];
      islets.set(`${row},${col}`, ++next);
      while (stack.length) {
        const [r, c] = stack.pop();
        for (const [a, b] of [
          [r - 1, c],
          [r + 1, c],
          [r, c - 1],
          [r, c + 1],
        ]) {
          if (!dry(a, b) || islets.has(`${a},${b}`)) continue;
          islets.set(`${a},${b}`, next);
          stack.push([a, b]);
        }
      }
    }
  return islets;
}
