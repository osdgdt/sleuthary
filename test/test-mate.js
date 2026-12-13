// Scacco matto: la regola (uno solo dà scacco, il re non ha dove andare), gli indizi sui tiri e il link.
import { createPuzzle, addCharacter } from "../src/model/puzzle.js";
import { resizeGrid, addZone, paintCellZone, placeObject } from "../src/model/grid.js";
import { setMate, checkers } from "../src/model/mate.js";
import { buildPredicate, buildPredicates } from "../src/solver/predicates/index.js";
import { typeIdsFor } from "../src/editor/clueDraft.js";
import { caseMechanics } from "../src/player/caseMechanics.js";
import { murdererName } from "../src/player/effectiveSolution.js";
import { encodePuzzleToFragment, decodePuzzleFromFragment } from "../src/storage/shareLink.js";
import { assert, assertEqual } from "./assert.js";

// 4×4 in una stanza: il re in R1C1, una torre, un alfiere e un cavallo.
function scene() {
  const puzzle = createPuzzle("Matto");
  puzzle.grid = resizeGrid(puzzle.grid, 4, 4);
  const zone = addZone(puzzle.grid, "Sala", "#eee");
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) paintCellZone(puzzle.grid, r, c, zone.id);
  setMate(puzzle.grid, true);
  const cast = [
    ["Torre", "rook"],
    ["Alfiere", "bishop"],
    ["Cavallo", "knight"],
    ["Re", "king"],
  ];
  const ids = cast.map(([name, piece], i) => {
    const c = addCharacter(puzzle, name, `person${i + 1}`, i === 3);
    c.piece = piece;
    return c.id;
  });
  return { puzzle, ids };
}

const place = (pairs) => new Map(pairs.map(([id, row, col]) => [id, { row, col }]));
const clueOf = (type, characterId, params = {}, negate = false) => ({ id: "x", type, characterId, params, negate });
const ruleOf = (puzzle) => buildPredicates(puzzle).find((r) => r.clue.type === "mateRule").predicate;

function everyPlacement(ids) {
  const out = [];
  const go = (i, chosen, rows, cols) => {
    if (i === ids.length) return out.push(new Map(chosen));
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 4; col++) {
        if (rows.has(row) || cols.has(col)) continue;
        go(i + 1, [...chosen, [ids[i], { row, col }]], new Set(rows).add(row), new Set(cols).add(col));
      }
  };
  go(0, [], new Set(), new Set());
  return out;
}

export const tests = [
  {
    name: "matto: serve che uno solo dia scacco e che il re non abbia dove andare",
    fn: () => {
      const { puzzle, ids } = scene();
      const [rook, , , king] = ids;
      const rule = ruleOf(puzzle);
      const mates = everyPlacement(ids).filter((pm) => rule(pm, true) === true);
      for (const pm of mates) {
        assertEqual(checkers(puzzle, pm).length, 1);
        assert(pm.get(king) && pm.get(rook));
      }
      assertEqual(murdererName(puzzle, { status: "unique", placements: [] }), null);
    },
  },
  {
    name: "matto: a mappa incompleta regola e indizi non scartano soluzioni possibili (forza bruta)",
    fn: () => {
      const { puzzle, ids } = scene();
      const [rook, bishop, knight] = ids;
      const full = everyPlacement(ids);
      const predicates = [
        ruleOf(puzzle),
        ...[
          clueOf("attacks", rook, { targetId: bishop }),
          clueOf("attacks", bishop, { targetId: [rook, knight] }, true),
          clueOf("attacksCount", rook, { count: 0 }),
          clueOf("attacksCount", bishop, { count: 1 }),
          clueOf("attackedBy", knight, { count: 0 }),
          clueOf("attackedBy", rook, { count: 1, countCompare: "atLeast" }),
        ].map((clue) => buildPredicate(clue, puzzle)),
      ];
      for (const predicate of predicates)
        for (const pm of full) {
          const truth = predicate(pm, true);
          assert(truth === true || truth === false, "a mappa completa decide");
          for (const left of ids) {
            const partial = new Map(pm);
            partial.delete(left);
            const verdict = predicate(partial, false);
            assert(verdict === undefined || verdict === truth, "verdetto parziale sbagliato");
          }
        }
    },
  },
  {
    name: "matto: indizi offerti e spiegati solo lì, assassino = chi dà scacco, viaggia nel link",
    fn: async () => {
      const { puzzle, ids } = scene();
      const [rook, bishop, knight, king] = ids;
      assert(typeIdsFor(rook, puzzle).includes("attacks"));
      assert(caseMechanics(puzzle).some((m) => m.id === "mate"));
      const placements = [
        ...place([
          [king, 0, 0],
          [rook, 0, 3],
          [bishop, 3, 1],
          [knight, 2, 2],
        ]),
      ].map(([characterId, p]) => ({
        characterId,
        ...p,
      }));
      assertEqual(murdererName(puzzle, { status: "unique", placements }), "Torre");
      assert(placeObject(puzzle.grid, "table", 1, 0));
      puzzle.solution = { placements: [] };
      const back = await decodePuzzleFromFragment(await encodePuzzleToFragment(puzzle));
      assertEqual(back.grid.mate, true);
      assertEqual(back.characters[0].piece, "rook");
      setMate(puzzle.grid, false);
      assert(!typeIdsFor(rook, puzzle).includes("attacks"));
    },
  },
];
