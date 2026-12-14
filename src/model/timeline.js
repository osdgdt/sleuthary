// Cases told backwards («riavvolgere il tempo»): the same map several times side by side, one per moment, as the wagons of a
// train (model/sectors.js): `grid.timeline = true`, strip 0 is the moment of the crime, strip 1 one minute before, strip 2 two
// minutes before. Every person has one record per moment (`character.moment`, `character.personId`: the id of their record at
// the crime; `character.baseName`: their name without the moment), so each moment has its own one-per-row-and-column. From one
// minute to the next everybody moves exactly one step, diagonals included.
import { t } from "../i18n/i18n.js";
import { hasSectors, sectorAxis, sectorIndexAt } from "./sectors.js";

export const MAX_MOMENTS = 3;
// The grid with three 6×6 moments side by side.
export const MAX_TIMELINE_COLS = 18;

export const hasTimeline = (grid) => grid?.timeline === true && hasSectors(grid) && sectorAxis(grid) === "col";
export const momentTotal = (grid) => (hasTimeline(grid) ? grid.sectors.length : 1);
export const momentOf = (character) => (Number.isInteger(character?.moment) ? character.moment : 0);
export const personOf = (character) => character?.personId ?? character?.id;
export const baseName = (character) => character?.baseName ?? character?.name;
export const momentAt = (grid, row, col) => (hasTimeline(grid) ? sectorIndexAt(grid, row, col) : 0);

export const recordOf = (puzzle, personId, moment) =>
  puzzle.characters.find((c) => personOf(c) === personId && momentOf(c) === moment) ?? null;

// The column inside its own moment (the plain column without a timeline).
export function localCol(grid, col) {
  if (!hasTimeline(grid)) return col;
  const strip = grid.sectors[sectorIndexAt(grid, 0, col)];
  return strip ? col - strip.first : col;
}

// Exactly one step between two places of different moments, diagonals included: nobody can stand still.
export function isOneStep(grid, a, b) {
  const rows = Math.abs(a.row - b.row);
  const cols = Math.abs(localCol(grid, a.col) - localCol(grid, b.col));
  return Math.max(rows, cols) === 1;
}

export const momentName = (moment) => [t("Il delitto"), t("Un minuto prima"), t("Due minuti prima")][moment] ?? String(moment);
export const momentPrefix = (moment) => [t("Al momento del delitto"), t("Un minuto prima"), t("Due minuti prima")][moment] ?? "";

export function timelineProblems(puzzle) {
  const grid = puzzle.grid;
  if (grid?.timeline === undefined) return [];
  const bad = [t("I momenti del caso non sono validi.")];
  if (!hasTimeline(grid) || grid.sectors.length > MAX_MOMENTS) return bad;
  const width = grid.sectors[0].last - grid.sectors[0].first + 1;
  if (grid.sectors.some((s) => s.last - s.first + 1 !== width)) return bad;
  const characters = Array.isArray(puzzle.characters) ? puzzle.characters : [];
  const seen = new Set();
  const people = new Set(characters.filter((c) => momentOf(c) === 0).map((c) => c.id));
  for (const c of characters) {
    const moment = momentOf(c);
    if (moment < 0 || moment >= grid.sectors.length || !people.has(personOf(c))) return bad;
    if (c.baseName !== undefined && typeof c.baseName !== "string") return bad;
    seen.add(`${personOf(c)}|${moment}`);
    if (c.isVictim && moment !== 0) return bad;
  }
  return seen.size === characters.length && seen.size === people.size * grid.sectors.length ? [] : bad;
}
