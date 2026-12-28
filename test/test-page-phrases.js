import { phraseJudge, randomScenes } from "../tools/lib/page-phrases.mjs";
import { baseOf } from "../tools/lib/campaign-build.mjs";
import { createPuzzle } from "../src/model/puzzle.js";
import { addZone, paintCellZone, placeObject, resizeGrid } from "../src/model/grid.js";
import { assert, assertEqual } from "./assert.js";

// 5×5, two rooms (rows 0-2 and 3-4), a table in row 1 and a chair elsewhere
function scene() {
  const puzzle = createPuzzle("Prova");
  puzzle.grid = resizeGrid(puzzle.grid, 5, 5);
  const north = addZone(puzzle.grid, "Nord", "#eee");
  const south = addZone(puzzle.grid, "Sud", "#ddd");
  for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) paintCellZone(puzzle.grid, row, col, (row < 3 ? north : south).id);
  placeObject(puzzle.grid, "table", 1, 4);
  puzzle.characters = ["a", "b", "c", "d", "e"].map((id, i) => ({ id, name: id, gender: i % 2 ? "male" : "female" }));
  return { puzzle, north, south };
}
const of = (type, params, negate = false) => ({ characterId: "a", type, params, negate });

export const tests = [
  {
    name: "frasi inutili: le scene a caso hanno una persona per riga e per colonna, mai sui mobili",
    fn: () => {
      const { puzzle } = scene();
      for (const placed of randomScenes(puzzle, 200)) {
        const cells = [...placed.values()];
        assertEqual(new Set(cells.map((c) => c.row)).size, 5);
        assertEqual(new Set(cells.map((c) => c.col)).size, 5);
        assert(!cells.some((c) => c.row === 1 && c.col === 4), "nessuno sul tavolo");
      }
    },
  },
  {
    name: "frasi inutili: si scopre quello che un'altra frase della pagina dice già, e quello che è quasi sempre vero",
    fn: () => {
      const { puzzle, north, south } = scene();
      const { idle } = phraseJudge(puzzle);
      const row = of("inRowOrCol", { axis: "row", parity: "index", index: 2 });
      const room = of("inRoom", { zoneId: north.id });
      assertEqual(JSON.stringify(idle([row, room])), "[1]", "la riga 2 è tutta nella stanza a nord");
      assertEqual(JSON.stringify(idle([row, of("inRoom", { zoneId: south.id }, true)])), "[1]", "anche detto al contrario");
      assertEqual(JSON.stringify(idle([row, row])), "[0]", "di due frasi uguali se ne toglie una sola");
      assertEqual(
        idle([room, of("directionDistance", { direction: "north", targetId: "b" })]).length,
        0,
        "due frasi che servono tutte e due"
      );
      assertEqual(idle([of("directionDistance", { direction: "north", distance: 4, targetId: "b" }, true)]).length, 1, "quasi sempre vera");
    },
  },
  {
    name: "costruttore delle campagne: un mobile che non esiste ferma tutto",
    fn: () => {
      let message = "";
      try {
        baseOf({}, { key: "x", zones: {}, cast: [], objects: [{ type: "rug", row: 0, col: 0 }] });
      } catch (error) {
        message = error.message;
      }
      assert(message.includes("rug"), `il messaggio dice quale: «${message}»`);
    },
  },
];
