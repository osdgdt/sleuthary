// Il taccuino strappato: le pagine non hanno nome, valgono se si possono dare una a testa.
import { createPuzzle, addCharacter } from "../src/model/puzzle.js";
import { resizeGrid, addZone, paintCellZone } from "../src/model/grid.js";
import { setNotebook } from "../src/model/notebook.js";
import { buildPredicates } from "../src/solver/predicates/index.js";
import { matchPages } from "../src/solver/predicates/notebook.js";
import { caseMechanics } from "../src/player/caseMechanics.js";
import { encodePuzzleToFragment, decodePuzzleFromFragment } from "../src/storage/shareLink.js";
import { assert, assertEqual } from "./assert.js";

function scene() {
  const puzzle = createPuzzle("Taccuino");
  puzzle.grid = resizeGrid(puzzle.grid, 4, 4);
  const zone = addZone(puzzle.grid, "Studio", "#eee");
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) paintCellZone(puzzle.grid, r, c, zone.id);
  setNotebook(puzzle.grid, true);
  const ids = ["A", "B", "C", "D"].map((name, i) => addCharacter(puzzle, name, `person${i + 1}`, i === 3).id);
  const line = (id, characterId, axis, index) => ({
    id,
    type: "inRowOrCol",
    characterId,
    params: { axis, parity: "index", index },
    negate: false,
  });
  puzzle.clues = [line("c1", ids[0], "row", 1), line("c2", ids[1], "col", 2), line("c3", ids[2], "row", 3)];
  return { puzzle, ids };
}

const ruleOf = (puzzle) => buildPredicates(puzzle).find((r) => r.clue.type === "notebookRule").predicate;
const at = (ids, cells) => new Map(ids.map((id, i) => [id, { row: cells[i][0], col: cells[i][1] }]));

export const tests = [
  {
    name: "taccuino: le pagine si possono scambiare di autore, ma ognuno ne ha una sola",
    fn: () => {
      const { puzzle, ids } = scene();
      const rule = ruleOf(puzzle);
      // B è in riga 1, C in colonna 2, A in riga 3: vale lo stesso, con le pagine date diversamente
      assertEqual(
        rule(
          at(ids, [
            [2, 0],
            [0, 3],
            [1, 1],
            [3, 2],
          ]),
          true
        ),
        true
      );
      // nessuno in riga 3 fra i sospettati (c'è la vittima)
      assertEqual(
        rule(
          at(ids, [
            [0, 0],
            [1, 1],
            [3, 2],
            [2, 3],
          ]),
          true
        ),
        false
      );
      assertEqual(rule(new Map(), false), undefined);
      assertEqual(
        matchPages([
          [true, false],
          [true, false],
        ]),
        null
      );
      assert(
        matchPages([
          [true, true],
          [true, false],
        ]).join() === "1,0"
      );
    },
  },
  {
    name: "taccuino: gli indizi non valgono per il loro autore dichiarato, la meccanica si spiega e viaggia nel link",
    fn: async () => {
      const { puzzle } = scene();
      assertEqual(buildPredicates(puzzle).filter((r) => r.clue.characterId).length, 0);
      assert(caseMechanics(puzzle).some((m) => m.id === "notebook"));
      puzzle.solution = { placements: [] };
      const back = await decodePuzzleFromFragment(await encodePuzzleToFragment(puzzle));
      assertEqual(back.grid.notebook, true);
      setNotebook(puzzle.grid, false);
      assert(buildPredicates(puzzle).some((r) => r.clue.characterId));
    },
  },
];
