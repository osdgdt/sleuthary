// Le maree: cosa finisce sott'acqua, gli isolotti, i tre indizi (anche a mappa incompleta, contro la forza bruta) e il link.
import { createPuzzle, addCharacter, validatePuzzleShape } from "../src/model/puzzle.js";
import { resizeGrid, addZone, paintCellZone } from "../src/model/grid.js";
import { isUnder, isletsAt, setZoneSinks, hasTides, tideTotal } from "../src/model/tides.js";
import { describeClue } from "../src/model/clueTypes.js";
import { buildPredicate } from "../src/solver/predicates/index.js";
import { typeIdsFor } from "../src/editor/clueDraft.js";
import { caseMechanics } from "../src/player/caseMechanics.js";
import { encodePuzzleToFragment, decodePuzzleFromFragment } from "../src/storage/shareLink.js";
import { assert, assertEqual } from "./assert.js";

// 4×4: colonne 1 e 4 asciutte per sempre o fino alla seconda marea, la 2 affonda alla prima.
function scene() {
  const puzzle = createPuzzle("Maree");
  puzzle.grid = resizeGrid(puzzle.grid, 4, 4);
  const jungle = addZone(puzzle.grid, "Giungla", "#dfd");
  const beach = addZone(puzzle.grid, "Spiaggia", "#ffd");
  const peak = addZone(puzzle.grid, "Monte", "#ddd");
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) paintCellZone(puzzle.grid, r, c, [jungle, beach, peak, peak][c].id);
  setZoneSinks(puzzle.grid, beach.id, 1);
  setZoneSinks(puzzle.grid, jungle.id, 2);
  const ids = ["Anna", "Bruno", "Carla", "Vera"].map((name, i) => addCharacter(puzzle, name, `person${i + 1}`, i === 3).id);
  return { puzzle, ids };
}

const place = (pairs) => new Map(pairs.map(([id, row, col]) => [id, { row, col }]));
const clueOf = (type, characterId, params = {}, negate = false) => ({ id: "x", type, characterId, params, negate });

export const tests = [
  {
    name: "maree: cosa va sott'acqua e come si spezza l'isola",
    fn: () => {
      const { puzzle } = scene();
      assert(hasTides(puzzle.grid));
      assertEqual(tideTotal(puzzle.grid), 2);
      assert(!isUnder(puzzle.grid, 0, 1, 0), "prima delle maree è asciutta");
      assert(isUnder(puzzle.grid, 0, 1, 1), "la spiaggia affonda subito");
      assert(!isUnder(puzzle.grid, 0, 0, 1) && isUnder(puzzle.grid, 0, 0, 2), "la giungla dopo");
      const first = isletsAt(puzzle.grid, 1);
      assert(first.get("0,0") !== first.get("0,2"), "due isolotti");
      assertEqual(first.get("0,2"), first.get("3,3"));
      assertEqual(new Set(isletsAt(puzzle.grid, 0).values()).size, 1);
    },
  },
  {
    name: "maree: a mappa incompleta nessun indizio scarta una soluzione possibile (forza bruta)",
    fn: () => {
      const { puzzle, ids } = scene();
      const cells = [];
      for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) cells.push({ row, col });
      const full = [];
      for (const a of cells)
        for (const b of cells)
          for (const c of cells)
            if (new Set([a.row, b.row, c.row]).size === 3 && new Set([a.col, b.col, c.col]).size === 3)
              full.push(
                new Map([
                  [ids[0], a],
                  [ids[1], b],
                  [ids[2], c],
                ])
              );
      const clues = [
        clueOf("underAt", ids[0], { tide: 1 }),
        clueOf("underAt", ids[0], { tide: 2 }, true),
        clueOf("sameIslet", ids[0], { tide: 1, targetId: ids[1] }),
        clueOf("sameIslet", ids[0], { tide: 2, targetId: [ids[1], ids[2]] }, true),
        clueOf("isletMates", ids[0], { tide: 1, count: 0 }),
        clueOf("isletMates", ids[0], { tide: 1, count: 2 }),
        clueOf("isletMates", ids[0], { tide: 2, count: 1, countCompare: "atLeast" }),
      ];
      for (const clue of clues) {
        const predicate = buildPredicate(clue, puzzle);
        for (const pm of full) {
          const truth = predicate(pm, true);
          assert(truth === true || truth === false, `${clue.type}: a mappa completa decide`);
          for (const left of ids.slice(0, 3)) {
            const partial = new Map(pm);
            partial.delete(left);
            const verdict = predicate(partial, false);
            assert(verdict === undefined || verdict === truth, `${clue.type}: verdetto parziale sbagliato`);
          }
        }
      }
    },
  },
  {
    name: "maree: le frasi, solo nei casi con maree, e viaggiano nel link",
    fn: async () => {
      const { puzzle, ids } = scene();
      const [a, b] = ids;
      assertEqual(describeClue(clueOf("underAt", a, { tide: 2 }), puzzle), "È in acqua con la seconda marea.");
      puzzle.tense = "past";
      assertEqual(
        describeClue(clueOf("sameIslet", a, { tide: 1, targetId: b }), puzzle),
        "Era sullo stesso isolotto di Bruno con la prima marea."
      );
      assert(typeIdsFor(a, puzzle).includes("underAt"), "offerto con le maree");
      assert(
        caseMechanics(puzzle).some((m) => m.id === "tides"),
        "spiegate"
      );
      assertEqual(validatePuzzleShape(puzzle).valid, true);
      assert(place([[a, 0, 0]]).has(a));
      puzzle.solution = { placements: [] };
      const back = await decodePuzzleFromFragment(await encodePuzzleToFragment(puzzle));
      assertEqual(tideTotal(back.grid), 2);
      for (const zone of puzzle.grid.zones) setZoneSinks(puzzle.grid, zone.id, null);
      assert(!typeIdsFor(a, puzzle).includes("underAt"), "senza maree non è offerto");
    },
  },
];
