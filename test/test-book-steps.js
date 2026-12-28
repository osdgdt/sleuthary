// I passaggi copiati dal libro: i fatti, i gruppi, il controllo, la soluzione mostrata in gioco (model/bookSteps.js).
import {
  addFact,
  addGroup,
  bookFromWalkthrough,
  bookProgress,
  domainsAfter,
  domainsAt,
  emptyBook,
  onlyIn,
  removeFact,
  removeGroup,
  setGroupText,
  standableCells,
} from "../src/model/bookSteps.js";
import { deductionsProblems } from "../src/model/deductions.js";
import { entails } from "../src/solver/deductions/entails.js";
import { verifyDeductions } from "../src/solver/deductions/verify.js";
import { describeDeductions } from "../src/solver/deductions/describe.js";
import { cellsOfClue } from "../src/solver/deductions/clueCells.js";
import { factHolds } from "../src/solver/deductions/holds.js";
import { bookWalkthrough } from "../src/player/bookSolution.js";
import { walkthroughState, walkthroughSteps } from "../src/player/walkthrough.js";
import { encodePuzzleToFragment, decodePuzzleFromFragment, isShareLinkSupported } from "../src/storage/shareLink.js";
import { addCharacter, addClue, createPuzzle, setSolutionPlacement } from "../src/model/puzzle.js";
import { addZone, paintCellZone, resizeGrid } from "../src/model/grid.js";
import { assert, assertEqual } from "./assert.js";

// 3x3, una stanza per riga; soluzione: Anna R1C1, Bruno R2C2, la vittima R3C3 (le regole della vittima qui non contano).
function world() {
  const puzzle = createPuzzle("Piccolo");
  puzzle.grid = resizeGrid(puzzle.grid, 3, 3);
  const rooms = ["Nord", "Centro", "Sud"].map((name) => addZone(puzzle.grid, name, "#cccccc"));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) paintCellZone(puzzle.grid, r, c, rooms[r < 2 ? 0 : 2].id);
  paintCellZone(puzzle.grid, 1, 1, rooms[2].id);
  const anna = addCharacter(puzzle, "Anna", "person1", false);
  const bruno = addCharacter(puzzle, "Bruno", "person2", false);
  const vera = addCharacter(puzzle, "Vera", "person1", true);
  const row = (who, index) => addClue(puzzle, who.id, "inRowOrCol", { axis: "row", index });
  row(anna, 1);
  row(bruno, 2);
  addClue(puzzle, anna.id, "inRowOrCol", { axis: "col", index: 1 });
  addClue(puzzle, bruno.id, "inRowOrCol", { axis: "col", index: 2 });
  [anna, bruno, vera].forEach((c, i) => setSolutionPlacement(puzzle, c.id, i, i));
  return { puzzle, anna: anna.id, bruno: bruno.id, vera: vera.id };
}
const cell = (row, col) => ({ row, col });
const inColumn = (characterId, index, negate) => ({
  type: "clue",
  clue: { characterId, type: "inRowOrCol", params: { axis: "col", index }, ...(negate ? { negate: true } : {}) },
});

export const tests = [
  {
    name: "passaggi del libro: fatti e gruppi in ordine, anche riaprendo un passo; togliere un fatto lo toglie da chi lo cita",
    fn: () => {
      const { puzzle, anna, bruno } = world();
      const book = emptyBook();
      addFact(book, addGroup(book), { type: "not", characterId: anna, cells: [cell(2, 2)] });
      const later = addFact(book, addGroup(book), { type: "at", characterId: bruno, cell: cell(1, 1) });
      const early = addFact(book, 0, { type: "empty", cells: [cell(0, 2)] });
      assertEqual(book.steps.map((s) => s.id).join(), [1, early.id, later.id].join(), "il fatto aggiunto al passo 1 sta nel passo 1");
      assertEqual(deductionsProblems({ ...puzzle, deductions: book }).join(), "");
      later.premises.steps = [1, early.id];
      removeFact(book, early.id);
      assertEqual(later.premises.steps.join(), "1");
      setGroupText(book, 1, "  Bruno al centro. ");
      assertEqual(book.groups[1].text, "Bruno al centro.");
      removeGroup(book, 0);
      assertEqual(JSON.stringify([book.steps.length, book.groups.length, later.premises.steps]), "[1,1,[]]");
    },
  },
  {
    name: "passaggi del libro: i fatti nuovi valgono solo nella versione 2, e i gruppi devono tornare coi passi",
    fn: () => {
      const { puzzle } = world();
      const step = { id: 1, rule: "libera", premises: { clues: [], steps: [] }, conclusion: { type: "empty", cells: [cell(0, 2)] } };
      const problems = (deductions) => deductionsProblems({ ...puzzle, deductions }).length;
      assert(problems({ version: 1, source: "autore", steps: [step] }) > 0);
      assertEqual(problems({ version: 2, source: "libro", steps: [step], groups: [{ steps: [1] }] }), 0);
      assert(problems({ version: 2, source: "libro", steps: [step], groups: [] }) > 0);
      assert(problems({ version: 2, source: "libro", steps: [step] }) > 0);
      const strange = { ...step, conclusion: { type: "clue", clue: { characterId: "nessuno", type: "inCorner", params: {} } } };
      assert(problems({ version: 2, source: "libro", steps: [strange], groups: [{ steps: [1] }] }) > 0);
    },
  },
  {
    name: "passaggi del libro: «nessuno qui» e un fatto detto come un indizio si controllano, da premesse e da conclusioni",
    fn: () => {
      const { puzzle, anna, bruno } = world();
      const all = puzzle.clues.map((c) => c.id);
      const ask = (conclusion, clueIds = all, facts = []) => entails(puzzle, { facts, clueIds, conclusion });
      assertEqual(ask({ type: "empty", cells: [cell(0, 1), cell(0, 2)] }), "yes", "nella riga 1 c'è già Anna, in C1");
      assertEqual(ask({ type: "empty", cells: [cell(0, 0)] }), "no");
      assertEqual(ask({ type: "empty", cells: [cell(0, 1)] }, []), "no", "senza indizi non segue");
      assertEqual(ask(inColumn(bruno, 2)), "yes");
      assertEqual(ask(inColumn(bruno, 1)), "no");
      assertEqual(ask(inColumn(bruno, 1, true)), "yes", "il contrario");
      const rowOnly = [puzzle.clues[0].id];
      assertEqual(ask({ type: "at", characterId: anna, cell: cell(0, 0) }, rowOnly), "no");
      assertEqual(ask({ type: "at", characterId: anna, cell: cell(0, 0) }, rowOnly, [inColumn(anna, 1)]), "yes", "un fatto fa da premessa");
      const empty = { type: "empty", cells: [cell(0, 1), cell(0, 2)] };
      assertEqual(ask({ type: "at", characterId: anna, cell: cell(0, 0) }, rowOnly, [empty]), "yes");
    },
  },
  {
    name: "passaggi del libro: un fatto falso nella soluzione si riconosce subito",
    fn: () => {
      const { puzzle, anna, bruno } = world();
      assertEqual(factHolds(puzzle, { type: "at", characterId: anna, cell: cell(0, 0) }), true);
      assertEqual(factHolds(puzzle, { type: "not", characterId: anna, cells: [cell(0, 0)] }), false);
      assertEqual(factHolds(puzzle, { type: "empty", cells: [cell(0, 1), cell(1, 1)] }), false);
      assertEqual(factHolds(puzzle, inColumn(bruno, 2)), true);
      assertEqual(factHolds(puzzle, inColumn(bruno, 3)), false);
      assertEqual(factHolds({ ...puzzle, solution: { placements: [] } }, inColumn(bruno, 2)), undefined);
    },
  },
  {
    name: "passaggi del libro: «solo qui» toglie il resto, o piazza se la casella è una; se non dice niente di nuovo non si scrive",
    fn: () => {
      const { puzzle, anna } = world();
      const free = domainsAfter(puzzle, emptyBook());
      assertEqual(onlyIn(puzzle, free, anna, [cell(0, 0)]).type, "at");
      const two = onlyIn(puzzle, free, anna, [cell(0, 0), cell(0, 1)]);
      assertEqual([two.type, two.cells.length].join(), "not,7");
      const book = emptyBook();
      addFact(book, addGroup(book), two);
      assertEqual(onlyIn(puzzle, domainsAfter(puzzle, book), anna, [cell(0, 0), cell(0, 1)]), null);
    },
  },
  {
    name: "passaggi del libro: dalla soluzione già scritta ai passi e ritorno in gioco, con le parole dell'autore o del sito",
    fn: () => {
      const { puzzle, anna, bruno, vera } = world();
      const walkthrough = {
        steps: [
          { text: "Anna è in alto.", maybe: [{ who: anna, cells: [[0, 0], [0, 1]] }], exclude: [{ who: null, cells: [[0, 2]] }] }, // prettier-ignore
          { text: "Tutti a posto.", place: [anna, bruno, vera] },
        ],
      };
      const book = bookFromWalkthrough(puzzle, walkthrough);
      assertEqual(deductionsProblems({ ...puzzle, deductions: book }).join(), "");
      assertEqual(bookProgress(puzzle, book), "done");
      assertEqual(bookProgress(puzzle, emptyBook()), "todo");
      for (const step of book.steps) step.premises.clues = puzzle.clues.map((c) => c.id);
      const verdict = verifyDeductions(puzzle, book);
      assert(verdict.complete && verdict.matchesSolution);
      delete book.groups[0].text;
      const told = { ...puzzle, walkthrough: bookWalkthrough(puzzle, book) };
      assertEqual(walkthroughSteps(told).length, 2);
      assert(told.walkthrough.steps[0].text.includes("Anna può stare solo in R1 C1 o R1 C2"), told.walkthrough.steps[0].text);
      assertEqual(told.walkthrough.steps[1].text, "Tutti a posto.");
      const first = walkthroughState(told, 1).state;
      assert(first.xMarks.has("0,2") && first.candidates.get("0,1").has(anna));
      assertEqual(walkthroughState(told, 2).state.placements.size, 3);
    },
  },
  {
    name: "passaggi del libro: le frasi non elencano troppi indizi né caselle, e tacciono finché le premesse non si sanno",
    fn: () => {
      const { puzzle, anna } = world();
      const book = emptyBook();
      const step = addFact(book, addGroup(book), { type: "not", characterId: anna, cells: [cell(1, 0), cell(1, 1), cell(2, 2)] });
      step.premises.clues = puzzle.clues.map((c) => c.id);
      const say = (options) => describeDeductions(puzzle, book, options)[0].text;
      assert(say({}).includes("R2 C1") && say({}).includes("Bruno"));
      const short = say({ maxCells: 2, maxClues: 2 });
      assert(short.includes("3 caselle") && short.includes("da 4 indizi"), short);
      assertEqual(say({ maxCells: 2, quiet: new Set([step.id]) }), "Anna non è in 3 caselle.");
    },
  },
  {
    name: "passaggi del libro: righe, colonne e stanze intere si dicono per nome, le altre caselle una per una",
    fn: () => {
      const { puzzle, anna } = world();
      const all = standableCells(puzzle.grid);
      const say = (keep) => {
        const book = emptyBook();
        addFact(book, addGroup(book), { type: "not", characterId: anna, cells: all.filter((c) => !keep(c)) });
        return describeDeductions(puzzle, book, { areas: true, quiet: new Set([1]) })[0].text;
      };
      assertEqual(
        say((c) => c.row === 1),
        "Anna può stare solo in riga 2."
      );
      assertEqual(
        say((c) => c.col === 0),
        "Anna può stare solo in colonna 1."
      );
      const zoneOf = (c) => puzzle.grid.cells[c.row][c.col].zoneId;
      const [north, , south] = puzzle.grid.zones;
      assertEqual(
        say((c) => zoneOf(c) === south.id),
        "Anna può stare solo in «Sud»."
      );
      assertEqual(
        say((c) => zoneOf(c) === north.id),
        "Anna non è in «Sud».",
        "si dicono le caselle che sono di meno"
      );
      assert(/R\d C\d/.test(say((c) => c.row === c.col)), "caselle sparse");
    },
  },
  {
    name: "passaggi del libro: un passo nuovo si infila prima di un altro, e una casella guardata è quella di quel momento",
    fn: () => {
      const { puzzle, anna } = world();
      const book = emptyBook();
      const last = addFact(book, addGroup(book), { type: "at", characterId: anna, cell: cell(0, 0) });
      const first = addFact(book, addGroup(book, 0), { type: "not", characterId: anna, cells: [cell(1, 1)] });
      assertEqual(book.steps.map((s) => s.id).join(), `${first.id},${last.id}`);
      assertEqual(last.premises.steps.includes(last.id), false);
      assertEqual(domainsAt(puzzle, book, last.id).get(anna).size, 1);
      assert(domainsAt(puzzle, book, first.id).get(anna).size > 1);
      assertEqual(deductionsProblems({ ...puzzle, deductions: book }).join("; "), "");
    },
  },
  {
    name: "passaggi del libro: le caselle di un indizio da solo tengono sempre quella giusta, e quelle che dice una riga sono la riga",
    fn: () => {
      const { puzzle } = world();
      const at = new Map(puzzle.solution.placements.map((p) => [p.characterId, p]));
      for (const clue of puzzle.clues) {
        const cells = cellsOfClue(puzzle, clue);
        if (!clue.characterId) {
          assertEqual(cells, null);
          continue;
        }
        const { row, col } = at.get(clue.characterId);
        assert(
          cells.some((c) => c.row === row && c.col === col),
          clue.type
        );
        if (clue.type === "inRowOrCol" && clue.params.axis === "row") assert(cells.every((c) => c.row === clue.params.index - 1));
      }
    },
  },
  {
    name: "passaggi del libro: un caso condiviso con un link non porta le frasi del libro",
    fn: async () => {
      if (!isShareLinkSupported()) return;
      const { puzzle } = world();
      const shared = await decodePuzzleFromFragment(await encodePuzzleToFragment({ ...puzzle, walkthrough: { steps: [{ text: "x" }] } }));
      assertEqual(shared.walkthrough, undefined);
      assertEqual(shared.title, "Piccolo");
    },
  },
];
