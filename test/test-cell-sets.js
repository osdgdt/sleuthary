// Gli insiemi di caselle che chi gioca tiene evidenziati: crearli, riempirli, annullare, salvare e ricaricare.
import { createPuzzle } from "../src/model/puzzle.js";
import { resizeGrid } from "../src/model/grid.js";
import { createBoardState, handleCellTap, handleCellDrag, undo, serializeBoardState, deserializeBoardState } from "../src/player/board.js";
import { createCellSet, renameCellSet, clearCellSet, deleteCellSet, clearAllCellSets, setsAt, SET_COLORS } from "../src/player/cellSets.js";
import { describeCellContent } from "../src/player/announcements.js";
import { assert, assertEqual } from "./assert.js";

const scene = () => {
  const puzzle = createPuzzle("Insiemi");
  puzzle.grid = resizeGrid(puzzle.grid, 4, 4);
  const state = createBoardState();
  state.selectedTool = { kind: "set" };
  return { puzzle, state };
};

export const tests = [
  {
    name: "insiemi: un tocco aggiunge la casella, un secondo la toglie; senza insieme chiede di farne uno",
    fn() {
      const { puzzle, state } = scene();
      assertEqual(handleCellTap(state, puzzle.grid, 0, 0).reason, "no-set");
      assert(createCellSet(state).ok);
      assert(handleCellTap(state, puzzle.grid, 0, 0).ok);
      assertEqual(setsAt(state, 0, 0).length, 1);
      handleCellTap(state, puzzle.grid, 0, 0);
      assertEqual(setsAt(state, 0, 0).length, 0);
    },
  },
  {
    name: "insiemi: un trascinamento aggiunge soltanto, e ogni passo si annulla",
    fn() {
      const { puzzle, state } = scene();
      createCellSet(state);
      handleCellTap(state, puzzle.grid, 1, 1);
      handleCellDrag(state, puzzle.grid, 1, 1); // già dentro: resta dentro
      handleCellDrag(state, puzzle.grid, 1, 2);
      assertEqual(state.cellSets[0].cells.size, 2);
      undo(state);
      assertEqual(state.cellSets[0].cells.size, 1);
      undo(state);
      assertEqual(state.cellSets[0].cells.size, 0);
    },
  },
  {
    name: "insiemi: più insiemi con colori diversi, al massimo uno per colore, e nome, svuota, elimina annullabili",
    fn() {
      const { puzzle, state } = scene();
      for (let i = 0; i < SET_COLORS; i++) assert(createCellSet(state).ok);
      assertEqual(new Set(state.cellSets.map((s) => s.color)).size, SET_COLORS);
      assertEqual(createCellSet(state).reason, "too-many-sets");
      const [first, second] = state.cellSets;
      handleCellTap(state, puzzle.grid, 2, 2); // l'ultimo creato è attivo
      assertEqual(state.cellSets.at(-1).cells.size, 1);
      assert(renameCellSet(state, first.id, "Possibili per Anna").ok);
      assertEqual(first.name, "Possibili per Anna");
      undo(state);
      assert(first.name !== "Possibili per Anna");
      const last = state.cellSets.at(-1);
      assert(clearCellSet(state, last.id).ok);
      assertEqual(last.cells.size, 0);
      undo(state);
      assertEqual(last.cells.size, 1);
      assert(deleteCellSet(state, second.id).ok);
      assertEqual(state.cellSets.length, SET_COLORS - 1);
      undo(state);
      assertEqual(state.cellSets.length, SET_COLORS);
      assertEqual(state.cellSets[1].id, second.id, "torna al suo posto");
      assert(clearAllCellSets(state).ok);
      assertEqual(state.cellSets.length, 0);
      undo(state);
      assertEqual(state.cellSets.length, SET_COLORS);
    },
  },
  {
    name: "insiemi: si salvano col caso; un salvataggio senza insiemi o rovinato dà una lista vuota",
    fn() {
      const { puzzle, state } = scene();
      createCellSet(state);
      renameCellSet(state, state.cellSets[0].id, "Sospetti");
      handleCellTap(state, puzzle.grid, 3, 0);
      const copy = deserializeBoardState(JSON.parse(JSON.stringify(serializeBoardState(state))));
      assertEqual(copy.cellSets.length, 1);
      assertEqual(copy.cellSets[0].name, "Sospetti");
      assert(copy.cellSets[0].cells.has("3,0"));
      assertEqual(copy.activeSetId, copy.cellSets[0].id);
      const old = serializeBoardState(createBoardState());
      delete old.cellSets;
      assertEqual(deserializeBoardState(old).cellSets.length, 0);
      const bad = { ...old, cellSets: [{ id: 5 }, null, { id: "a", color: 99, cells: ["x", "1,1"] }] };
      const read = deserializeBoardState(bad);
      assertEqual(read.cellSets.length, 1);
      assertEqual([...read.cellSets[0].cells].join(), "1,1");
    },
  },
  {
    name: "insiemi: la casella dice a quali insiemi appartiene",
    fn() {
      const { puzzle, state } = scene();
      createCellSet(state);
      renameCellSet(state, state.cellSets[0].id, "Zona nord");
      handleCellTap(state, puzzle.grid, 0, 3);
      assert(describeCellContent(puzzle, state, 0, 3).some((part) => part.includes("Zona nord")));
      assert(!describeCellContent(puzzle, state, 0, 2).some((part) => part.includes("Zona nord")));
    },
  },
];
