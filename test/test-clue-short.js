import { partsOf, shortMeaning, SHORT_TYPES } from "../src/player/clueShort.js";
import { exampleLike } from "../src/player/clueExample.js";
import { caseEntries } from "../src/player/caseGlossary.js";
import { ENTRIES, buildExample, exampleSentence } from "../src/glossary/examples.js";
import { CLUE_TYPES, describeClue } from "../src/model/clueTypes.js";
import { setSectors } from "../src/model/sectors.js";
import { buildPredicate } from "../src/solver/predicates/index.js";
import { buildTutorialCase } from "../src/tutorial/tutorialCase.js";
import { assert, assertEqual } from "./assert.js";

const scene = () => {
  const { puzzle } = buildTutorialCase();
  const [a, b] = puzzle.characters;
  const clue = (type, params, negate = false) => ({ id: "x", characterId: a.id, type, params, negate });
  return { puzzle, a, b, clue };
};
const tower = () => {
  const made = scene();
  setSectors(made.puzzle.grid, [2, made.puzzle.grid.size.rows - 2], ["Sopra", "Sotto"], "row");
  return made;
};

export const tests = [
  {
    name: "riquadro: la spiegazione breve segue direzione, distanza e «non»",
    fn: () => {
      const { puzzle, b, clue } = scene();
      const say = (params, negate) => shortMeaning(clue("directionDistance", { targetId: b.id, ...params }, negate), puzzle).text;
      assertEqual(say({ direction: "south" }), `Sta più in basso di ${b.name}, a qualunque distanza e in qualunque colonna.`);
      assertEqual(say({ direction: "north", distance: 1 }), `Sta nella riga subito sopra quella di ${b.name}, in qualunque colonna.`);
      assertEqual(say({ direction: "east", distance: 2 }), `Sta 2 colonne più a destra di ${b.name}, in qualunque riga.`);
      assertEqual(say({ direction: "west" }, true), `Sta sulla stessa colonna di ${b.name} o più a destra.`);
    },
  },
  {
    name: "riquadro: ogni spiegazione breve è di un tipo di indizio vero, e dice qualcosa sugli esempi del glossario",
    fn: () => {
      for (const type of SHORT_TYPES) {
        assert(CLUE_TYPES[type], `tipo sconosciuto ${type}`);
        const said = ENTRIES.filter((e) => e.type === type).map((e) => {
          const built = buildExample(e);
          return shortMeaning(built.clue, built.puzzle);
        });
        assert(said.some((s) => s?.text) || type === "inOwnRoom", `nessuna spiegazione per ${type}`);
        for (const s of said) if (s) assert(!/undefined|null|\?|\{/.test(s.text + (s.note ?? "")), s.text);
      }
    },
  },
  {
    name: "riquadro: l'esempio somiglia all'indizio (direzione, distanza, «non»)",
    fn: () => {
      const { puzzle, b, clue } = scene();
      const example = (c) => exampleSentence(exampleLike(c, puzzle, caseEntries({ ...puzzle, clues: [c] })[0]).built);
      assertEqual(example(clue("directionDistance", { direction: "south", targetId: b.id })), "Anna: È a sud di Bruno.");
      assertEqual(
        example(clue("directionDistance", { direction: "west", distance: 4, targetId: b.id })),
        "Anna: È a 4 colonne a ovest di Bruno."
      );
      assertEqual(example(clue("inRowOrCol", { axis: "col", parity: "index", index: 2 }, true)), "Anna: Non si trova nella colonna 2.");
    },
  },
  {
    name: "riquadro: la pagina strappata si spiega una frase alla volta, senza dire di chi è",
    fn: () => {
      const { puzzle, a, b } = scene();
      puzzle.grid.notebook = true;
      const next = { type: "directionDistance", params: { direction: "east", targetId: b.id } };
      const count = { type: "inOwnRoom", params: { who: "count", count: 1, property: "male" } };
      const page = {
        id: "p",
        characterId: a.id,
        type: "orClue",
        params: { joiner: "and", a: { type: "orClue", params: { joiner: "and", a: next, b: count } }, b: next },
      };
      const parts = partsOf(page);
      assertEqual(parts.length, 3);
      for (const part of parts) {
        const { text, note } = shortMeaning(part, puzzle);
        assert(!`${text} ${note}`.includes(a.name), `il nome di chi scrive: ${text} ${note}`);
      }
      assertEqual(partsOf({ ...page, params: { ...page.params, joiner: "or" } }).length, 1, "«oppure» resta intero");
    },
  },
  {
    name: "grattacielo: le direzioni dicono «sullo stesso piano», come vuole il solver",
    fn: () => {
      const { puzzle, a, b, clue } = tower();
      const south = clue("directionDistance", { direction: "south", targetId: b.id });
      assert(describeClue(south, puzzle).endsWith(", sullo stesso piano."), describeClue(south, puzzle));
      assert(/, oppure (è|era) su un altro piano\.$/.test(describeClue({ ...south, negate: true }, puzzle)), "negato");
      const at = (ra, rb) =>
        new Map([
          [a.id, { row: ra, col: 0 }],
          [b.id, { row: rb, col: 1 }],
        ]);
      assertEqual(buildPredicate(south, puzzle)(at(1, 0), true), true, "stesso piano");
      assertEqual(buildPredicate(south, puzzle)(at(3, 0), true), false, "un altro piano");
      assertEqual(buildPredicate({ ...south, negate: true }, puzzle)(at(3, 0), true), true, "negato, un altro piano");
      const column = clue("peopleCount", { count: 1, axis: "col", index: 1 });
      assert(describeClue(column, puzzle).endsWith(", contando tutti i piani."), describeClue(column, puzzle));
      const flat = scene();
      assert(
        !describeClue(flat.clue("directionDistance", { direction: "south", targetId: flat.b.id }), flat.puzzle).includes("piano"),
        "senza piani"
      );
    },
  },
  {
    name: "indizi: nessuna frase con due «non» di fila, anche con lo zero negato",
    fn: () => {
      for (const entry of ENTRIES.filter((e) => e.type)) {
        const { clue, puzzle } = buildExample(entry);
        for (const count of [undefined, 0, 1, 2]) {
          const params = count === undefined ? clue.params : { ...clue.params, count };
          const text = describeClue({ ...clue, params, negate: true }, puzzle);
          assert(!/non non/i.test(text), `${entry.id}: ${text}`);
        }
      }
    },
  },
];
