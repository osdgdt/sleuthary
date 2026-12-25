// The prologue of a campaign (tools/lib/prologue.mjs): an easy case with no special rule and its steps in words.
import { buildPrologue } from "../tools/lib/prologue.mjs";
import { walkthroughSteps, walkthroughState } from "../src/player/walkthrough.js";
import { lessonSeen, markLessonSeen } from "../src/storage/lessonStore.js";
import { lessonsFor } from "../src/lessons/index.js";
import { checkUniqueness } from "../src/solver/validator.js";
import { humanSolve } from "../src/solver/techniques/engine.js";
import { assert, assertEqual } from "./assert.js";

const make = (story) => () => ({
  key: "prologo",
  title: "0. Prologo",
  story,
  map: ["AAABB", "AAABB", "CCCBB", "CCDDD", "CCDDD"],
  zones: { A: "Cucina", B: "Salotto", C: "Studio", D: "Bagno" },
  objects: [
    { type: "table", row: 0, col: 0 },
    { type: "chair", row: 1, col: 1 },
    { type: "chair", row: 3, col: 0 },
    { type: "plant", row: 0, col: 4 },
    { type: "lamp", row: 4, col: 2 },
    { type: "carpet", row: 2, col: 3 },
    { type: "shelf", row: 2, col: 0 },
  ],
  cast: [
    { key: "a", name: "Ada", icon: "detective", gender: "f" },
    { key: "b", name: "Bice", icon: "chef", gender: "f" },
    { key: "c", name: "Ciro", icon: "butler", gender: "m" },
    { key: "d", name: "Dino", icon: "gardener", gender: "m" },
    { key: "v", name: "Vito", gender: "m", victim: true },
  ],
  solution: { a: [1, 1], b: [0, 3], c: [3, 0], d: [4, 4], v: [2, 2] },
  briefing: "Vito è stato trovato in casa.",
  resolution: "È stato {murderer}.",
  outro: "Era {murderer}.",
});

export const tests = [
  {
    name: "prologo: facile, una soluzione, nessuna meccanica, e la guida arriva in fondo",
    fn: () => {
      const { entry, murderer } = buildPrologue(make(), { key: "prova", seeds: 6 });
      const { puzzle } = entry;
      assert(entry.prologue === true && entry.outro === "Era Ciro.", "la voce del pacchetto");
      assertEqual(murderer, "Ciro");
      assert(checkUniqueness(puzzle).unique, "una sola soluzione");
      assertEqual(humanSolve(puzzle).level ?? "easy", "easy");
      assertEqual(lessonsFor(puzzle).length, 0, "nessuna regola speciale");
      const steps = walkthroughSteps(puzzle);
      assert(steps && puzzle.walkthrough.guide === true, "la guida si può mostrare");
      const { state } = walkthroughState(puzzle, steps.length);
      assertEqual(state.placements.size, 5, "alla fine sono tutti al loro posto");
      const ids = new Set(puzzle.clues.map((c) => c.id));
      const told = new Set(steps.flatMap((s) => s.clues));
      assert([...told].every((id) => ids.has(id)) && told.size === ids.size, "ogni indizio è usato in un passo");
      // the cells named in a step that places somebody include the right one
      for (const step of steps)
        for (const id of step.place ?? []) {
          const at = puzzle.solution.placements.find((p) => p.characterId === id);
          assert(step.text.includes(`R${at.row + 1} C${at.col + 1}`), step.text);
        }
      assert(steps.at(-1).text.includes("è l'assassino"), "si chiude con il colpevole");
    },
  },
  {
    name: "prologo: in un furto si parla di ladri, non di assassini",
    fn: () => {
      const { entry } = buildPrologue(make("theft"), { key: "furto", seeds: 6 });
      const words = entry.puzzle.walkthrough.steps.map((s) => s.text).join(" ");
      assert(/è il ladro/.test(words) && !/assassin|vittima/.test(words), words);
    },
  },
  {
    name: "lezioni: la finestra si ricorda, caso per caso, di essere già uscita",
    fn: () => {
      assert(!lessonSeen("c", "uno"), "mai vista");
      markLessonSeen("c", "uno");
      assert(lessonSeen("c", "uno") && !lessonSeen("c", "due") && !lessonSeen("altra", "uno"), "solo quella");
    },
  },
];
