// The words of a clue that carry it, in bold: the things on the map (a bed, the chairs), the rooms by name, and the words of
// place and company (next to, row, column, room, corner, alone). The eye finds at a glance what the clue is about, as in a
// printed puzzle book. Only the look changes: the text is the same (a screen reader reads it as before).
import { el } from "../util/dom.js";
import { OBJECT_TYPES } from "../model/icons.js";
import { getLanguage } from "../i18n/i18n.js";
import { WORD_KEYS } from "./clueWords.js";

export const WORDS = {
  it: [
    "accanto",
    "vicino",
    "vicina",
    "riga",
    "righe",
    "colonna",
    "colonne",
    "stanza",
    "stanze",
    "angolo",
    "angoli",
    "da solo",
    "da sola",
    "insieme",
    "nessuno",
    "nessuna",
    "bordo",
    "centro",
  ],
  en: [
    "next to",
    "beside",
    "row",
    "rows",
    "column",
    "columns",
    "room",
    "rooms",
    "corner",
    "corners",
    "alone",
    "together",
    "nobody",
    "edge",
    "centre",
    "center",
  ],
};

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// "Scaffale" -> /scaffal\p{L}*/ : the singular and the plural (scaffale, scaffali; bed, beds)
const stem = (label) => {
  const word = label.toLowerCase().trim();
  const root = word.length > 4 ? word.replace(/[aeiouy]$/u, "") : word;
  return `${escape(root)}\\p{L}*`;
};

const cache = new WeakMap();
function patternFor(puzzle) {
  if (cache.has(puzzle)) return cache.get(puzzle);
  // part of the pattern -> what a word matched by it is: "zone:<id>", "obj:<type>" or an idea of clueWords.js
  const parts = new Map();
  for (const zone of puzzle.grid?.zones ?? [])
    if (zone.name?.trim()) parts.set(escape(zone.name.trim()).replace(/\s+/g, "\\s+"), `zone:${zone.id}`);
  for (const typeId of new Set(puzzle.grid?.objects?.map((o) => o.typeId) ?? [])) {
    const label = OBJECT_TYPES[typeId]?.label;
    if (label) for (const piece of label.split(/\s+/).filter((w) => w.length > 2)) parts.set(stem(piece), `obj:${typeId}`);
  }
  for (const word of WORDS[getLanguage()] ?? WORDS.it) parts.set(escape(word), WORD_KEYS[word]);
  // the longest first, so that "Camera da letto" wins over "letto"; whole words only
  const sources = [...parts.keys()].sort((a, b) => b.length - a.length);
  const pattern = sources.length
    ? {
        all: new RegExp(`(?<![\\p{L}\\p{N}])(${sources.join("|")})(?![\\p{L}\\p{N}])`, "giu"),
        keyOf: (word) => parts.get(sources.find((s) => new RegExp(`^(?:${s})$`, "iu").test(word))),
      }
    : null;
  cache.set(puzzle, pattern);
  return pattern;
}

// -> the words of the text that carry the clue: [{ word, key, index }]
export function keyWords(text, puzzle) {
  const pattern = patternFor(puzzle);
  if (!pattern || typeof text !== "string") return [];
  return [...text.matchAll(pattern.all)].map((m) => ({ word: m[0], key: pattern.keyOf(m[0]), index: m.index }));
}

// -> the text as nodes: plain strings and <b> for the words that carry it
export function emphasize(text, puzzle) {
  const nodes = [];
  let last = 0;
  for (const { word, key, index } of keyWords(text, puzzle)) {
    if (index > last) nodes.push(text.slice(last, index));
    nodes.push(el("b", { class: "clue-key", "data-word": key }, word));
    last = index + word.length;
  }
  if (last < (text?.length ?? 0)) nodes.push(text.slice(last));
  return nodes;
}
