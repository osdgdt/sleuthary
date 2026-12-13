// Cases that end in checkmate: the victim is the king, everybody else is a chess piece against him (`character.piece`), and
// whoever gives check is the murderer. It takes the place of the rule of the victim's room. `grid.mate = true`; without the
// field nothing changes.
//
// The position must be a true mate: exactly one piece attacks the king, and on every cell around him he cannot go: there is a
// piece of furniture there, or somebody attacks it (a piece standing next to him must be defended, or he would take it).
import { isUsable, isOccupiable } from "./grid.js";
import { seenCells } from "./sight.js";
import { isChessPiece } from "./roles.js";

export const hasMate = (grid) => grid?.mate === true;

export function setMate(grid, on) {
  if (on) grid.mate = true;
  else delete grid.mate;
}

export const pieceOf = (character) => (isChessPiece(character?.piece) ? character.piece : null);

// The cells a placed piece attacks: the king is transparent (he cannot hide behind himself). Each { row, col, sure }: `sure`
// whatever else is placed later.
export function attackedCells(puzzle, pm, character) {
  const piece = pieceOf(character);
  const from = pm.get(character.id);
  if (!piece || !from || character.isVictim) return [];
  const others = { ...puzzle, characters: puzzle.characters.filter((c) => !c.isVictim) };
  return seenCells(others, pm, character.id, piece, "north", from);
}

// The cells around the king the pieces have to take away from him.
export function cellsAroundKing(grid, king) {
  const out = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const row = king.row + dr;
      const col = king.col + dc;
      if ((dr || dc) && row >= 0 && col >= 0 && row < grid.size.rows && col < grid.size.cols && isUsable(grid, row, col))
        out.push({ row, col });
    }
  return out;
}

export const isFurniture = (grid, cell) => !isOccupiable(grid, cell.row, cell.col);

// The people who attack the king in this placement (ids). A mate has exactly one.
export function checkers(puzzle, pm) {
  const king = puzzle.characters.find((c) => c.isVictim);
  const at = king && pm.get(king.id);
  if (!at) return [];
  return puzzle.characters
    .filter((c) => attackedCells(puzzle, pm, c).some((x) => x.sure && x.row === at.row && x.col === at.col))
    .map((c) => c.id);
}
