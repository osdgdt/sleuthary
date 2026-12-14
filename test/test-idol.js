// L'idolo nascosto: chi lo vede dice il falso, e la regola non scarta mai una soluzione a mappa incompleta.
import { createPuzzle, addCharacter } from "../src/model/puzzle.js";
import { resizeGrid, addZone, paintCellZone } from "../src/model/grid.js";
import { setIdol, seesIdol } from "../src/model/idol.js";
import { buildPredicates } from "../src/solver/predicates/index.js";
import { caseMechanics } from "../src/player/caseMechanics.js";
import { encodePuzzleToFragment, decodePuzzleFromFragment } from "../src/storage/shareLink.js";
import { assert, assertEqual } from "./assert.js";

function scene() {
  const puzzle = createPuzzle("Follia");
  puzzle.grid = resizeGrid(puzzle.grid, 4, 4);
  const zone = addZone(puzzle.grid, "Cripta", "#eee");
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) paintCellZone(puzzle.grid, r, c, zone.id);
  setIdol(puzzle.grid, true);
  const ids = ["A", "B", "C", "D"].map((name, i) => addCharacter(puzzle, name, `person${i + 1}`, i === 3).id);
  puzzle.clues = [
    { id: "c1", type: "inRowOrCol", characterId: ids[0], params: { axis: "row", parity: "index", index: 1 }, negate: false },
    { id: "c2", type: "inRowOrCol", characterId: ids[1], params: { axis: "col", parity: "index", index: 2 }, negate: false },
    { id: "c3", type: "inCorner", characterId: ids[2], params: {}, negate: false },
  ];
  return { puzzle, ids };
}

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

const ruleOf = (puzzle) => buildPredicates(puzzle).find((r) => r.clue.type === "madnessRule").predicate;

export const tests = [
  {
    name: "i finali scrivono sugli indizi: la partita cerca solo elementi che la pagina ha",
    fn: async () => {
      const { readFile } = await import("node:fs/promises");
      const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
      const page = await read("player.html");
      for (const [, id] of (await read("src/player/gameScreen.js")).matchAll(/qs\("#([\w-]+)"\)/g))
        assert(page.includes(`id="${id}"`), `#${id}`);
    },
  },
  {
    name: "idolo: vero se c'è una casella per cui mente proprio chi lo vede (confronto con la forza bruta)",
    fn: () => {
      const { puzzle, ids } = scene();
      const rule = ruleOf(puzzle);
      const truths = [(p) => p.row === 0, (p) => p.col === 1, (p) => (p.row === 0 || p.row === 3) && (p.col === 0 || p.col === 3)];
      for (const pm of everyPlacement(ids)) {
        let expected = false;
        for (let row = 0; row < 4; row++)
          for (let col = 0; col < 4; col++) {
            if ([...pm.values()].some((p) => p.row === row && p.col === col)) continue;
            expected ||= truths.every((truth, i) => truth(pm.get(ids[i])) !== seesIdol(pm.get(ids[i]), { row, col }));
          }
        assertEqual(rule(pm, true), expected);
        if (!expected) continue;
        for (const left of ids) {
          const partial = new Map(pm);
          partial.delete(left);
          assert(rule(partial, false) !== false, "a mappa incompleta non si scarta una soluzione");
        }
      }
    },
  },
  {
    name: "idolo: gli indizi non valgono uno per uno, la meccanica si spiega e viaggia nel link",
    fn: async () => {
      const { puzzle } = scene();
      assertEqual(buildPredicates(puzzle).filter((r) => r.clue.characterId).length, 0);
      assert(caseMechanics(puzzle).some((m) => m.id === "idol"));
      puzzle.solution = { placements: [] };
      const back = await decodePuzzleFromFragment(await encodePuzzleToFragment(puzzle));
      assertEqual(back.grid.idol, true);
      setIdol(puzzle.grid, false);
      assert(buildPredicates(puzzle).some((r) => r.clue.characterId));
    },
  },
];
