// La mappa a strati: che strato è una casella, i tre indizi (anche a mappa incompleta, contro la forza bruta) e il link.
import { createPuzzle, addCharacter, validatePuzzleShape } from "../src/model/puzzle.js";
import { resizeGrid, addZone, paintCellZone } from "../src/model/grid.js";
import { ringOf, ringTotal, setRings } from "../src/model/rings.js";
import { describeClue } from "../src/model/clueTypes.js";
import { buildPredicate } from "../src/solver/predicates/index.js";
import { typeIdsFor } from "../src/editor/clueDraft.js";
import { caseMechanics } from "../src/player/caseMechanics.js";
import { encodePuzzleToFragment, decodePuzzleFromFragment } from "../src/storage/shareLink.js";
import { portraitOf } from "../src/skin/paper/looks.js";
import { assert, assertEqual } from "./assert.js";

function scene() {
  const puzzle = createPuzzle("Strati");
  puzzle.grid = resizeGrid(puzzle.grid, 5, 5);
  const zone = addZone(puzzle.grid, "Palude", "#dfd");
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) paintCellZone(puzzle.grid, r, c, zone.id);
  setRings(puzzle.grid, true);
  const ids = ["Anna", "Bruno", "Carla", "Vera"].map((name, i) => addCharacter(puzzle, name, `person${i + 1}`, i === 3).id);
  return { puzzle, ids };
}

const clueOf = (type, characterId, params = {}, negate = false) => ({ id: "x", type, characterId, params, negate });

export const tests = [
  {
    name: "strati: il bordo è il primo, il centro è il cuore",
    fn: () => {
      const { puzzle } = scene();
      assertEqual(ringOf(puzzle.grid, 0, 3), 1);
      assertEqual(ringOf(puzzle.grid, 3, 1), 2);
      assertEqual(ringOf(puzzle.grid, 2, 2), 3);
      assertEqual(ringTotal(puzzle.grid), 3);
    },
  },
  {
    name: "strati: a mappa incompleta nessun indizio scarta una soluzione possibile (forza bruta)",
    fn: () => {
      const { puzzle, ids } = scene();
      const cells = [];
      for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) cells.push({ row, col });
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
        clueOf("onRing", ids[0], { ring: 2 }),
        clueOf("onRing", ids[0], { ring: 3 }, true),
        clueOf("ringOrder", ids[0], { relation: "inner", targetId: ids[1] }),
        clueOf("ringOrder", ids[0], { relation: "justOutside", targetId: [ids[1], ids[2]] }),
        clueOf("ringOrder", ids[0], { relation: "same", targetId: ids[2] }, true),
        clueOf("ringMates", ids[0], { count: 0 }),
        clueOf("ringMates", ids[0], { count: 2 }),
        clueOf("ringMates", ids[0], { count: 1, countCompare: "atLeast" }),
        clueOf("ringMates", ids[0], { count: 1, countCompare: "atMost" }, true),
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
    name: "strati: le frasi, anche al passato",
    fn: () => {
      const { puzzle, ids } = scene();
      const [a, b] = ids;
      assertEqual(describeClue(clueOf("onRing", a, { ring: 1 }), puzzle), "È nello strato più esterno.");
      assertEqual(describeClue(clueOf("onRing", a, { ring: 3 }), puzzle), "È nel cuore della mappa.");
      assertEqual(describeClue(clueOf("ringOrder", a, { relation: "inner", targetId: b }), puzzle), "È più dentro di Bruno.");
      puzzle.tense = "past";
      assertEqual(describeClue(clueOf("onRing", a, { ring: 2 }), puzzle), "Era nel 2° strato.");
    },
  },
  {
    name: "strati: solo nei casi a strati (editor, spiegazione), e viaggiano nel link; accessori nuovi",
    fn: async () => {
      const { puzzle, ids } = scene();
      assert(typeIdsFor(ids[0], puzzle).includes("onRing"), "offerto");
      assert(
        caseMechanics(puzzle).some((m) => m.id === "rings"),
        "spiegata"
      );
      assertEqual(validatePuzzleShape(puzzle).valid, true);
      assertEqual(resizeGrid(puzzle.grid, 6, 6).rings, true);
      puzzle.solution = { placements: [] };
      const back = await decodePuzzleFromFragment(await encodePuzzleToFragment(puzzle));
      assertEqual(back.grid.rings, true);
      setRings(puzzle.grid, false);
      assert(!typeIdsFor(ids[0], puzzle).includes("onRing"), "senza strati non è offerto");
      const [who] = puzzle.characters;
      who.look = { hair: "bald", skin: "#8fbf3a", accessories: ["trumpetEars", "crown"], accessoryColor: "#8fbf3a" };
      assert(portraitOf(who).includes("#8fbf3a"), "disegnato con gli accessori");
    },
  },
];
