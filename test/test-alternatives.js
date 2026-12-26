// Un indizio fatto di tante alternative («in A con lui in B, oppure in C con lui in D…») si dice con una frase sola quando è la
// stessa cosa ripetuta per ogni stanza, riga o oggetto; il solver continua a leggere le alternative.
import { addCharacter, createPuzzle } from "../src/model/puzzle.js";
import { addZone, paintCellZone, resizeGrid } from "../src/model/grid.js";
import { describeClue } from "../src/model/clueTypes.js";
import { hardToRead } from "../src/model/clueText.js";
import { assert, assertEqual } from "./assert.js";

function scene(names) {
  const puzzle = createPuzzle("Prova");
  puzzle.grid = resizeGrid(puzzle.grid, 4, 6);
  const zones = names.map((name) => addZone(puzzle.grid, name, "#cde"));
  zones.forEach((zone, i) => [0, 1, 2, 3].forEach((row) => paintCellZone(puzzle.grid, row, i, zone.id)));
  const [v, anna, bruno] = [
    ["Vera", true],
    ["Anna", false],
    ["Bruno", false],
  ].map(([name, victim]) => addCharacter(puzzle, name, "person1", victim));
  anna.gender = "female";
  puzzle.tense = "past";
  return { puzzle, zones, v, anna, bruno };
}
const any = (type, parts) => parts.reduce((a, b) => ({ type, params: { joiner: "or", a, b } }));
const both = (type, a, b) => ({ type, params: { joiner: "and", a, b } });

export const tests = [
  {
    name: "alternative: due isole gemelle in una frase, qualunque sia il numero di stanze",
    fn: () => {
      const { puzzle, zones, anna, bruno } = scene(["Bosco nord", "Bosco sud", "Molo nord", "Molo sud", "Baia nord", "Baia sud"]);
      const pairs = [0, 2, 4].map((i) => ({
        type: "splitRooms",
        params: { targetId: bruno.id, zoneId: [zones[i].id], otherZoneId: [zones[i + 1].id] },
      }));
      const text = describeClue({ characterId: anna.id, ...any("orClue", pairs) }, puzzle);
      assertEqual(text, "Lei e Bruno erano in due stanze con lo stesso nome, una «nord» e l'altra «sud»: Bosco, Molo o Baia.");
      assert(!hardToRead(text));
    },
  },
  {
    name: "alternative: la stessa stanza per due persone",
    fn: () => {
      const { puzzle, zones, anna, bruno } = scene(["Erbe", "Armi", "Pesce"]);
      const of = (id, customClue) => ({ type: "someoneOfSet", params: { personIds: [id], customClue } });
      const parts = zones.map(({ id }) =>
        both(
          "orGeneral",
          of(anna.id, { type: "inRoom", params: { zoneId: id } }),
          of(bruno.id, { type: "adjacent", params: { targetId: id } })
        )
      );
      assertEqual(
        describeClue({ characterId: null, ...any("orGeneral", parts) }, puzzle),
        "Anna si trovava in uno di questi posti, e inoltre Bruno era accanto allo stesso posto (Erbe, Armi, Pesce)."
      );
    },
  },
  {
    name: "alternative: «nessuno in A, oppure nessuno in B» e «l'unica persona in A, oppure in B» non si accorciano (direbbero altro)",
    fn: () => {
      const { puzzle, zones, anna } = scene(["Erbe", "Armi"]);
      const nobody = zones.map(({ id }) => ({
        type: "peopleCount",
        params: { countCompare: "exactly", count: 0, axis: "room", zoneId: id },
      }));
      const only = zones.map(({ id }) => ({ type: "inRoom", params: { zoneId: id, count: 1 } }));
      for (const [id, clue] of [
        [null, any("orGeneral", nobody)],
        [anna.id, any("orClue", only)],
      ]) {
        const text = describeClue({ characterId: id, ...clue }, puzzle);
        assert(text.includes(", oppure "), text);
      }
    },
  },
  {
    name: "alternative: righe, colonne e oggetti diventano un elenco; «almeno due di queste»",
    fn: () => {
      const { puzzle, anna } = scene(["Erbe", "Armi"]);
      const say = (clue) => describeClue({ characterId: anna.id, ...clue }, puzzle);
      const col = (index) => ({ type: "inRowOrCol", params: { axis: "col", parity: "index", index } });
      const near = (type) => ({ type: "adjacent", params: { targetId: `objtype:${type}` } });
      assertEqual(say(any("orClue", [1, 5, 6].map(col))), "Si trovava nella colonna 1, 5 o 6.");
      assertEqual(say(any("orClue", ["horse", "pig", "cow"].map(near))), "Era accanto a un cavallo, un maiale o una mucca.");
      const empty = (index) => ({ type: "peopleCount", params: { countCompare: "exactly", count: 0, axis: "row", index } });
      const pairs = [
        [1, 2],
        [1, 3],
        [2, 3],
      ].map(([a, b]) => both("orGeneral", empty(a), empty(b)));
      assert(describeClue({ characterId: null, ...any("orGeneral", pairs) }, puzzle).startsWith("Almeno 2 di queste cose erano vere: "));
    },
  },
  {
    name: "alternative: cose davvero diverse restano un elenco, e il controllo le segnala",
    fn: () => {
      const { puzzle, zones, anna } = scene(["Erbe", "Armi"]);
      const parts = [
        { type: "inRoom", params: { zoneId: zones[0].id } },
        { type: "adjacent", params: { targetId: "objtype:rock" } },
        { type: "inCorner", params: { scope: "map" } },
      ];
      const text = describeClue({ characterId: anna.id, ...any("orClue", parts) }, puzzle);
      assert(text.startsWith("Almeno una di queste cose era vera: (1)"), text);
      assert(hardToRead(text));
    },
  },
];
