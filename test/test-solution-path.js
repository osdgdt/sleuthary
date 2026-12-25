// La soluzione passo passo di un caso qualunque: una persona alla volta, ogni «non lì» dimostrato con i soli indizi che cita.
import { LESSON_IDS, loadLesson } from "../src/lessons/index.js";
import { buildLessonCase } from "../src/lessons/engine.js";
import { solutionPath } from "../src/solver/solutionPath.js";
import { entails } from "../src/solver/deductions/entails.js";
import { solutionSteps } from "../src/player/solutionWords.js";
import { walkthroughState, walkthroughSteps } from "../src/player/walkthrough.js";
import { assert, assertEqual } from "./assert.js";

// i casi minuscoli delle lezioni: uno per ogni regola speciale (anche l'idolo e il taccuino, dove gli indizi non si leggono da soli)
const cases = async () => {
  const lessons = await Promise.all(LESSON_IDS.map(loadLesson));
  return lessons.filter((l) => l.example).map((l) => ({ id: l.id, puzzle: buildLessonCase(l.example).puzzle }));
};
const cell = ([row, col]) => ({ row, col });

export const tests = [
  {
    name: "soluzione passo passo: ognuno una volta, nella sua casella, e ogni esclusione segue dagli indizi citati",
    fn: async () => {
      let ruled = 0;
      for (const { id, puzzle } of await cases()) {
        const at = new Map(puzzle.solution.placements.map((p) => [p.characterId, `${p.row},${p.col}`]));
        const { complete, steps } = solutionPath(puzzle, puzzle.solution.placements);
        assert(complete, `${id}: il racconto non è completo`);
        assertEqual(
          steps
            .map((s) => s.who)
            .sort()
            .join(),
          [...at.keys()].sort().join(),
          `${id}: tutti, una volta sola`
        );
        const facts = [];
        for (const step of steps) {
          assertEqual(step.cell.join(), at.get(step.who), `${id}: la casella è quella della soluzione`);
          const open = step.cells.map(String);
          assert(open.includes(String(step.cell)), `${id}: la casella giusta è fra quelle possibili`);
          const gone = step.ruledOut.flatMap((g) => g.cells.map(String));
          assertEqual([...gone, String(step.cell)].sort().join(" "), open.sort().join(" "), `${id}: ogni altra casella ha il suo motivo`);
          for (const { cells, clues } of step.ruledOut) {
            ruled++;
            const follows = (clueIds) =>
              entails(puzzle, { facts, clueIds, conclusion: { type: "not", characterId: step.who, cells: cells.map(cell) } });
            assertEqual(follows(clues), "yes", `${id}: ${step.who} escluso da ${cells.join(" ")} senza motivo`);
          }
          facts.push({ type: "at", characterId: step.who, cell: cell(step.cell) });
        }
      }
      assert(ruled > 5, `solo ${ruled} esclusioni provate`);
    },
  },
  {
    name: "soluzione passo passo: le pagine si possono disegnare, la mappa si riempie e alla fine c'è il colpevole",
    fn: async () => {
      for (const { id, puzzle } of await cases()) {
        const steps = solutionSteps(puzzle, solutionPath(puzzle, puzzle.solution.placements), "Anna");
        const shown = { ...puzzle, walkthrough: { steps } };
        assert(walkthroughSteps(shown), `${id}: le pagine non vanno bene per la finestra`);
        steps.forEach((step, i) => {
          assert(
            step.title && step.lines.every((l) => l.text && !/\{\w+\}|undefined/.test(l.text)),
            `${id}: parole mancanti in «${step.text}»`
          );
          assertEqual(
            walkthroughState(shown, i + 1).state.placements.size,
            Math.min(i + 1, puzzle.characters.length),
            `${id}: passo ${i + 1}`
          );
        });
        assert(steps.at(-1).text.includes("Anna"), `${id}: manca il colpevole`);
      }
    },
  },
  {
    name: "soluzione passo passo: senza tempo restano le sole posizioni, la vittima per ultima",
    fn: async () => {
      const [{ puzzle }] = await cases();
      const { complete, steps } = solutionPath(puzzle, puzzle.solution.placements, { timeMs: -1 });
      assert(!complete);
      assertEqual(steps.length, puzzle.characters.length);
      const last = steps.at(-1);
      assert(last.bare && puzzle.characters.find((c) => c.id === last.who).isVictim);
      assertEqual(solutionSteps(puzzle, { complete, steps }, null).at(-1).lines.length, 1, "solo «è in…»");
    },
  },
];
