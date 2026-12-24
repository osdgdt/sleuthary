// The example of the glossary, made to look like the clue it explains: the same direction and distance, row or column, «not» or
// not. For the window of a clue (cluePopover.js); the glossary page keeps its own examples.
import { buildExample, ENTRIES, evaluateCells } from "../glossary/examples.js";
import { currentClue } from "../model/clueUpgrade.js";

const OPEN = [".....", ".....", ".....", ".....", "....."];
const BACK = { north: "south", south: "north", east: "west", west: "east" };
// the first of the five lines, or the middle one, or the last: where the target leaves room for a distance on that side
const lineFor = (side, n) => (n <= 2 ? 2 : side === "north" || side === "west" ? 4 : 0);
// Bruno in the middle, and Anna is looked for around him
const around = (dir, n, extra = {}) => {
  const line = lineFor(dir, n);
  return { b: { at: dir === "north" || dir === "south" ? [line, 2] : [2, line], gender: "male" }, a: { gender: "female" }, ...extra };
};

// type -> (params of the clue, puzzle, entry) => { params, world } to put in the place of the entry's, or null
const LIKE = {
  directionDistance: (p) => {
    const n = p.distance > 4 ? 2 : p.distance || 0;
    if (!BACK[p.direction]) return null;
    return {
      params: { direction: p.direction, ...(n ? { distance: n } : {}), targetId: "@c:b" },
      world: { map: OPEN, labels: true, cast: around(p.direction, n) },
    };
  },
  someoneAtOffset: (p) => {
    const small = (n) => (n ? Math.min(n, 2) : undefined);
    const params = { colDirection: p.colDirection, cols: small(p.cols), rowDirection: p.rowDirection, rows: small(p.rows), property: "" };
    if (p.property === "male") params.property = "male";
    return { params, world: { map: OPEN, labels: true, cast: { a: { gender: "female" }, b: { at: [2, 2], gender: "male" } } } };
  },
  inRowOrCol: (p) =>
    p.parity && p.parity !== "index"
      ? null
      : { params: { axis: p.axis, parity: "index", index: Math.min(p.index, 5) }, world: { map: OPEN, labels: true } },
  // (the entry with a table in each room: near and far, in the room and out of it)
  sharesWith: (p) => {
    const { params, world } = ENTRIES.find((e) => e.id === "sharesWith");
    if (p.axis !== "row" && p.axis !== "col") return null;
    return { params: { ...params, axis: p.axis, where: p.where, relation: "same" }, world };
  },
  adjacent: (p, puzzle, entry) =>
    puzzle.grid.zones.some((z) => z.id === p.targetId) ? { params: { targetId: "@z:B" }, world: { ...entry.world, objects: [] } } : null,
  inOwnRoom: (p, puzzle, entry) => {
    if (p.who !== "count") return null;
    const world = {
      ...entry.world,
      cast: {
        a: { gender: "female" },
        c: { at: [0, 0], gender: "female" },
        b: { at: [3, 3], gender: "male" },
        d: { at: [4, 4], gender: "male" },
      },
    };
    const women = { type: "hasProperty", params: { property: "female" } };
    const byShelf = { type: "hasProperty", params: { property: "adjacentTo", targetId: "@o:0" } };
    return {
      params: { who: "count", count: p.count === 1 ? 1 : 2, property: "several", conditionJoiner: "and", conditions: [women, byShelf] },
      world,
    };
  },
};

// Anna and Carla look like women (the stock faces of the glossary are professions).
const FACES = {
  a: { hair: "long", hairColor: "#6b4128", skin: "#fbd9b8", accessories: [] },
  c: { hair: "parted", hairColor: "#b5672c", skin: "#f0c39a", accessories: ["glasses"], accessoryColor: "#2f6b8a" },
};
function withFaces(built) {
  for (const [key, look] of Object.entries(FACES))
    if (built.characters[key] && !built.characters[key].isVictim) built.characters[key].look = look;
  return built;
}

// An example teaches something when the clue holds somewhere and fails somewhere else.
const teaches = (built) => {
  const cells = evaluateCells(built).map((c) => c.status);
  return cells.includes("ok") && cells.includes("no");
};

// The plain choices of a clue (which side, which relation, how many…), carried over to the example as they are.
const CHOICES = ["relation", "direction", "ring", "scope", "count"];
const choicesOf = (params, names) => Object.fromEntries(names.filter((k) => params[k] !== undefined).map((k) => [k, params[k]]));

export function exampleLike(clue, puzzle, entry) {
  const now = currentClue(clue) || clue;
  if (entry.owner && entry.type === now.type) {
    const params = now.params ?? {};
    const like = LIKE[now.type]?.(params, puzzle, entry);
    // the nearest to the clue first: with all its choices, without the number, then the entry as it is
    const tries = like
      ? [{ ...entry, ...like }]
      : Object.hasOwn(LIKE, now.type)
        ? []
        : [CHOICES, CHOICES.slice(0, -1)].map((names) => ({ ...entry, params: { ...entry.params, ...choicesOf(params, names) } }));
    tries.push(entry);
    for (const tuned of tries.flatMap((near) => (now.negate ? [{ ...near, negate: true }] : [near])).concat(entry)) {
      try {
        const built = buildExample(tuned);
        if (teaches(built)) return { entry: tuned, built: withFaces(built) };
      } catch {
        // an entry that cannot be bent that way: the next one
      }
    }
  }
  return { entry, built: withFaces(buildExample(entry)) };
}
