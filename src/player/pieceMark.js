// Which chess piece everybody is, beside their name, in a case that ends in checkmate (model/mate.js): the clues speak of who has
// whom in their sights, and nobody can follow them without knowing how each one moves. The victim is the king.
import { el } from "../util/dom.js";
import { hasMate, pieceOf } from "../model/mate.js";
import { PIECE_LABELS } from "../model/roles.js";

// (the variation selector keeps a phone from drawing the pawn as an emoji)
const GLYPHS = { pawn: "♟", knight: "♞", bishop: "♝", rook: "♜", queen: "♛", king: "♚" };

const pieceIn = (character, puzzle) => (!hasMate(puzzle.grid) ? null : character.isVictim ? "king" : pieceOf(character));

// «Cavallo», «Torre»…, or null in any other case
export function pieceWord(character, puzzle) {
  const piece = pieceIn(character, puzzle);
  return piece ? PIECE_LABELS[piece].replace(/ \(.*\)$/, "") : null;
}

const glyph = (piece) => el("span", { class: "piece-glyph", "aria-hidden": "true" }, `${GLYPHS[piece]}\uFE0E`);

// The symbol and the word, for a card.
export function pieceMarks(character, puzzle) {
  const word = pieceWord(character, puzzle);
  return word ? [el("span", { class: "piece-mark" }, [glyph(pieceIn(character, puzzle)), word])] : [];
}

// The symbol alone, for a button whose label says the word.
export function pieceBadge(character, puzzle) {
  const word = pieceWord(character, puzzle);
  return word
    ? el("span", { class: "piece-badge", title: word, "aria-hidden": "true" }, `${GLYPHS[pieceIn(character, puzzle)]}\uFE0E`)
    : null;
}
