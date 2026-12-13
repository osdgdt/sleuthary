// La terra rossa: le scie, le corsie bagnate, la regola (ognuno in fondo alla sua scia, una sola sulla vittima), gli indizi e
// il link.
import { createPuzzle, addCharacter } from "../src/model/puzzle.js";
import { resizeGrid, addZone, paintCellZone, placeObject } from "../src/model/grid.js";
import { setClay, clayOf, pathOf, crossings, turns, walkers, clayAllows } from "../src/model/clay.js";
import { buildPredicate, buildPredicates } from "../src/solver/predicates/index.js";
import { humanSolve } from "../src/solver/techniques/engine.js";
import { resolveCharacterHoverDomain } from "../src/solver/hoverTargets.js";
import { typeIdsFor } from "../src/editor/clueDraft.js";
import { caseMechanics } from "../src/player/caseMechanics.js";
import { murdererName } from "../src/player/effectiveSolution.js";
import { encodePuzzleToFragment, decodePuzzleFromFragment } from "../src/storage/shareLink.js";
import { assert, assertEqual } from "./assert.js";

// 5×5: una scia asciutta da ovest, una asciutta da nord che la incrocia, due bagnate (da sud e da ovest) con una
// pozzanghera dove le loro corsie si incontrano.
function scene() {
  const puzzle = createPuzzle("Terra");
  puzzle.grid = resizeGrid(puzzle.grid, 5, 5);
  const zone = addZone(puzzle.grid, "Campo", "#eee");
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) paintCellZone(puzzle.grid, r, c, zone.id);
  const wet = [];
  for (let r = 0; r < 4; r++) for (let c = 2; c < 5; c++) wet.push([r, c]);
  setClay(puzzle.grid, {
    wet,
    trails: [
      {
        from: "west",
        path: [
          [1, 0],
          [1, 1],
        ],
      },
      {
        from: "east",
        path: [
          [4, 4],
          [4, 3],
          [4, 2],
          [4, 1],
          [4, 0],
          [3, 0],
          [2, 0],
        ],
      },
      { from: "south", path: [[4, 3]], wet: true },
      {
        from: "west",
        path: [
          [3, 0],
          [3, 1],
        ],
        wet: true,
      },
    ],
  });
  const ids = ["Ada", "Bea", "Cleo", "Dino", "Vito"].map((name, i) => addCharacter(puzzle, name, `person${(i % 4) + 1}`, i === 4).id);
  return { puzzle, ids };
}

const place = (pairs) => new Map(pairs.map(([id, row, col]) => [id, { row, col }]));
const clueOf = (type, characterId, params = {}, negate = false) => ({ id: "x", type, characterId, params, negate });
const ruleOf = (puzzle) => buildPredicates(puzzle).find((r) => r.clue.type === "clayRule").predicate;

function everyPlacement(ids) {
  const out = [];
  const go = (i, chosen, rows, cols) => {
    if (i === ids.length) return out.push(new Map(chosen));
    for (let row = 0; row < 5; row++)
      for (let col = 0; col < 5; col++) {
        if (rows.has(row) || cols.has(col)) continue;
        go(i + 1, [...chosen, [ids[i], { row, col }]], new Set(rows).add(row), new Set(cols).add(col));
      }
  };
  go(0, [], new Set(), new Set());
  return out;
}

export const tests = [
  {
    name: "terra rossa: le fini possibili, la pozzanghera, gli incroci e le svolte",
    fn: () => {
      const { puzzle } = scene();
      const clay = clayOf(puzzle.grid);
      assertEqual(clay.trails[0].ends.length, 1);
      assertEqual([...clay.puddles].join(), "3,3");
      assertEqual(clay.trails[2].ends.map(String).join(" "), "2,3 1,3 0,3", "la corsia da sud salta la pozzanghera ma continua oltre");
      assertEqual(clay.trails[3].ends.map(String).join(" "), "3,2 3,4");
      const a = pathOf(puzzle.grid, { row: 1, col: 1 });
      const b = pathOf(puzzle.grid, { row: 2, col: 0 });
      assertEqual(crossings(a, b), 0);
      assertEqual(crossings(b, pathOf(puzzle.grid, { row: 0, col: 3 })), 1);
      assertEqual(turns(a), 0);
      assertEqual(turns(b), 1);
      assertEqual(pathOf(puzzle.grid, { row: 0, col: 3 }).length, 5);
      assertEqual(pathOf(puzzle.grid, { row: 3, col: 3 }), null);
      assert(clayAllows(puzzle.grid, puzzle.characters[0], 1, 1));
      assert(!clayAllows(puzzle.grid, puzzle.characters[0], 4, 0));
      assert(!clayAllows(puzzle.grid, puzzle.characters[4], 1, 1), "la vittima non sta dove uno si è fermato all'asciutto");
    },
  },
  {
    name: "terra rossa: ognuno in fondo alla sua scia e sulla vittima una sola; l'assassino è chi ci è passato",
    fn: () => {
      const { puzzle, ids } = scene();
      const rule = ruleOf(puzzle);
      const good = everyPlacement(ids).filter((pm) => rule(pm, true) === true);
      assert(good.length > 0);
      for (const pm of good) assertEqual(walkers(puzzle, pm).length, 1);
      const pm = good[0];
      const placements = [...pm].map(([characterId, p]) => ({ characterId, ...p }));
      const culprit = puzzle.characters.find((c) => c.id === walkers(puzzle, pm)[0]).name;
      assertEqual(murdererName(puzzle, { status: "unique", placements }), culprit);
    },
  },
  {
    name: "terra rossa: a mappa incompleta regola e indizi non scartano soluzioni possibili (forza bruta)",
    fn: () => {
      const { puzzle, ids } = scene();
      const [ada, bea, cleo, dino] = ids;
      const full = everyPlacement(ids);
      const predicates = [
        ruleOf(puzzle),
        ...[
          clueOf("trailMeets", ada, { targetId: bea }),
          clueOf("trailMeets", cleo, { targetId: dino, count: 0 }),
          clueOf("trailMeetsCount", cleo, { count: 1 }),
          clueOf("trailMeetsCount", ada, { count: 0 }, true),
          clueOf("trailSide", dino, { direction: "west" }),
          clueOf("trailTurns", bea, { count: 1 }),
          clueOf("trailLonger", cleo, { targetId: ada }),
          clueOf("trailWet", ada, {}, true),
        ].map((clue) => buildPredicate(clue, puzzle)),
      ];
      // a mappa completa la regola è il giudice: tutto il resto si confronta dove lei dice di sì
      const sound = full.filter((pm) => predicates[0](pm, true) === true);
      for (const predicate of predicates)
        for (const pm of sound) {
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
    name: "terra rossa: indizi offerti solo lì, caselle possibili, ragionamenti sensati e viaggio nel link",
    fn: async () => {
      const { puzzle, ids } = scene();
      const [ada] = ids;
      assert(typeIdsFor(ada, puzzle).includes("trailMeets"));
      assert(caseMechanics(puzzle).some((m) => m.id === "clay"));
      assertEqual(resolveCharacterHoverDomain(puzzle, ada, new Map()).length > 0, true);
      for (const cell of resolveCharacterHoverDomain(puzzle, ada, place([])))
        assert(clayAllows(puzzle.grid, puzzle.characters[0], cell.row, cell.col));
      puzzle.clues = [clueOf("trailSide", ada, { direction: "west" })];
      const solved = humanSolve(puzzle, { maxLevel: "easy" });
      assert(solved.status !== "contradiction");
      assert(placeObject(puzzle.grid, "chair", 4, 0));
      puzzle.solution = { placements: [] };
      const back = await decodePuzzleFromFragment(await encodePuzzleToFragment(puzzle));
      assertEqual(back.grid.clay.trails.length, 4);
      assertEqual(back.grid.clay.trails[2].wet, true);
      assertEqual(resizeGrid(puzzle.grid, 5, 5).clay, puzzle.grid.clay);
      setClay(puzzle.grid, null);
      assert(!typeIdsFor(ada, puzzle).includes("trailMeets"));
    },
  },
];
