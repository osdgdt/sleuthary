// The words of a clue that carry it, in bold: the things on the map (a bed, the chairs), the rooms by name, and the words of
// place and company (next to, row, column, room, corner, alone). The eye finds at a glance what the clue is about, as in a
// printed puzzle book. Only the look changes: the text is the same (a screen reader reads it as before).
import { el } from "../util/dom.js";
import { OBJECT_TYPES } from "../model/icons.js";
import { getLanguage } from "../i18n/i18n.js";

const WORDS = {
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
  const parts = new Set();
  for (const name of puzzle.grid?.zones?.map((z) => z.name) ?? []) if (name?.trim()) parts.add(escape(name.trim()).replace(/\s+/g, "\\s+"));
  for (const typeId of new Set(puzzle.grid?.objects?.map((o) => o.typeId) ?? [])) {
    const label = OBJECT_TYPES[typeId]?.label;
    if (label) for (const piece of label.split(/\s+/).filter((w) => w.length > 2)) parts.add(stem(piece));
  }
  for (const word of WORDS[getLanguage()] ?? WORDS.it) parts.add(escape(word));
  // the longest first, so that "Camera da letto" wins over "letto"; whole words only
  const alternatives = [...parts].sort((a, b) => b.length - a.length);
  const pattern = alternatives.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${alternatives.join("|")})(?![\\p{L}\\p{N}])`, "giu") : null;
  cache.set(puzzle, pattern);
  return pattern;
}

// -> the text as nodes: plain strings and <b> for the words that carry it
export function emphasize(text, puzzle) {
  const pattern = patternFor(puzzle);
  if (!pattern || typeof text !== "string") return [text];
  const nodes = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    nodes.push(el("b", { class: "clue-key" }, match[0]));
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}
