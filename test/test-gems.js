// La corsa alle gemme: chi le arraffa, i quattro indizi (anche a mappa incompleta, contro la forza bruta), il link e le regole.
import { createPuzzle, addCharacter, validatePuzzleShape } from "../src/model/puzzle.js";
import { resizeGrid, addZone, paintCellZone, placeObject, isOccupiable } from "../src/model/grid.js";
import { gemCells, gemOwner, hasGems, setGems } from "../src/model/gems.js";
import { describeClue } from "../src/model/clueTypes.js";
import { buildPredicate } from "../src/solver/predicates/index.js";
import { suggestClues } from "../src/solver/suggestions.js";
import { typeIdsFor } from "../src/editor/clueDraft.js";
import { caseMechanics } from "../src/player/caseMechanics.js";
import { encodePuzzleToFragment, decodePuzzleFromFragment } from "../src/storage/shareLink.js";
import { assert, assertEqual } from "./assert.js";

function scene(gems, { size = 4, people = 4, blocks = [] } = {}) {
  const puzzle = createPuzzle("Gemme");
  puzzle.grid = resizeGrid(puzzle.grid, size, size);
  const zone = addZone(puzzle.grid, "Arena", "#fdd");
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) paintCellZone(puzzle.grid, r, c, zone.id);
  for (const [r, c] of gems) placeObject(puzzle.grid, "gem", r, c);
  for (const [r, c] of blocks) placeObject(puzzle.grid, "table", r, c);
  setGems(puzzle.grid, true);
  const names = ["Anna", "Bruno", "Carla", "Vera", "Dario"].slice(0, people);
  const ids = names.map((name, i) => addCharacter(puzzle, name, `person${i + 1}`, i === 3).id);
  return { puzzle, ids };
}
const place = (pairs) => new Map(pairs.map(([id, row, col]) => [id, { row, col }]));
const clueOf = (type, characterId, params = {}, negate = false) => ({ id: "x", type, characterId, params, negate });

// Tutte le disposizioni complete (una persona per riga e per colonna) che allargano `start`.
function completions(puzzle, ids, start) {
  const { rows, cols } = puzzle.grid.size;
  const out = [];
  const go = (at, i) => {
    if (i === ids.length) return void out.push(at);
    if (at.has(ids[i])) return go(at, i + 1);
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        if (!isOccupiable(puzzle.grid, row, col) || [...at.values()].some((p) => p.row === row || p.col === col)) continue;
        go(new Map(at).set(ids[i], { row, col }), i + 1);
      }
  };
  go(start, 0);
  return out;
}

export const tests = [
  {
    name: "gemme: vince chi è a meno passi, a pari passi resta a terra",
    fn: () => {
      const gem = { row: 1, col: 2 };
      const near = { id: "a", row: 1, col: 1 };
      const far = { id: "b", row: 3, col: 2 };
      assertEqual(gemOwner(gem, [near, far]).owner, "a", "un passo contro due");
      assertEqual(gemOwner(gem, [near, { ...far, row: 2 }]).owner, null, "un passo a testa");
      assertEqual(gemOwner(gem, [{ id: "c", row: 0, col: 0 }]).owner, null, "nessuno nella riga o nella colonna");
      assertEqual(gemOwner(gem, [{ id: "c", row: 1, col: 2 }]).owner, "c", "chi ci sta sopra ce l'ha");
    },
  },
  {
    name: "gemme: i quattro indizi su una mappa completa",
    fn: () => {
      const { puzzle, ids } = scene([
        [0, 1],
        [2, 2],
      ]);
      const [a, b, c, v] = ids;
      // la gemma di R1 C2: Anna un passo, Bruno tre; quella di R3 C3: Carla e Vera un passo a testa
      const pm = place([
        [a, 0, 0],
        [b, 3, 1],
        [c, 2, 3],
        [v, 1, 2],
      ]);
      const holds = (...clue) => buildPredicate(clueOf(...clue), puzzle)(pm, true);
      assertEqual(holds("gemsTaken", a, { count: 1 }), true);
      assertEqual(holds("gemsTaken", b, { count: 0 }), true);
      assertEqual(holds("gemsTaken", c, { count: 1, countCompare: "atLeast" }), false);
      assertEqual(holds("gemsMore", a, { targetId: b }), true);
      assertEqual(holds("gemsMore", b, { targetId: c }), false, "zero a zero");
      assertEqual(holds("gemsFrom", a, { targetId: b }), true);
      assertEqual(holds("gemsFrom", a, { targetId: c }), false, "nessuna gemma contesa fra loro");
      assertEqual(holds("gemsFrom", c, { targetId: v }), false, "pari passi: nessuno la soffia");
      assertEqual(holds("gemsLeft", null, { count: 1 }), true);
      assertEqual(holds("gemsTaken", a, { count: 1 }, true), false, "negato");
    },
  },
  {
    name: "gemme: a mappa incompleta un verdetto non viene mai smentito, e qualcuno arriva presto",
    fn: () => {
      let decided = 0;
      for (const setup of [
        {
          gems: [
            [0, 1],
            [2, 2],
            [3, 0],
          ],
          blocks: [
            [1, 1],
            [2, 0],
          ],
        },
        {
          gems: [
            [1, 1],
            [1, 3],
          ],
          people: 3,
          blocks: [[0, 1]],
        },
      ]) {
        const { puzzle, ids } = scene(setup.gems, setup);
        const clues = [];
        for (const x of ids) {
          for (const count of [0, 1, 2])
            clues.push(clueOf("gemsTaken", x, { count }), clueOf("gemsTaken", x, { count, countCompare: "atLeast" }));
          for (const y of ids)
            if (y !== x) clues.push(clueOf("gemsMore", x, { targetId: y }), clueOf("gemsFrom", x, { targetId: y }, true));
        }
        for (const count of [0, 1, 2])
          clues.push(clueOf("gemsLeft", null, { count }), clueOf("gemsLeft", null, { count, countCompare: "atMost" }));
        const tests = clues.map((clue) => ({ clue, test: buildPredicate(clue, puzzle) }));
        const boards = completions(puzzle, ids, new Map());
        const seen = new Set();
        for (const board of boards)
          for (let mask = 0; mask < 1 << ids.length; mask++) {
            const part = new Map([...board].filter(([id]) => mask & (1 << ids.indexOf(id))));
            const key = JSON.stringify([...part]);
            if (seen.has(key)) continue;
            seen.add(key);
            const full = completions(puzzle, ids, part);
            for (const { clue, test } of tests) {
              const early = test(part, false);
              if (early === undefined) continue;
              if (part.size < ids.length) decided++;
              for (const end of full)
                assertEqual(test(end, true), early, `${clue.type} ${JSON.stringify(clue.params)} deciso troppo presto`);
            }
          }
      }
      assert(decided > 1000, `pochi verdetti anticipati: ${decided}`);
    },
  },
  {
    name: "gemme: gli indizi si propongono solo nella corsa, con parole loro e nel link",
    fn: async () => {
      const { puzzle, ids } = scene([[0, 1]]);
      const mine = (list) => list.filter((id) => id.startsWith("gems")).length;
      assertEqual(mine(typeIdsFor(ids[0], puzzle)), 3);
      assertEqual(mine(typeIdsFor(null, puzzle)), 1);
      const pm = place([
        [ids[0], 0, 0],
        [ids[1], 3, 1],
        [ids[2], 2, 3],
        [ids[3], 1, 2],
      ]);
      const suggested = suggestClues(puzzle, pm, { limit: 1e5 }).clues.filter((k) => k.type.startsWith("gems"));
      assert(new Set(suggested.map((k) => k.type)).size === 4, "tutti e quattro i tipi");
      assertEqual(describeClue(clueOf("gemsFrom", ids[0], { targetId: ids[1] }), puzzle), "Ha soffiato una gemma a Bruno.");
      assert(caseMechanics(puzzle).some((m) => m.id === "gems"));
      const back = await decodePuzzleFromFragment(await encodePuzzleToFragment(puzzle));
      assert(hasGems(back.grid) && gemCells(back.grid).length === 1, "il link la porta con sé");
      assert(hasGems(resizeGrid(puzzle.grid, 5, 5)), "anche cambiando misura");
      setGems(puzzle.grid, false);
      assertEqual(mine(typeIdsFor(ids[0], puzzle)), 0);
      assertEqual(suggestClues(puzzle, pm).clues.filter((k) => k.type.startsWith("gems")).length, 0);
    },
  },
  {
    name: "gemme: un campo sbagliato è un errore",
    fn: () => {
      const { puzzle } = scene([[0, 1]]);
      assert(validatePuzzleShape(puzzle).valid);
      puzzle.grid.gems = "sì";
      assert(!validatePuzzleShape(puzzle).valid);
    },
  },
];
