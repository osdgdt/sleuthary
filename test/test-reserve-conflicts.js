// Una casella riservata a due persone non è di nessuna delle due: prende la X (player/board.js).
import {
  createBoardState,
  serializeBoardState,
  deserializeBoardState,
  handleCellTap,
  handleCellHold,
  handleCellDrag,
  handleLineHold,
  clearAll,
  undo,
} from "../src/player/board.js";
import { fromFirestoreSafe, toFirestoreSafe } from "../src/campaign/progressCodec.js";
import { describeBoardChange, snapshotBoard } from "../src/player/announcements.js";
import { createGrid } from "../src/model/grid.js";
import { assert, assertEqual } from "./assert.js";

const as = (id) => ({ kind: "character", id });

// What a reservation can change, in one string: to compare the board before and after.
const picture = (state) =>
  JSON.stringify([
    [...state.reservations].sort(),
    [...state.reservedLines].sort(),
    [...state.reserveConflicts].sort(),
    [...state.xMarks].sort(),
    [...state.candidates].map(([k, ids]) => [k, [...ids].sort()]).sort(),
    [...state.placements].sort(),
  ]);

function board(penMode = "reserve") {
  const grid = createGrid(3, 3);
  for (const row of grid.cells) for (const cell of row) cell.zoneId = "z";
  const state = createBoardState();
  state.penMode = penMode;
  const tap = (who, row, col) => {
    state.selectedTool = typeof who === "string" ? as(who) : who;
    return handleCellTap(state, grid, row, col);
  };
  const line = (who, kind, index) => handleLineHold(state, grid, kind, index, as(who));
  return { grid, state, tap, line };
}

export const tests = [
  {
    name: "riserve in conflitto: la casella di anna chiesta per bruno prende la X; annullare rimette tutto",
    fn: () => {
      const { state, tap } = board();
      tap("anna", 1, 1);
      const before = picture(state);
      assert(tap("bruno", 1, 1).ok);
      assert(state.xMarks.has("1,1"));
      assertEqual(state.reservations.size, 0, "non è più di nessuno");
      undo(state);
      assertEqual(picture(state), before);
    },
  },
  {
    name: "riserve in conflitto: chi rinuncia lascia la casella all'altro, senza la X",
    fn: () => {
      for (const [quits, stays] of [
        ["bruno", "anna"],
        ["anna", "bruno"],
      ]) {
        const { state, tap } = board();
        tap("anna", 1, 1);
        tap("bruno", 1, 1);
        const before = picture(state);
        assert(tap(quits, 1, 1).ok);
        assert(!state.xMarks.has("1,1"), "la X sparisce");
        assertEqual(state.reservations.get("1,1"), stays);
        assertEqual([...state.candidates.get("1,1")].join(), stays);
        assertEqual(state.reserveConflicts.size, 0);
        undo(state);
        assertEqual(picture(state), before);
      }
    },
  },
  {
    name: "riserve in conflitto: riga di anna e colonna di bruno, la X è solo dove si incrociano",
    fn: () => {
      const { state, line } = board();
      line("anna", "row", 1);
      const before = picture(state);
      assert(line("bruno", "col", 2).ok);
      assertEqual([...state.xMarks].join(), "1,2");
      assertEqual([...state.reservations.values()].sort().join(), "anna,anna,bruno,bruno");
      assertEqual(state.reservedLines.get("row:1"), "anna");
      assertEqual(state.reservedLines.get("col:2"), "bruno");
      undo(state);
      assertEqual(picture(state), before, "un solo annulla");
      const lines = JSON.stringify([[...state.reservations].sort(), [...state.reservedLines]]);
      line("bruno", "col", 2);
      line("bruno", "col", 2);
      assertEqual(state.xMarks.size, 0, "di nuovo sulla colonna: la X va via");
      assertEqual(JSON.stringify([[...state.reservations].sort(), [...state.reservedLines]]), lines, "e la riga torna tutta di anna");
      line("bruno", "col", 2);
      line("anna", "row", 1);
      assertEqual([...state.reservations.keys()].sort().join(), "0,2,1,2,2,2", "tolta la riga di anna, la colonna è tutta di bruno");
      assertEqual(state.xMarks.size, 0);
    },
  },
  {
    name: "riserve in conflitto: la riga già tutta di anna chiesta per bruno prende la X dappertutto e passa a bruno",
    fn: () => {
      const { state, line } = board();
      line("anna", "row", 1);
      const before = picture(state);
      assert(line("bruno", "row", 1).ok);
      assertEqual([...state.xMarks].sort().join(), "1,0,1,1,1,2");
      assertEqual(state.reservedLines.get("row:1"), "bruno");
      line("bruno", "row", 1);
      assertEqual(picture(state), before, "tolta quella di bruno torna com'era");
      line("bruno", "row", 1);
      line("anna", "row", 1);
      assertEqual(state.reservedLines.get("row:1"), "bruno", "rinuncia anna: resta di bruno");
      assertEqual([...state.reservations.values()].join(), "bruno,bruno,bruno");
      undo(state);
      undo(state);
      assertEqual(picture(state), before);
    },
  },
  {
    name: "riserve in conflitto: un trascinamento è un solo passo, anche sulle caselle di un altro",
    fn: () => {
      const { grid, state, tap } = board();
      tap("anna", 0, 1);
      const before = picture(state);
      state.selectedTool = as("bruno");
      state.stroke = {};
      for (const col of [0, 1, 1, 2]) assert(handleCellDrag(state, grid, 0, col).ok);
      assertEqual([...state.xMarks].join(), "0,1");
      assertEqual([...state.reservations.values()].join(), "bruno,bruno");
      undo(state);
      assertEqual(picture(state), before);
    },
  },
  {
    name: "riserve in conflitto: la gomma sulla X libera la casella; chi ci viene piazzato chiude il conflitto",
    fn: () => {
      const { grid, state, tap } = board();
      tap("anna", 1, 1);
      tap("bruno", 1, 1);
      const before = picture(state);
      assert(tap({ kind: "erase" }, 1, 1).ok);
      assert(!state.xMarks.has("1,1") && state.reserveConflicts.size === 0 && state.reservations.size === 0);
      undo(state);
      assertEqual(picture(state), before);
      assert(handleCellHold(state, grid, 1, 1, as("carla")).ok);
      assertEqual(state.reserveConflicts.size, 0);
      undo(state);
      assertEqual(picture(state), before, "annullato il piazzamento tornano la X e il conflitto");
    },
  },
  {
    name: "riserve in conflitto: note e piazzamenti di altri su una casella riservata restano rifiutati; con l'opzione spenta anche la riserva",
    fn: () => {
      const { grid, state, tap } = board();
      tap("anna", 1, 1);
      state.penMode = "note";
      assertEqual(tap("bruno", 1, 1).reason, "reserved");
      assertEqual(handleCellHold(state, grid, 1, 1, as("bruno")).reason, "reserved");
      state.penMode = "reserve";
      state.crossConflicts = false;
      const before = picture(state);
      assertEqual(tap("bruno", 1, 1).reason, "reserved");
      assertEqual(tap("bruno", 1, 1).by, "anna");
      assertEqual(picture(state), before);
    },
  },
  {
    name: "riserve in conflitto: si salvano con la partita, sul dispositivo e in rete; Pulisci tutto le azzera",
    fn: () => {
      const { state, line } = board();
      line("anna", "row", 1);
      line("bruno", "col", 0);
      const saved = JSON.parse(JSON.stringify(serializeBoardState(state)));
      assertEqual(picture(deserializeBoardState(saved)), picture(state));
      const cloud = JSON.parse(JSON.stringify(toFirestoreSafe(saved)));
      assert(cloud.reserveConflicts.every((entry) => !Array.isArray(entry)));
      assertEqual(picture(deserializeBoardState(fromFirestoreSafe(cloud))), picture(state));
      assertEqual(deserializeBoardState({ placements: [] }).reserveConflicts.size, 0, "una partita vecchia non ne ha");
      clearAll(state);
      assertEqual(state.reserveConflicts.size, 0);
    },
  },
  {
    name: "X automatica su riga e colonna: con l'opzione spenta piazzare non segna niente",
    fn: () => {
      const { grid, state } = board();
      state.autoCross = false;
      assert(handleCellHold(state, grid, 1, 1, as("anna")).ok);
      assertEqual(state.xMarks.size, 0);
    },
  },
  {
    name: "riserve in conflitto: si dicono a voce",
    fn: () => {
      const { grid, state, tap } = board();
      const puzzle = { grid, characters: [{ id: "anna", name: "Anna" }] };
      tap("anna", 1, 1);
      const before = snapshotBoard(state);
      tap("bruno", 1, 1);
      assert(describeBoardChange(puzzle, before, snapshotBoard(state)).includes("riservata a due persone"));
    },
  },
];
