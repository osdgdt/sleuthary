// «Occupata»: una casella dove c'è qualcuno senza dire chi. Segna X su riga e colonna, ammette note, si annulla e si salva.
import { createPuzzle } from "../src/model/puzzle.js";
import { resizeGrid } from "../src/model/grid.js";
import { createBoardState, handleCellTap, undo, serializeBoardState, deserializeBoardState } from "../src/player/board.js";
import { assert, assertEqual } from "./assert.js";

const scene = () => {
  const puzzle = createPuzzle("Occupata");
  puzzle.grid = resizeGrid(puzzle.grid, 4, 4);
  const state = createBoardState();
  state.selectedTool = { kind: "occupied" };
  return { puzzle, state };
};

export const tests = [
  {
    name: "occupata: segna X su riga e colonna, si toglie con un secondo tocco, si annulla, si salva",
    fn() {
      const { puzzle, state } = scene();
      assert(handleCellTap(state, puzzle.grid, 1, 1).ok);
      assert(state.occupied.has("1,1"));
      assert(state.xMarks.has("1,3") && state.xMarks.has("3,1") && !state.xMarks.has("1,1"));
      const back = deserializeBoardState(JSON.parse(JSON.stringify(serializeBoardState(state))));
      assert(back.occupied.has("1,1"));
      handleCellTap(state, puzzle.grid, 1, 1);
      assertEqual(state.occupied.size, 0);
      assertEqual(state.xMarks.size, 0);
      undo(state);
      assert(state.occupied.has("1,1") && state.xMarks.size > 0);
      undo(state);
      assertEqual(state.occupied.size + state.xMarks.size, 0);
      assertEqual(deserializeBoardState({}).occupied.size, 0);
    },
  },
  {
    name: "occupata: le note dei personaggi vanno ancora sulla casella, la X no",
    fn() {
      const { puzzle, state } = scene();
      handleCellTap(state, puzzle.grid, 0, 0);
      state.selectedTool = { kind: "character", id: "a" };
      assert(handleCellTap(state, puzzle.grid, 0, 0).ok);
      assert(state.candidates.get("0,0").has("a"));
      state.selectedTool = { kind: "x" };
      assertEqual(handleCellTap(state, puzzle.grid, 0, 0).reason, "cell-occupied");
    },
  },
];
