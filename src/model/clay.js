// Cases played on a clay court, where only footprints are left (`grid.clay`; without the field nothing changes).
//
// Every suspect walked in from the edge of the map and stopped somewhere: their trail is a path of side-by-side cells.
// The watering has wiped out part of the court (`grid.clay.wet`): inside it no footprint can be seen, but whoever walked
// into it went straight on, so a trail that reaches the wet ground ends on one of the cells ahead of it. Where the wet
// lanes of two trails cross there is a puddle, and nobody stands in a puddle: this way the cell a person stands on says
// which trail is theirs. The victim left no trail (the ground was swept after they got there), and whoever's trail goes
// over the victim's cell is the murderer: it takes the place of the rule of the victim's room.
//
//   grid.clay = { wet: [[row, col]], trails: [{ from: "north"|"south"|"east"|"west", path: [[row, col]], wet? }] }
//
// `path` holds the footprints that can be seen, from the entrance on the edge `from` onwards; `wet: true` means the trail
// goes on into the wet ground, straight ahead of its last step.
import { isOccupiable } from "./grid.js";

export const hasClay = (grid) => !!grid?.clay;

export function setClay(grid, clay) {
  if (clay) grid.clay = clay;
  else delete grid.clay;
}

// The step taken on entering from each side of the map.
export const INWARD = { north: [1, 0], south: [-1, 0], west: [0, 1], east: [0, -1] };

const key = (row, col) => `${row},${col}`;

export function stepOf(trail, index) {
  if (index === 0) return INWARD[trail.from];
  const [r0, c0] = trail.path[index - 1];
  const [r1, c1] = trail.path[index];
  return [r1 - r0, c1 - c0];
}

const isWet = (wet, grid, row, col) => wet.has(key(row, col)) && row >= 0 && col >= 0 && row < grid.size.rows && col < grid.size.cols;

// The wet cells straight ahead of the last footprint.
function laneOf(grid, trail, wet) {
  if (!trail.wet || trail.path.length === 0) return [];
  const [dr, dc] = stepOf(trail, trail.path.length - 1);
  let [row, col] = trail.path[trail.path.length - 1];
  const out = [];
  while (isWet(wet, grid, row + dr, col + dc)) {
    row += dr;
    col += dc;
    out.push([row, col]);
  }
  return out;
}

const cache = new WeakMap(); // grid.clay -> what follows from it

// Everything that follows from the footprints: for each trail the cells it may end on, and for each cell the trail that
// ends there.
export function clayOf(grid) {
  let found = cache.get(grid.clay);
  if (found) return found;
  const wet = new Set(grid.clay.wet.map(([r, c]) => key(r, c)));
  const lanes = grid.clay.trails.map((trail) => laneOf(grid, trail, wet));
  const uses = new Map();
  for (const lane of lanes) for (const [r, c] of lane) uses.set(key(r, c), (uses.get(key(r, c)) ?? 0) + 1);
  const puddles = new Set([...uses].filter(([, n]) => n > 1).map(([k]) => k));
  const trails = grid.clay.trails.map((trail, index) => {
    const lane = lanes[index];
    const ends = trail.wet
      ? lane.filter(([r, c]) => !puddles.has(key(r, c)) && isOccupiable(grid, r, c))
      : trail.path.slice(-1).filter(([r, c]) => isOccupiable(grid, r, c));
    // the full path to each possible end: what can be seen, plus the wet lane as far as that cell
    const paths = new Map(
      ends.map(([r, c]) => {
        const upTo = trail.wet ? lane.slice(0, lane.findIndex(([y, x]) => y === r && x === c) + 1) : [];
        return [key(r, c), [...trail.path, ...upTo]];
      })
    );
    return { index, from: trail.from, wet: !!trail.wet, path: trail.path, lane, ends, paths };
  });
  const endAt = new Map();
  for (const trail of trails) for (const k of trail.paths.keys()) endAt.set(k, trail);
  const onSomePath = new Set();
  for (const trail of trails) for (const path of trail.paths.values()) for (const [r, c] of path) onSomePath.add(key(r, c));
  found = { wet, puddles, trails, endAt, onSomePath };
  cache.set(grid.clay, found);
  return found;
}

// The trail that ends on a cell (null: nobody can have stopped there).
export const trailAt = (grid, cell) => clayOf(grid).endAt.get(key(cell.row, cell.col)) ?? null;

// The whole path walked by whoever stands on a cell, as cell keys (null: the cell ends no trail).
export function pathOf(grid, cell) {
  const trail = trailAt(grid, cell);
  return trail ? trail.paths.get(key(cell.row, cell.col)) : null;
}

export const passesOver = (path, cell) => !!path && path.some(([r, c]) => r === cell.row && c === cell.col);

// How many cells two paths share: how many times two trails cross.
export function crossings(a, b) {
  const seen = new Set(a.map(([r, c]) => key(r, c)));
  return b.filter(([r, c]) => seen.has(key(r, c))).length;
}

// How many times a path turns.
export function turns(path) {
  let n = 0;
  for (let i = 2; i < path.length; i++)
    if (path[i][0] - path[i - 1][0] !== path[i - 1][0] - path[i - 2][0] || path[i][1] - path[i - 1][1] !== path[i - 1][1] - path[i - 2][1])
      n++;
  return n;
}

// Can this person stand on this cell, going by the footprints alone?
export function clayAllows(grid, character, row, col) {
  const clay = clayOf(grid);
  const k = key(row, col);
  if (!character.isVictim) return clay.endAt.has(k);
  return clay.onSomePath.has(k) && !clay.trails.some((t) => !t.wet && t.paths.has(k));
}

// The people whose trail goes over the victim's cell (ids). A sound case has exactly one.
export function walkers(puzzle, pm) {
  const victim = puzzle.characters.find((c) => c.isVictim);
  const at = victim && pm.get(victim.id);
  if (!at) return [];
  return puzzle.characters.filter((c) => !c.isVictim && pm.get(c.id) && passesOver(pathOf(puzzle.grid, pm.get(c.id)), at)).map((c) => c.id);
}
