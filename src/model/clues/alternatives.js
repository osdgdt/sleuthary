// «Almeno una di queste cose è vera: (1)…; (2)…; (3)…»: a clue made of many alternatives is hard to read, and almost always they
// are ONE thing said once for each room (or row, or object). Here the alternatives that differ in one thing only become one
// sentence. Words only: the clue, and what the solver does with it, stay as they are.
//
//   sameThing(parts, puzzle) -> the sentence (no final dot), or null when the alternatives are really different things
import { axisNoun, describeNestedClue, joinOr, upperFirst } from "./shared.js";
import { zoneDisplayName } from "../placeNames.js";
import { hasSectors, sectorIndexAt } from "../sectors.js";
import { idsOf } from "../targetSets.js";
import { t } from "../../i18n/i18n.js";

const same = (list) => list.every((x) => JSON.stringify(x) === JSON.stringify(list[0]));
const paramsWithout = (part, ...names) => Object.fromEntries(Object.entries(part.params ?? {}).filter(([name]) => !names.includes(name)));

// «nella colonna 1, 5, 9 o 13»; «accanto a un cavallo, un maiale o una mucca»; «in una delle stanze A, B». Only the types where
// a list means «any of these» (for «the only one in…» it would say something else).
const LISTED = { inRoom: "zoneId", adjacent: "targetId", hasRole: "roleId" };
function oneList(parts, puzzle) {
  const { type } = parts[0];
  if (type === "inRowOrCol" && parts.every((p) => (p.params.parity ?? "index") === "index")) {
    if (!same(parts.map((p) => p.params.axis))) return null;
    return t("Si trova nella {axis} {index}", {
      axis: axisNoun(parts[0].params.axis),
      index: joinOr(parts.map((p) => String(p.params.index))),
    });
  }
  const name = LISTED[type];
  if (!name || parts[0].params.count || !same(parts.map((p) => paramsWithout(p, name)))) return null;
  const ids = [...new Set(parts.flatMap((p) => idsOf(p.params[name])))];
  return describeNestedClue({ ...parts[0], params: { ...parts[0].params, [name]: ids } }, puzzle);
}

// «Fregata nord / Fregata sud», «Bosco nord / Bosco sud»…: the word that tells the two apart, and what they have in common.
function twins(pairs) {
  const split = (name, last) => {
    const words = name.split(" ");
    return words.length < 2 ? null : last ? [words.slice(0, -1).join(" "), words.at(-1)] : [words.slice(1).join(" "), words[0]];
  };
  for (const last of [true, false]) {
    const cut = pairs.map((pair) => pair.map((name) => split(name, last)));
    if (cut.some(([a, b]) => !a || !b || a[0] !== b[0])) continue;
    const words = cut.map(([a, b]) => [a[1], b[1]].sort());
    if (same(words)) return { names: cut.map(([a]) => a[0]), one: cut[0][0][1], other: cut[0][1][1] };
  }
  return null;
}
function pairsOfRooms(parts, puzzle) {
  if (parts[0].type !== "splitRooms" || !same(parts.map((p) => p.params.targetId))) return null;
  const who = puzzle.characters.find((c) => c.id === parts[0].params.targetId)?.name ?? "?";
  const nameOf = (ids) => idsOf(ids).map((id) => zoneDisplayName(puzzle.grid.zones.find((z) => z.id === id) ?? { name: "?" }));
  const pairs = parts.map((p) => [nameOf(p.params.zoneId), nameOf(p.params.otherZoneId)]);
  const twin = pairs.every(([a, b]) => a.length === 1 && b.length === 1) ? twins(pairs.map(([[a], [b]]) => [a, b])) : null;
  if (twin)
    return t("Lui/lei e {who} sono in due stanze con lo stesso nome, una «{one}» e l'altra «{other}»: {names}", {
      who,
      one: twin.one,
      other: twin.other,
      names: joinOr(twin.names),
    });
  return t("Lui/lei e {who} sono uno in una stanza e l'altro nell'altra di una di queste coppie: {pairs}", {
    who,
    pairs: pairs.map(([a, b]) => `${joinOr(a)} / ${joinOr(b)}`).join("; "),
  });
}

// «Damien è in uno di questi posti, e inoltre Jacob è accanto allo stesso posto: Erbe, Statue…»: every alternative is the same
// sentence about another room. It is said once about a room that does not exist («X»), then X becomes «uno di questi posti» the
// first time and «lo stesso posto» after that.
const ROOM = "@room";
const IN_X = /\b(?:nella stanza|in (?:the )?)\s*"?X"?(?![\p{L}\d])/u;
const NEAR_X = /\b(accanto a|next to)\s*(?:the )?"?X"?(?![\p{L}\d])/u;
function withoutX(text) {
  let first = true;
  const once = () => (first ? ((first = false), true) : false);
  const all = new RegExp(`${IN_X.source}|${NEAR_X.source}`, "gu");
  const said = text.replace(all, (_, near) => {
    if (near) return once() ? t("accanto a uno di questi posti") : t("accanto allo stesso posto");
    return once() ? t("in uno di questi posti") : t("nello stesso posto");
  });
  return first || /(^|[^\p{L}])"?X"?([^\p{L}]|$)/u.test(said) ? null : said;
}
// Somebody in particular must be there (or beside it) first, in every alternative, and it is that which says which place it is:
// «nobody is in A, or nobody is in B» and «the only one in A, or in B» would turn into something else.
const pins = (part) =>
  !part?.negate &&
  ((part?.type === "inRoom" && !part.params.count) ||
    part?.type === "adjacent" ||
    (part?.type === "someoneOfSet" && (part.params.personIds ?? []).length === 1 && pins(part.params.customClue)));
function sameRoom(parts, puzzle) {
  if (!parts.every((p) => p.params?.joiner === "and" && pins(p.params.a))) return null;
  const zoneIds = new Set(puzzle.grid.zones.map((z) => z.id));
  const isRooms = (value) => (Array.isArray(value) ? value.length > 0 && value.every((id) => zoneIds.has(id)) : zoneIds.has(value));
  const rooms = [];
  const blank = (value, found) => {
    if (isRooms(value)) {
      found.add(JSON.stringify(idsOf(value).toSorted()));
      return ROOM;
    }
    if (Array.isArray(value)) return value.map((x) => blank(x, found));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, x]) => [key, blank(x, found)]));
    return value;
  };
  const templates = parts.map((part) => {
    const found = new Set();
    const template = blank(part, found);
    rooms.push(found.size === 1 ? JSON.parse([...found][0]) : null);
    return template;
  });
  if (rooms.includes(null) || !same(templates)) return null;
  const withRoom = { ...puzzle, grid: { ...puzzle.grid, zones: [...puzzle.grid.zones, { id: ROOM, name: "X", color: "#ffffff" }] } };
  const text = withoutX(describeNestedClue(templates[0], withRoom) ?? "");
  if (!text) return null;
  const names = [...new Set(rooms.map((ids) => placeName(ids, puzzle)))];
  // (places whose name is to be deduced: the map says which ones they are, «???»)
  return t("{text} ({names})", { text, names: names.length === 1 ? t("i posti senza nome") : names.join(", ") });
}
// The rooms of a whole wagon or floor are called by its name.
function placeName(ids, puzzle) {
  const { grid } = puzzle;
  for (const [i, sector] of (hasSectors(grid) ? grid.sectors : []).entries()) {
    const inside = new Set(
      grid.cells.flatMap((line, row) => line.filter((_, col) => sectorIndexAt(grid, row, col) === i).map((c) => c.zoneId))
    );
    inside.delete(null);
    if (inside.size === ids.length && ids.every((id) => inside.has(id))) return sector.name;
  }
  return ids.map((id) => zoneDisplayName(grid.zones.find((z) => z.id === id))).join(" + ");
}

// «Almeno 2 di queste cose sono vere: A; B; C»: written as «A e B, oppure A e C, oppure B e C».
export function someOf(groups, puzzle) {
  const keys = groups.map((group) => [...new Set(group.map((x) => JSON.stringify(x)))].toSorted());
  const things = [...new Set(keys.flat())];
  const size = keys[0].length;
  const ways = things.reduce((n, _, i) => (i < size ? (n * (things.length - i)) / (i + 1) : n), 1);
  if (size < 2 || size >= things.length || !keys.every((k) => k.length === size)) return null;
  if (new Set(keys.map((k) => k.join())).size !== ways || keys.length !== ways) return null;
  return t("Almeno {n} di queste cose sono vere: {list}", {
    n: size,
    list: [...new Set(groups.flat().map((x) => JSON.stringify(x)))].map((x) => describeNestedClue(JSON.parse(x), puzzle) ?? "?").join("; "),
  });
}

export function sameThing(parts, puzzle) {
  if (!puzzle?.grid || parts.length < 2 || parts.some((p) => !p?.type || p.negate) || !same(parts.map((p) => p.type))) return null;
  const text = oneList(parts, puzzle) ?? pairsOfRooms(parts, puzzle) ?? sameRoom(parts, puzzle);
  return text && upperFirst(text);
}
