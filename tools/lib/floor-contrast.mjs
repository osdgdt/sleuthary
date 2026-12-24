// Rooms that can be told apart. The board paints every room in one plain colour (styles/board.css, skin/paper/rooms.js: the
// floor's texture is only seen in the editor), so what must differ is that colour, between rooms that touch above all. The
// colours are chosen here for a whole map: as near as possible to the hue of the floor the spec gives the room (grass green,
// water blue, planks tan: the theme), with a minimum distance (CIELAB) from the rooms around it, and never the same twice.
const { ZONE_TEXTURES } = await import("../../src/model/textures.js");
const { roomColor } = await import("../../src/skin/paper/rooms.js");

export const MIN_DELTA = 20;
// rooms that do not touch are told apart too (two blues on one map look like one room), a little less strictly
const FAR_SHARE = 0.8;
// what a room may be stored as (the editor's pastels, and more hues): each is shown as roomColor() makes it
const COLORS = [
  "#f4c2c2", "#c2e0f4", "#c9f4c2", "#f4ecc2", "#e0c2f4", "#f4d3c2", "#c2f4e8", "#e8e8e8",
  "#ff5a4a", "#ff9a2e", "#5ad14a", "#2ec8d8", "#4a7bff", "#a04aff", "#ff4ab8",
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function lab([r, g, b]) {
  const f = (v) => ((v /= 255) > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92);
  const [R, G, B] = [f(r), f(g), f(b)];
  const c = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  const x = c((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047);
  const y = c(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const z = c((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const delta = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const shown = (stored) => lab(rgb(roomColor(stored)));

// The colour of a floor's material: the last plain layer of its texture (null for the two overlay floors, which have none).
function materialOf(textureId) {
  const layers = (ZONE_TEXTURES[textureId]?.layers ?? []).join(" ");
  const solids = [...layers.matchAll(/linear-gradient\((#[0-9a-f]{6}), \1\)/gi)];
  return solids.length ? lab(rgb(solids[solids.length - 1][1])) : null;
}
// How far a colour is from the theme of a floor: the angle between the hues, counted only as much as the material has a hue.
function offTheme(textureId, color) {
  const m = materialOf(textureId);
  if (!m) return 0;
  const [, a1, b1] = m;
  const [, a2, b2] = color;
  const chroma = Math.hypot(a1, b1);
  const own = Math.hypot(a2, b2);
  if (chroma < 8) return own / 10; // grey stone, white tiles: the paler the better
  return (1 - (a1 * a2 + b1 * b2) / (chroma * (own || 1))) * Math.min(6, chroma / 5);
}

// zoneId -> ids of the rooms it touches
export function roomNeighbours(grid) {
  const out = new Map(grid.zones.map((z) => [z.id, new Set()]));
  const at = (r, c) => grid.cells[r]?.[c]?.zoneId;
  for (let r = 0; r < grid.size.rows; r++)
    for (let c = 0; c < grid.size.cols; c++)
      for (const b of [at(r, c + 1), at(r + 1, c)]) {
        const a = at(r, c);
        if (!a || !b || a === b) continue;
        out.get(a)?.add(b);
        out.get(b)?.add(a);
      }
  return out;
}

// Gives every room its colour (branch and bound over the few colours: the cheapest choice that keeps the distances; when no
// choice does, the distance asked for comes down a step at a time).
export function contrastFloors(grid) {
  const near = roomNeighbours(grid);
  const tones = COLORS.map(shown);
  const order = [...grid.zones].sort((a, b) => near.get(b.id).size - near.get(a.id).size);
  const cost = order.map((z) => tones.map((tone) => offTheme(z.textureId, tone)));
  for (let min = 36; min >= 6; min -= 2) {
    let best = null;
    let bestCost = Infinity;
    let steps = 0;
    const picked = [];
    const search = (i, sum) => {
      if (sum >= bestCost || steps++ > 200000) return;
      if (i === order.length) {
        best = [...picked];
        bestCost = sum;
        return;
      }
      const byCost = tones.map((_, k) => k).sort((a, b) => cost[i][a] - cost[i][b]);
      for (const k of byCost) {
        const far = min * FAR_SHARE;
        const clash = picked.some((p, j) => delta(tones[k], tones[p]) < (near.get(order[i].id).has(order[j].id) ? min : far));
        if (clash) continue;
        picked.push(k);
        search(i + 1, sum + cost[i][k]);
        picked.pop();
      }
    };
    search(0, 0);
    if (best) {
      order.forEach((zone, i) => (zone.color = COLORS[best[i]]));
      return grid;
    }
  }
  return grid;
}

// The smallest difference between two rooms that touch, as the board shows them (Infinity with one room).
export function floorGap(grid) {
  const tone = new Map(grid.zones.map((z) => [z.id, shown(z.color)]));
  return Math.min(Infinity, ...[...roomNeighbours(grid)].flatMap(([a, set]) => [...set].map((b) => delta(tone.get(a), tone.get(b)))));
}

// The same between any two rooms of the map, touching or not.
export function floorSpread(grid) {
  const tones = grid.zones.map((z) => shown(z.color));
  return Math.min(Infinity, ...tones.flatMap((a, i) => tones.slice(i + 1).map((b) => delta(a, b))));
}
