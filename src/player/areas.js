// The groups of cells the player reasons about: the rooms, the cells reserved for each role and those with each seal. They are all
// used in the same way (the panel beside the map, notes, a reservation for a group), so they share one kind of id: a room has its
// own, the others a prefix. Also the kinds of cell that can be lit on the map: those, and every kind of object.
import { SEAL_KINDS, cornerCells, edgeCells, isOccupiable, sealOf } from "../model/grid.js";
import { isEdgeObjectType, objectIcon } from "../model/icons.js";
import { roleColor, roleLabel, roleMarks } from "../model/roles.js";
import { sealIcon, sealLabel } from "../skin/paper/seals.js";

const ROLE = "role:";
const SEAL = "seal:";
const OBJECT = "obj:";
const SEAL_COLORS = { anubis: "#2f3550", ra: "#c98a14" };

// The ids of the areas a cell is in.
export function areasAt(grid, row, col) {
  const cell = grid.cells[row]?.[col];
  if (!cell) return [];
  const seal = sealOf(grid, row, col);
  return [cell.zoneId, typeof cell.roleCell === "string" && ROLE + cell.roleCell, seal && SEAL + seal].filter(Boolean);
}

const where = (grid, test) => grid.cells.flatMap((line, row) => line.flatMap((cell, col) => (test(row, col) ? [{ row, col }] : [])));

export const areaCells = (grid, id) => where(grid, (row, col) => areasAt(grid, row, col).includes(id));

// Every area of the map: the rooms in their order, then the roles, then the seals.
export function areaIds(grid) {
  const found = new Set(grid.cells.flatMap((line, row) => line.flatMap((_, col) => areasAt(grid, row, col))));
  const zones = grid.zones.map((zone) => zone.id);
  return [...zones, ...[...found].filter((id) => !zones.includes(id) && (id.startsWith(ROLE) || id.startsWith(SEAL)))];
}

// The areas that are not rooms, ready to be shown: roles in the order of the case, then the seals.
// -> [{ id, group: "role" | "seal", name, color, mark?, icon?, count? }] (`count`: how many people have the role, when it is said)
export function specialAreas(puzzle) {
  const ids = new Set(areaIds(puzzle.grid));
  const marks = roleMarks(puzzle.roles);
  const roles = (puzzle.roles?.defs ?? [])
    .filter((def) => ids.has(ROLE + def.id))
    .map((def) => ({
      id: ROLE + def.id,
      group: "role",
      name: roleLabel(def),
      color: roleColor(puzzle.roles, def.id),
      mark: marks.get(def.id),
      count: puzzle.roles.counts?.[def.id],
    }));
  const seals = SEAL_KINDS.filter((kind) => ids.has(SEAL + kind)).map((kind) => {
    const label = sealLabel(kind);
    return {
      id: SEAL + kind,
      group: "seal",
      name: label[0].toUpperCase() + label.slice(1),
      color: SEAL_COLORS[kind],
      icon: sealIcon(kind),
    };
  });
  return [...roles, ...seals];
}

// The cells an object takes or touches: its own, the two sides of a door, the four around a crossing.
function objectCells(grid, object) {
  if (object.corner) return cornerCells(grid, object);
  return isEdgeObjectType(object.typeId) ? edgeCells(grid, object) : [{ row: object.row, col: object.col }];
}

// The kinds of object on the map. -> [{ id, name, icon }]
export function objectKinds(grid) {
  const types = [...new Set(grid.objects.map((object) => object.typeId))].filter((typeId) => objectIcon(typeId));
  return types
    .map((typeId) => ({ id: OBJECT + typeId, name: objectIcon(typeId).label, icon: objectIcon(typeId).icon }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Every cell of a kind, and those of them somebody can stand on.
export function kindCells(grid, id) {
  const cells = id.startsWith(OBJECT)
    ? grid.objects.filter((object) => OBJECT + object.typeId === id).flatMap((object) => objectCells(grid, object))
    : areaCells(grid, id);
  const once = [...new Map(cells.filter(({ row, col }) => grid.cells[row]?.[col]).map((at) => [`${at.row},${at.col}`, at])).values()];
  return { cells: once, standable: once.filter(({ row, col }) => isOccupiable(grid, row, col)) };
}
