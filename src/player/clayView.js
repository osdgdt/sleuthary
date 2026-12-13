// The look of a case on a clay court (model/clay.js): footprints drawn cell by cell from each numbered entrance, the wet
// ground, the puddles. When somebody is placed at the end of a trail the trail takes their colour (and shows the way they
// went on the wet ground). The buttons under the board pick one trail at a time and say what can be read off it.
import { t } from "../i18n/i18n.js";
import { el } from "../util/dom.js";
import { characterColor } from "../model/puzzle.js";
import { hasClay, clayOf, stepOf, trailAt, pathOf, walkers, crossings, turns } from "../model/clay.js";

export const TRAIL_COLORS = ["#ffffff", "#14246e", "#ffe14d", "#111111", "#0a6b33", "#8ff3ff", "#7d0f7f", "#c9ff6a"];
const LIGHT = new Set(["#ffffff", "#ffe14d", "#8ff3ff", "#c9ff6a"]);
// a colour (also a person's) is dark when white is read better on it than black
const isDark = (color) => {
  if (LIGHT.has(color)) return false;
  if (!color.startsWith("#")) return true;
  const n = parseInt(color.slice(1), 16);
  return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255) < 165;
};
const SVG = "http://www.w3.org/2000/svg";

const shown = new WeakMap(); // container -> the trail picked (index), or null

function node(name, attributes, parent) {
  const out = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) out.setAttribute(key, String(value));
  parent?.append(out);
  return out;
}

const same = (a, b) => a[0] === b[0] && a[1] === b[1];
// The middle of the side of a cell (0..100) reached going `step` from its centre.
const edge = ([dr, dc]) => [50 + dc * 50, 50 + dr * 50];

// One half of a step: a thin line with two footprints, left and right of it. `from` -> `to` in cell units.
function stride(svg, from, to, color, ghost) {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (!length) return;
  const ux = (x1 - x0) / length;
  const uy = (y1 - y0) / length;
  const angle = (Math.atan2(uy, ux) * 180) / Math.PI;
  const halo = isDark(color) ? "#fff" : "#3a1a0c";
  node("line", { x1: x0, y1: y0, x2: x1, y2: y1, stroke: color, "stroke-width": 6, opacity: ghost ? 0.45 : 0.85 }, svg);
  [0.25, 0.75].forEach((at, i) => {
    const side = i ? 9 : -9;
    const x = x0 + (x1 - x0) * at - uy * side;
    const y = y0 + (y1 - y0) * at + ux * side;
    const print = {
      cx: x,
      cy: y,
      rx: 12,
      ry: 7.5,
      fill: color,
      stroke: halo,
      "stroke-width": 2.5,
      transform: `rotate(${angle} ${x} ${y})`,
    };
    node("ellipse", ghost ? { ...print, opacity: 0.75, "stroke-dasharray": "4 3" } : print, svg);
  });
}

// The footprints of one trail inside one cell. `path`: the whole way it is drawn; `seen`: how much of it can be seen.
function drawStep(group, trail, path, index, color, ghost, continues) {
  const cell = path[index];
  const previous = index ? path[index - 1] : null;
  const back = previous ? [previous[0] - cell[0], previous[1] - cell[1]] : stepOf(trail, 0).map((v) => -v);
  stride(group, edge(back), [50, 50], color, ghost);
  const next = path[index + 1];
  if (next) stride(group, [50, 50], edge([next[0] - cell[0], next[1] - cell[1]]), color, ghost);
  else if (continues) stride(group, [50, 50], edge(stepOf(trail, index)), color, ghost);
  else node("circle", { cx: 50, cy: 50, r: 17, fill: "none", stroke: color, "stroke-width": 7 }, group);
}

// The number of the trail (or the initial of who walked it) on the side it comes in from.
function entrance(group, trail, label, color) {
  const [dr, dc] = stepOf(trail, 0);
  const x = 50 - dc * 32;
  const y = 50 - dr * 32;
  node("circle", { cx: x, cy: y, r: 17, fill: color, stroke: isDark(color) ? "#fff" : "#3a1a0c", "stroke-width": 3 }, group);
  const text = node(
    "text",
    { x, y: y + 8, "text-anchor": "middle", "font-size": 24, "font-weight": 700, fill: isDark(color) ? "#fff" : "#111" },
    group
  );
  text.textContent = label;
}

// `placed`: Map characterId -> { row, col } of the people on the board.
export function paintClay(container, puzzle, placed, { bar = true } = {}) {
  if (!hasClay(puzzle.grid)) return;
  container.classList.add("clay-case");
  const clay = clayOf(puzzle.grid);
  const owners = new Map(); // trail index -> { character, cell }
  for (const character of puzzle.characters) {
    const cell = !character.isVictim && placed.get(character.id);
    const trail = cell && trailAt(puzzle.grid, cell);
    if (trail) owners.set(trail.index, { character, cell });
  }
  const picked = shown.get(container) ?? null;

  for (const cellNode of container.querySelectorAll(".board-cell[data-row]")) {
    const row = Number(cellNode.dataset.row);
    const col = Number(cellNode.dataset.col);
    let layer = cellNode.querySelector(":scope > .clay-layer");
    if (!layer) {
      layer = document.createElement("span");
      layer.className = "clay-layer";
      layer.setAttribute("aria-hidden", "true");
      cellNode.prepend(layer);
    }
    const key = `${row},${col}`;
    layer.classList.toggle("wet", clay.wet.has(key));
    layer.classList.toggle("puddle", clay.puddles.has(key));
    layer.replaceChildren();
    const svg = node("svg", { viewBox: "0 0 100 100" }, layer);
    for (const trail of clay.trails) {
      const owner = owners.get(trail.index);
      const color = owner ? characterColor(owner.character) : TRAIL_COLORS[trail.index % TRAIL_COLORS.length];
      const way = owner ? pathOf(puzzle.grid, owner.cell) : trail.path;
      const at = way.findIndex((p) => same(p, [row, col]));
      if (at < 0) continue;
      const group = node("g", { class: "trail" + (picked === null ? "" : picked === trail.index ? " picked" : " faded") }, svg);
      group.dataset.trail = String(trail.index);
      const continues = !owner && trail.wet && at === way.length - 1;
      drawStep(group, trail, way, at, color, at >= trail.path.length, continues);
      if (at === 0) entrance(group, trail, owner ? owner.character.name.charAt(0) : String(trail.index + 1), color);
    }
  }
  if (bar) trailBar(container, puzzle, placed);
}

const SIDE_NAMES = {
  north: () => t("nord"),
  south: () => t("sud"),
  east: () => t("est"),
  west: () => t("ovest"),
};

// What one can read off a trail just by looking at it.
function describeTrail(puzzle, index) {
  const clay = clayOf(puzzle.grid);
  const trail = clay.trails[index];
  const values = { n: index + 1, side: SIDE_NAMES[trail.from](), length: trail.path.length, turns: turns(trail.path) };
  const first = trail.wet
    ? t("Scia {n}: dal bordo {side}, {length} caselle a vista, svolte {turns}, poi prosegue dritta sul bagnato.", values)
    : t("Scia {n}: dal bordo {side}, lunga {length} caselle, svolte {turns}, finisce sul cerchio.", values);
  const met = clay.trails
    .filter((other) => other.index !== index && crossings(trail.path, other.path))
    .map((other) => t("la {n} (volte: {times})", { n: other.index + 1, times: crossings(trail.path, other.path) }));
  const meets = met.length ? t("A vista incrocia {list}.", { list: met.join(", ") }) : t("A vista non ne incrocia nessuna.");
  return `${first} ${meets}`;
}

function trailBar(container, puzzle, placed) {
  const picked = shown.get(container) ?? null;
  let bar = container.querySelector(":scope > .trail-bar");
  if (!bar) {
    bar = el("div", { class: "trail-bar", role: "group", "aria-label": t("Scie") });
    container.append(bar); // after the rows, like the legend of the rooms
  }
  const clay = clayOf(puzzle.grid);
  const pick = (index) => {
    shown.set(container, shown.get(container) === index ? null : index);
    paintClay(container, puzzle, placed);
    container.querySelector(`:scope > .trail-bar button[data-trail="${index}"]`)?.focus();
  };
  const buttons = clay.trails.map((trail) => {
    const button = el(
      "button",
      {
        type: "button",
        class: "btn",
        "data-trail": String(trail.index),
        "aria-pressed": String(picked === trail.index),
        onClick: () => pick(trail.index),
      },
      String(trail.index + 1)
    );
    button.style.setProperty("--trail", TRAIL_COLORS[trail.index % TRAIL_COLORS.length]);
    return button;
  });
  const note = el(
    "p",
    { class: "trail-note", "aria-live": "polite" },
    picked === null ? t("Tocca un numero per seguire una scia.") : describeTrail(puzzle, picked)
  );
  bar.replaceChildren(el("div", { class: "trail-buttons" }, buttons), note);
}

// The case is solved: the trail that went over the victim turns red and beats.
export function clayFinale(container, puzzle, solution) {
  if (!hasClay(puzzle.grid)) return;
  container.classList.add("clay-finale");
  const placed = new Map(solution.map((p) => [p.characterId, { row: p.row, col: p.col }]));
  const [id] = walkers(puzzle, placed);
  const trail = id && trailAt(puzzle.grid, placed.get(id));
  if (!trail) return;
  shown.set(container, trail.index);
  paintClay(container, puzzle, placed);
}
