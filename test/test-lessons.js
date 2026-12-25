// The lessons (src/lessons/): what they show is worked out by the game's own judge, so here one checks what the author wrote by
// hand: that every little case has one solution, that each step tells something, that the words and the cells agree.
import { loadLesson, lessonsFor, LESSON_IDS } from "../src/lessons/index.js";
import { arrangements, buildLessonCase, solveLesson } from "../src/lessons/engine.js";
import { buildExample, evaluateCells } from "../src/glossary/examples.js";
import { walkthroughSteps, walkthroughState } from "../src/player/walkthrough.js";
import { solvePuzzle } from "../src/solver/solver.js";
import { validatePuzzleShape } from "../src/model/puzzle.js";
import { describeClue } from "../src/model/clueTypes.js";
import { buildTutorialCase } from "../src/tutorial/tutorialCase.js";
import { cellName } from "../src/model/cellName.js";
import { assert, assertEqual } from "./assert.js";

const lessons = await Promise.all(LESSON_IDS.map(loadLesson));
const withCase = lessons.filter((l) => l.example);
const idOf = (built, key) => built.characters[key].id;

export const tests = [
  {
    name: "lezioni: ogni meccanica speciale ha la sua, con un esempio risolto",
    fn: () => {
      for (const id of [
        "rings",
        "idol",
        "clay",
        "lights",
        "notebook",
        "forged",
        "mate",
        "floors",
        "train",
        "tides",
        "seals",
        "theft",
        "gems",
      ])
        assert(
          withCase.some((l) => l.id === id),
          `manca la lezione ${id}`
        );
      for (const l of lessons) assert(l.title() && l.pages.length > 0, `${l.id}: vuota`);
    },
  },
  {
    name: "lezioni: ogni esempio è un caso valido con una sola soluzione, quella scritta",
    fn: () => {
      for (const { id, example } of withCase) {
        const built = buildLessonCase(example);
        const shape = validatePuzzleShape(built.puzzle);
        assert(shape.valid, `${id}: ${shape.errors.join(" ")}`);
        const solutions = solvePuzzle(built.puzzle, { maxSolutions: 3 });
        assertEqual(solutions.length, 1, `${id}: soluzioni`);
        for (const [key, [row, col]] of Object.entries(example.solution)) {
          const at = solutions[0].find((p) => p.characterId === idOf(built, key));
          assert(at.row === row && at.col === col, `${id}: ${key} non è dove dice la soluzione`);
        }
      }
    },
  },
  {
    name: "lezioni: i passi arrivano alla soluzione usando tutti gli indizi, e non tolgono mai il posto giusto",
    fn: () => {
      for (const { id, example } of withCase) {
        const solved = solveLesson(example);
        assertEqual(solved.left.length, 1, `${id}: alla fine resta una sola possibilità`);
        const used = new Set(example.steps.flatMap((s) => s.uses.filter(Number.isInteger)));
        assertEqual(used.size, example.clues.length, `${id}: indizi mai usati`);
        assertEqual(solved.placed.size, Object.keys(example.solution).length, `${id}: qualcuno non viene mai piazzato`);
        solved.steps.forEach((step, i) => {
          for (const [key, cells] of Object.entries(step.where)) {
            const [row, col] = example.solution[key];
            assert(
              cells.some((c) => c.row === row && c.col === col),
              `${id}, passo ${i + 1}: ${key} perde la sua casella`
            );
          }
          assert(!/\{\w+\}/.test(step.text), `${id}, passo ${i + 1}: segnaposto rimasto in «${step.text}»`);
        });
        if (example.idolAt) {
          const { idol } = solved.left[0];
          assert(idol.row === example.idolAt[0] && idol.col === example.idolAt[1], `${id}: l'Idolo è altrove`);
        }
        const steps = walkthroughSteps(solved.puzzle);
        assert(steps, `${id}: i passi non si possono mostrare`);
        const { state } = walkthroughState(solved.puzzle, steps.length);
        assertEqual(state.placements.size, solved.puzzle.characters.length, `${id}: tabellone finale`);
      }
    },
  },
  {
    name: "lezioni: un indizio segnato FALSO è falso davvero, gli altri sono veri",
    fn: () => {
      for (const { id, example } of withCase) {
        const lies = new Set(example.steps.flatMap((s) => s.lies ?? []));
        if (!example.idol && example.notebook !== "forged") {
          assertEqual(lies.size, 0, id);
          continue;
        }
        assert(lies.size > 0, `${id}: nessuna bugia trovata`);
        // (whoever is alone with the victim, or sees the idol, is the one whose clues are lies)
        const owners = new Set([...lies].map((n) => example.clues[n].of));
        example.clues.forEach((clue, n) => assertEqual(lies.has(n), owners.has(clue.of), `${id}: indizio ${n + 1}`));
        const [vr, vc] = example.solution.v;
        for (const key of ["a", "b", "c"]) {
          const [r, c] = example.solution[key];
          const { map } = example.world;
          const lying = example.idol ? r === example.idolAt[0] || c === example.idolAt[1] : map[r][c] === map[vr][vc];
          assertEqual(owners.has(key), lying, `${id}: ${key}`);
        }
      }
    },
  },
  {
    name: "lezioni: ogni pagina su un indizio mostra caselle giuste e sbagliate, e nomina solo caselle della mappa",
    fn: () => {
      for (const lesson of lessons)
        for (const page of lesson.pages) {
          const where = `${lesson.id}, «${page.title()}»`;
          const rows = page.world.floors ? Math.max(...page.world.floors.sizes) : page.world.map.length;
          const cols = page.world.map[0].length;
          for (const line of page.text()) {
            assert(!/\{\w+\}/.test(line), `${where}: segnaposto rimasto`);
            for (const [, r, c] of line.matchAll(/R(\d) C(\d)/g)) assert(+r <= rows && +c <= cols, `${where}: R${r} C${c} non c'è`);
          }
          for (const { at } of page.show?.cells ?? [])
            for (const [r, c] of at) assert(page.world.map[r]?.[c], `${where}: casella segnata fuori`);
          if (!page.clue) continue;
          const { of: owner, type, params, negate } = page.clue;
          const built = buildExample({ owner, type, params, negate, world: { cast: {}, ...page.world } });
          assert(!/\?|undefined/.test(describeClue(built.clue, built.puzzle)), `${where}: frase incompleta`);
          const seen = new Set(evaluateCells(built).map((c) => c.status));
          assert(seen.has("ok"), `${where}: nessuna casella giusta`);
          assert(seen.has("no"), `${where}: nessuna casella sbagliata`);
        }
    },
  },
  {
    name: "lezioni: le caselle nominate negli esempi esistono, e il motore conta davvero tutte le disposizioni",
    fn: () => {
      const { example } = withCase.find((l) => l.id === "theft");
      const built = buildLessonCase(example);
      const all = arrangements(built);
      // four people on a 4×4 map with three blocked cells: every arrangement keeps rows and columns apart
      for (const { at } of all) {
        assertEqual(new Set([...at.values()].map((p) => p.row)).size, 4);
        assertEqual(new Set([...at.values()].map((p) => p.col)).size, 4);
      }
      assertEqual(cellName(built.puzzle, { row: 2, col: 0 }), "R3 C1");
    },
  },
  {
    name: "lezioni di un caso: una per regola, il furto solo insieme a un'altra, nessuna in un caso normale",
    fn: () => {
      const { puzzle } = buildTutorialCase();
      assertEqual(lessonsFor(puzzle).length, 0);
      puzzle.story = "theft";
      assertEqual(lessonsFor(puzzle).length, 0, "un furto da solo");
      puzzle.grid.rings = true;
      assertEqual(
        lessonsFor(puzzle)
          .map((l) => l.id)
          .join(),
        "rings,theft"
      );
      const ids = (example) => lessonsFor(buildLessonCase(example).puzzle).map((l) => l.id);
      for (const { id, example } of withCase)
        if (id !== "theft") assert(ids(example).includes(id), `l'esempio di ${id} non apre la sua lezione (${ids(example)})`);
    },
  },
];
