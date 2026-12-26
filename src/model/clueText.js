// The author's own words for a clue (`clue.text`): they replace the automatic sentence wherever the clue is shown.
// Kept in a module of its own so the puzzle model and the clue types can both use it without importing each other.
export const MAX_CLUE_TEXT = 300;

// A sentence nobody would read twice willingly: too long, a list of many alternatives, or full of places without a name. Whoever
// makes a case is told (tools/make-collection.mjs), and can write it in their own words (`clue.text`).
export const hardToRead = (text) => text.length > 180 || /\(3\) /.test(text) || (text.match(/\?\?\?/g) ?? []).length > 1;

// The custom words of a clue, trimmed and capped ("" when it has none).
export function customClueText(clue) {
  return typeof clue?.text === "string" ? clue.text.trim().slice(0, MAX_CLUE_TEXT) : "";
}
