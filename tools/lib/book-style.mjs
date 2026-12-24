// The "puzzle book" style of clues: how often each kind of clue comes up, and what it may speak of. The numbers are counts of
// clues per case over 160 hand-written cases (numbers only: no text of anybody's book is here), without the roles, which are a
// mechanic of their own. A campaign asks for it with `style: "book"` (campaign-build.mjs): each step of the search draws a KIND
// with these weights, and then the clue of that kind that narrows the case most, so the finished set keeps the proportions.
import { OBJECT_TYPES, OBJECT_TYPE_TARGET_PREFIX } from "../../src/model/icons.js";

export const BOOK_WEIGHTS = {
  adjacent: 2.1,
  adjacentRoom: 0.1, // «accanto a una stanza»: rare in the books
  inRoom: 1.7,
  inOwnRoom: 1.3,
  onObjectType: 1.08,
  directionDistance: 0.79,
  onlyOneWithProperty: 0.48,
  inRowOrCol: 0.46,
  peopleCount: 0.39,
  inCorner: 0.29,
  sharesWith: 0.28,
  someoneAtOffset: 0.2,
  sameRoomTogether: 0.08,
  nextToWall: 0.07,
};
// The clues that say little are the ones the last pass finds superfluous and drops, so while searching the kinds are drawn with
// these corrections, measured on the finished campaigns: what comes out has the proportions above.
const SEARCH_BIAS = {
  adjacent: 1.7,
  onlyOneWithProperty: 1.5,
  peopleCount: 1.9,
  onObjectType: 1.25,
  inRowOrCol: 0.55,
  directionDistance: 0.42,
  sharesWith: 0.2,
  someoneAtOffset: 0.22,
  inCorner: 0.6,
};
export const BOOK_NEGATE = 0.083; // share of clues said as «non»
export const BOOK_CLUES_PER_SUSPECT = { easy: 1.0, medium: 1.2, hard: 1.3, expert: 1.4 };
const NEGATABLE = new Set(["adjacent", "onObjectType", "inRoom", "nextToWall", "inCorner"]);

const p0 = (clue) => clue.params ?? {};
const nestedPlaceTarget = (value, puzzle) => {
  if (!value || typeof value !== "object") return false;
  const places = (id) => puzzle.grid.zones.some((z) => z.id === id) || puzzle.grid.objects.some((o) => o.id === id);
  return Object.entries(value).some(([key, v]) => (/^target/.test(key) ? [].concat(v).some(places) : nestedPlaceTarget(v, puzzle)));
};
const isAbsent = (id, present) => id in OBJECT_TYPES && !present.has(id);
// a kind of object that is not on the map: «era su un autobus» in a museum gives a lie away at a glance, and «non era» says nothing
const namesAbsentKind = (value, present) =>
  typeof value === "string"
    ? value.startsWith(OBJECT_TYPE_TARGET_PREFIX) && isAbsent(value.slice(OBJECT_TYPE_TARGET_PREFIX.length), present)
    : value !== null &&
      typeof value === "object" &&
      Object.entries(value).some(([key, v]) =>
        key === "objectTypeId" ? [].concat(v).some((id) => isAbsent(id, present)) : namesAbsentKind(v, present)
      );
// the group a clue is drawn from: its type, «accanto a» a room apart, and the negated ones apart
const groupOf = (c, zones) => `${c.type === "adjacent" && zones.has(c.params?.targetId) ? "adjacentRoom" : c.type}${c.negate ? "!" : ""}`;

// May the clue be said in this style? (targets as in the books: «accanto a» an object, directions from a person)
export function bookAllows(clue, puzzle) {
  if (!(clue.type in BOOK_WEIGHTS)) return false;
  // a room, or one object («una gemma (R3, C2)»), is never the «target» inside another clue: only kinds of object and people
  if (clue.type !== "adjacent" && nestedPlaceTarget(p0(clue), puzzle)) return false;
  if (namesAbsentKind(p0(clue), new Set(puzzle.grid.objects.map((o) => o.typeId)))) return false;
  if (clue.negate && !NEGATABLE.has(clue.type)) return false;
  const p = clue.params ?? {};
  const isZone = (id) => puzzle.grid.zones.some((z) => z.id === id);
  const isPerson = (id) => puzzle.characters.some((c) => c.id === id);
  const isKind = (id) => typeof id === "string" && id.startsWith(OBJECT_TYPE_TARGET_PREFIX);
  switch (clue.type) {
    case "adjacent":
      return isKind(p.targetId) || (isZone(p.targetId) && !clue.negate);
    case "directionDistance":
      return isPerson(p.targetId) && (p.distance === undefined || p.distance === null || p.distance <= 2);
    case "sharesWith":
      return p.relation !== "notSame" && (isPerson(p.targetId) || isKind(p.targetId));
    case "inRowOrCol":
      return p.parity === undefined || p.parity === "index";
    default:
      // any other target (of a property, of a count) must be a person or a kind of object, never one object or a room
      return p.targetId === undefined || isKind(p.targetId) || isPerson(p.targetId);
  }
}

// -> draw(usable, random): the candidates of one kind, drawn with the weights among the kinds present.
export const searchWeight = (kind) => BOOK_WEIGHTS[kind] * (SEARCH_BIAS[kind] ?? 1);
export function bookDraw(puzzle, sample = 10) {
  const zones = new Set(puzzle.grid.zones.map((z) => z.id));
  let groups = null;
  let source = null;
  return (usable, random) => {
    if (source !== usable) {
      source = usable;
      groups = new Map();
      for (const c of usable) {
        const key = groupOf(c, zones);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(c);
      }
    }
    const keys = [...groups.keys()];
    const weight = (key) => searchWeight(key.replace("!", "")) * (key.endsWith("!") ? BOOK_NEGATE : 1 - BOOK_NEGATE);
    let at = random() * keys.reduce((sum, k) => sum + weight(k), 0);
    const key = keys.find((k) => (at -= weight(k)) <= 0) ?? keys[keys.length - 1];
    const list = groups.get(key) ?? [];
    return Array.from({ length: Math.min(sample, list.length) }, () => list[Math.floor(random() * list.length)]);
  };
}
