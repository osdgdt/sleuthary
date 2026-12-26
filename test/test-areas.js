// Le caselle dei ruoli e dei sigilli si usano come le stanze, e ogni tipo di casella si può illuminare (player/areas.js).
import { areaIds, areasAt, kindCells, objectKinds, specialAreas } from "../src/player/areas.js";
import { createBoardState, handleCellTap, roomSummaries, toggleRoomReservation, undo } from "../src/player/board.js";
import { describeBoardChange, snapshotBoard } from "../src/player/announcements.js";
import { addZone, createGrid, paintCellZone, placeObject, setSeal } from "../src/model/grid.js";
import { assert, assertEqual } from "./assert.js";

const as = (id) => ({ kind: "character", id });
const at = (cells) => cells.map(({ row, col }) => `${row},${col}`).join(" ");

// 3x3: la stanza «Sala» in alto (riga 1) e «Bosco» sotto; cacciatori in 0,0 1,1 2,2; un sigillo di Ra in 0,2; un albero in 2,0.
function world() {
  const grid = createGrid(3, 3);
  const sala = addZone(grid, "Sala", "#aaaaaa");
  const bosco = addZone(grid, "Bosco", "#bbbbbb");
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) paintCellZone(grid, r, c, (r === 0 ? sala : bosco).id);
  for (const i of [0, 1, 2]) grid.cells[i][i].roleCell = "h";
  setSeal(grid, 0, 2, "ra");
  placeObject(grid, "tree", 2, 0);
  placeObject(grid, "chair", 1, 0);
  const puzzle = {
    grid,
    roles: {
      defs: [
        { id: "h", name: "Cacciatore" },
        { id: "p", name: "Pescatore" },
      ],
      counts: { h: 1 },
    },
    characters: ["anna", "bruno"].map((id) => ({ id, name: id })),
  };
  return { grid, puzzle, sala: sala.id, bosco: bosco.id };
}

export const tests = [
  {
    name: "aree: le stanze, poi i ruoli e i sigilli che ci sono sulla mappa",
    fn: () => {
      const { grid, puzzle, sala, bosco } = world();
      assertEqual(areaIds(grid).join(), [sala, bosco, "role:h", "seal:ra"].join());
      assertEqual(areasAt(grid, 0, 2).join(), [sala, "seal:ra"].join());
      const [hunter, ra] = specialAreas(puzzle);
      assertEqual([hunter.name, hunter.mark, hunter.count].join(), "Cacciatore,C,1");
      assertEqual(ra.name, "Sigillo di Ra");
      assertEqual(specialAreas(puzzle).length, 2, "un ruolo senza caselle non c'è");
    },
  },
  {
    name: "aree: conteggi e persone delle caselle di un ruolo, come per una stanza",
    fn: () => {
      const { grid } = world();
      const state = createBoardState();
      const note = (id, row, col) => handleCellTap(state, grid, row, col, as(id));
      note("anna", 0, 0);
      note("anna", 1, 1);
      note("bruno", 1, 1);
      note("bruno", 1, 2);
      const { free, people } = roomSummaries(state, grid).get("role:h");
      assertEqual(free, 3);
      assertEqual(people.map((p) => `${p.characterId} ${p.status}`).join(), "anna certain,bruno possible");
      state.placements.set("bruno", { row: 0, col: 2 });
      const now = roomSummaries(state, grid);
      assertEqual(now.get("seal:ra").people[0].status, "placed");
      assertEqual(now.get("role:h").free, 1, "la riga e la colonna di bruno sono prese");
    },
  },
  {
    name: "aree: un ruolo riservato a un gruppo chiude le sue caselle agli altri; con la stanza valgono tutti e due i gruppi",
    fn: () => {
      const { grid, puzzle, sala } = world();
      const state = createBoardState();
      const before = snapshotBoard(state);
      assert(toggleRoomReservation(state, grid, "role:h", as("anna")).ok);
      assert(describeBoardChange(puzzle, before, snapshotBoard(state)).startsWith("Cacciatore"));
      assertEqual([...state.candidates.keys()].join(" "), "0,0 1,1 2,2", "anna ha una nota su ognuna");
      assertEqual(handleCellTap(state, grid, 1, 1, as("bruno")).reason, "room-reserved");
      assert(handleCellTap(state, grid, 1, 2, as("bruno")).ok);
      toggleRoomReservation(state, grid, sala, as("bruno"));
      assertEqual(handleCellTap(state, grid, 0, 0, as("bruno")).reason, "room-reserved", "è della stanza ma non del ruolo");
      assertEqual(handleCellTap(state, grid, 0, 0, as("anna")).reason, "room-reserved", "è del ruolo ma non della stanza");
      undo(state);
      undo(state);
      undo(state);
      assertEqual(state.roomReservations.size + state.candidates.size, 0);
    },
  },
  {
    name: "illuminare: tutte le caselle di un ruolo, di un sigillo, di un oggetto; un albero non è per starci",
    fn: () => {
      const { grid } = world();
      assertEqual(at(kindCells(grid, "role:h").standable), "0,0 1,1 2,2");
      assertEqual(at(kindCells(grid, "seal:ra").cells), "0,2");
      assertEqual(at(kindCells(grid, "obj:chair").standable), "1,0");
      assertEqual(at(kindCells(grid, "obj:tree").cells), "2,0");
      assertEqual(kindCells(grid, "obj:tree").standable.length, 0);
      assertEqual(
        objectKinds(grid)
          .map((kind) => kind.id)
          .sort()
          .join(),
        "obj:chair,obj:tree"
      );
    },
  },
  {
    name: "illuminare: una porta accende le caselle dai due lati",
    fn: () => {
      const { grid } = world();
      placeObject(grid, "door", 1, 1, "N");
      assertEqual(at(kindCells(grid, "obj:door").cells).split(" ").sort().join(" "), "0,1 1,1");
    },
  },
];
