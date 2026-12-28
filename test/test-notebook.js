// Il taccuino strappato: le pagine non hanno nome, valgono se si possono dare una a testa.
import { createPuzzle, addCharacter } from "../src/model/puzzle.js";
import { resizeGrid, addZone, paintCellZone } from "../src/model/grid.js";
import { pagesOf, setNotebook, setForged } from "../src/model/notebook.js";
import { buildPredicates, notebookOwners } from "../src/solver/predicates/index.js";
import { matchPages } from "../src/solver/predicates/notebook.js";
import { solvePuzzle } from "../src/solver/solver.js";
import { resolveWitnessClues } from "../src/solver/hintExplain.js";
import { clueOwnerLabel } from "../src/solver/hintMessages.js";
import { resolveCharacterTargetCells } from "../src/solver/hoverTargets.js";
import { caseMechanics } from "../src/player/caseMechanics.js";
import { describeClue } from "../src/model/clueTypes.js";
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
    name: "taccuino: l'ordine delle pagine non segue mai quello delle persone, ed è lo stesso su ogni dispositivo",
    fn: () => {
      const firsts = new Set();
      for (let seed = 0; seed < 300; seed++) {
        const puzzle = createPuzzle("Prova");
        setNotebook(puzzle.grid, true);
        const count = 4 + (seed % 4);
        // the ids as the campaigns have them: k1, k2, k3… written in the order of the people
        const owners = Array.from({ length: count }, (_, i) => addCharacter(puzzle, `P${i}`, "person1", false).id);
        const params = (i) => ({ axis: "row", parity: "index", index: ((seed + i) % 9) + 1 });
        puzzle.clues = owners.map((id, i) => ({ id: `k${i + 1}`, type: "inRowOrCol", characterId: id, params: params(i), negate: false }));
        const places = pagesOf(puzzle).map((clue) => owners.indexOf(clue.characterId));
        assertEqual([...places].sort().join(), owners.map((_, i) => i).join(), "tutte, una volta sola");
        assert(places.filter((place, i) => place === i).length <= 1, `seme ${seed}: ${places}`);
        assert(places.filter((place, i) => place === count - 1 - i).length <= 1, `seme ${seed}, al contrario: ${places}`);
        assertEqual(pagesOf(structuredClone(puzzle)).map((c) => c.id).join(), pagesOf(puzzle).map((c) => c.id).join()); // prettier-ignore
        firsts.add(places[0]);
      }
      assert(firsts.size > 4, "la prima pagina non è sempre della stessa persona");
      const { puzzle } = scene();
      puzzle.grid.pagesInOrder = true;
      assertEqual(pagesOf(puzzle).map((c) => c.id).join(), "c1,c2,c3", "le lezioni le tengono in ordine"); // prettier-ignore
    },
  },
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
  {
    name: "taccuino: la ricerca dedicata trova le stesse soluzioni di una prova di tutte le disposizioni",
    fn: () => {
      const { puzzle, ids } = scene();
      const [a, b] = ids;
      const towards = (characterId, id, direction) => ({
        id,
        characterId,
        type: "orClue",
        params: {
          joiner: "and",
          a: { type: "directionDistance", params: { direction, targetId: a } },
          b: { type: "inCorner", params: {}, negate: true },
        },
        negate: false,
      });
      const cases = [puzzle.clues, [puzzle.clues[0], towards(b, "c2", "south"), puzzle.clues[2]], [towards(b, "c1", "north")]];
      const key = (places) => ids.map((id) => `${places.get(id).row}${places.get(id).col}`).join();
      for (const clues of cases) {
        const variant = { ...puzzle, clues };
        const rules = buildPredicates(variant);
        const expected = [];
        const walk = (map, used) => {
          if (map.size === ids.length) {
            if (rules.every(({ predicate }) => predicate(map, true) !== false)) expected.push(key(map));
            return;
          }
          const row = map.size;
          for (let col = 0; col < 4; col++)
            if (!used.has(col)) walk(new Map(map).set(ids[order[row]], { row, col }), new Set([...used, col]));
        };
        let order = [];
        for (const first of [0, 1, 2, 3])
          for (const second of [0, 1, 2, 3])
            for (const third of [0, 1, 2, 3]) {
              const fourth = 6 - first - second - third;
              if (new Set([first, second, third, fourth]).size !== 4) continue;
              order = [first, second, third, fourth];
              walk(new Map(), new Set());
            }
        const found = solvePuzzle(variant, { maxSolutions: Infinity }).map((s) => key(new Map(s.map((p) => [p.characterId, p]))));
        assertEqual(found.sort().join(" "), expected.sort().join(" "));
      }
    },
  },
  {
    name: "pagina falsificata: l'assassino è chi ha scritto la pagina tutta falsa, anche per la ricerca e a mappa incompleta",
    fn: async () => {
      const { puzzle, ids } = scene();
      setForged(puzzle.grid, true);
      const studio = puzzle.grid.zones[0].id;
      const cucina = addZone(puzzle.grid, "Cucina", "#ddd").id;
      for (let r = 2; r < 4; r++) for (let c = 0; c < 4; c++) paintCellZone(puzzle.grid, r, c, cucina);
      assert(studio !== cucina);
      const [a, b, c] = ids;
      const page = (id, characterId, type, params, negate = false) => ({ id, characterId, type, params, negate });
      const both = (id, characterId, first, second) => page(id, characterId, "orClue", { joiner: "and", a: first, b: second });
      const cases = [
        puzzle.clues,
        [
          puzzle.clues[0],
          both(
            "c2",
            b,
            { type: "directionDistance", params: { direction: "south", targetId: a } },
            { type: "inCorner", params: {}, negate: true }
          ),
          page("c3", c, "inRoom", { zoneId: cucina }),
        ],
        [page("c1", a, "inCorner", {}), page("c2", b, "nextToWall", {}, true), page("c3", c, "inRoom", { zoneId: studio })],
      ];
      const key = (places) => ids.map((id) => `${places.get(id).row}${places.get(id).col}`).join();
      let seen = 0;
      for (const clues of cases) {
        const variant = { ...puzzle, clues };
        const rules = buildPredicates(variant);
        const expected = [];
        const orders = [0, 1, 2, 3].flatMap((x) => [0, 1, 2, 3].flatMap((y) => [0, 1, 2, 3].flatMap((z) => [[x, y, z, 6 - x - y - z]])));
        for (const rows of orders.filter((o) => new Set(o).size === 4 && o[3] >= 0 && o[3] < 4))
          for (const cols of orders.filter((o) => new Set(o).size === 4 && o[3] >= 0 && o[3] < 4)) {
            const map = at(
              ids,
              rows.map((row, i) => [row, cols[i]])
            );
            if (!rules.every(({ predicate }) => predicate(map, true) !== false)) continue;
            expected.push(key(map));
            // no part of a right board may be ruled out
            for (let mask = 0; mask < 16; mask++) {
              const some = new Map([...map].filter((_, i) => mask & (1 << i)));
              assert(rules.every(({ predicate }) => predicate(some, false) !== false));
            }
            const shared = notebookOwners(variant, map);
            assert(shared.forged >= 0);
            const room = (id) => (map.get(id).row < 2 ? studio : cucina);
            assertEqual(room(ids[shared.owners[shared.forged]]), room(ids[3]));
          }
        const found = solvePuzzle(variant, { maxSolutions: Infinity }).map((s) => key(new Map(s.map((p) => [p.characterId, p]))));
        assertEqual(found.sort().join(" "), expected.sort().join(" "));
        seen += expected.length;
      }
      assert(seen > 0);
      puzzle.solution = { placements: [] };
      const back = await decodePuzzleFromFragment(await encodePuzzleToFragment(puzzle));
      assertEqual(back.grid.forged, true);
      assert(resizeGrid(puzzle.grid, 5, 5).forged);
      assertEqual(caseMechanics(puzzle).find((m) => m.id === "notebook").lines.length, 6);
    },
  },
  {
    name: "taccuino: una pagina con tre frasi si legge senza parentesi",
    fn: () => {
      const { puzzle, ids } = scene();
      const part = (type, params, negate = false) => ({ type, params, negate });
      const both = (a, b) => part("orClue", { joiner: "and", a, b });
      const text = describeClue(
        {
          id: "p",
          characterId: ids[0],
          negate: false,
          ...both(part("inCorner", {}), both(part("nextToWall", {}, true), part("inCorner", {}, true))),
        },
        puzzle
      );
      assert(!text.includes("("), text);
      // un «oppure» dentro resta fra parentesi
      const or = describeClue(
        {
          id: "p",
          characterId: ids[0],
          negate: false,
          ...both(part("inCorner", {}), part("orClue", { a: part("nextToWall", {}), b: part("inCorner", {}) })),
        },
        puzzle
      );
      assert(or.includes("("), or);
    },
  },
  {
    name: "taccuino: suggerimenti ed evidenziazioni non dicono di chi è una pagina",
    fn: () => {
      const { puzzle, ids } = scene();
      assertEqual(resolveWitnessClues(puzzle, ["c1"])[0].ownerName, null);
      assert(!clueOwnerLabel(puzzle, puzzle.clues[0]).startsWith("A:"));
      assertEqual(resolveCharacterTargetCells(puzzle, ids[0], new Map()).length, 0);
    },
  },
];
