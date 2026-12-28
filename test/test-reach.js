// Che cosa dice il solver umano di un passo del libro: ci arriva, solo per tentativi, non ci arriva (solver/deductions/reach.js).
// E i ragionamenti nuovi: ognuno, tolto lui, lascia fermo il caso che con lui si risolve.
import { reachOf } from "../src/solver/deductions/reach.js";
import { humanSolve } from "../src/solver/techniques/engine.js";
import { levelOfTechnique, SOLVER_VERSION } from "../src/solver/techniques/catalog.js";
import { buildReasoningExample } from "../src/glossary/reasoning.js";
import { solvePuzzle } from "../src/solver/solver.js";
import { assert, assertEqual } from "./assert.js";

const NEW = ["fullLines", "fullPlaces", "scenePair", "companions", "roleHolders", "roomForAll"];
const example = (id) => buildReasoningExample(id);

export const tests = [
  {
    name: "ragionamenti nuovi: sono difficili, e il caso del glossario toglie solo caselle in cui non c'è nessuna soluzione",
    fn: () => {
      assert(Number.isInteger(SOLVER_VERSION) && SOLVER_VERSION >= 2);
      for (const id of NEW) {
        assertEqual(levelOfTechnique(id), "hard", id);
        const { puzzle, step, eliminated } = example(id);
        for (const cell of eliminated) {
          const found = solvePuzzle(puzzle, { maxSolutions: 1, fixedPlacements: new Map([[step.characterId, cell]]) });
          assertEqual(found.length, 0, `${id}: la casella R${cell.row + 1} C${cell.col + 1} era possibile`);
        }
      }
    },
  },
  {
    name: "passo del libro: il solver ci arriva, e dice con quale ragionamento",
    fn: () => {
      for (const id of NEW) {
        const { puzzle, step } = example(id);
        const before = humanSolve(puzzle, { maxLevel: "hard" }).steps;
        const facts = before
          .slice(
            0,
            before.findIndex((s) => s.technique === id)
          )
          .filter((s) => s.eliminated?.length)
          .map((s) => ({ type: "not", characterId: s.characterId, cells: s.eliminated }));
        const conclusion = { type: "not", characterId: step.characterId, cells: step.eliminated };
        const said = reachOf(puzzle, { facts, conclusion });
        assertEqual(said.how, "reasoning", id);
        assertEqual(said.technique, id);
        assertEqual(reachOf(puzzle, { facts: [...facts, conclusion], conclusion }).how, "known", "già detto");
      }
    },
  },
  {
    name: "passo del libro: quello che non si può dire resta «non ci arriva», e poco tempo dà «troppo lungo»",
    fn: () => {
      const { puzzle } = example("roomForAll");
      const [anna] = puzzle.characters;
      const conclusion = { type: "not", characterId: anna.id, cells: [{ row: 3, col: 3 }] };
      assertEqual(reachOf(puzzle, { facts: [], conclusion }).how, "no");
      assertEqual(reachOf(puzzle, { facts: [], conclusion, maxWork: 1 }).how, "unknown");
    },
  },
];
