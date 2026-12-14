// Making a case told backwards (model/timeline.js) out of a case on one map.
import { addCharacter } from "./puzzle.js";
import { resizeGrid, addZone, paintCellZone, placeObject } from "./grid.js";
import { setSectors } from "./sectors.js";
import { MAX_MOMENTS, momentName } from "./timeline.js";

// Turns a case on ONE map (rooms, objects, people) into its timeline of `moments` minutes. The people keep their ids as the
// records of the crime; the earlier ones are added after them. Returns the puzzle.
export function buildTimeline(puzzle, moments = MAX_MOMENTS) {
  const grid = puzzle.grid;
  const { rows, cols } = grid.size;
  const wide = resizeGrid(grid, rows, cols * moments);
  puzzle.grid = wide;
  const zones = [...wide.zones];
  const objects = [...wide.objects];
  for (let m = 1; m < moments; m++) {
    const offset = cols * m;
    const zoneIds = new Map();
    for (const zone of zones) {
      const copy = addZone(wide, zone.name, zone.color);
      Object.assign(copy, { ...zone, id: copy.id });
      zoneIds.set(zone.id, copy.id);
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = wide.cells[r][c];
        if (cell.blocked) wide.cells[r][c + offset].blocked = true;
        else if (cell.zoneId) paintCellZone(wide, r, c + offset, zoneIds.get(cell.zoneId));
      }
    }
    for (const o of objects) {
      placeObject(wide, o.typeId, o.row, o.col + offset, o.side);
    }
  }
  setSectors(
    wide,
    Array.from({ length: moments }, () => cols),
    Array.from({ length: moments }, (_, m) => momentName(m)),
    "col"
  );
  wide.timeline = true;
  const people = [...puzzle.characters];
  for (const person of people) Object.assign(person, { moment: 0, personId: person.id, baseName: person.name });
  for (let m = 1; m < moments; m++) {
    for (const person of people) {
      const record = addCharacter(puzzle, `${person.name} (−${m}′)`, person.iconId, false);
      Object.assign(record, { ...person, id: record.id, name: record.name, isVictim: false, moment: m });
    }
  }
  return puzzle;
}
