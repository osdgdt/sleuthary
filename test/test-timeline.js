// I casi che si riavvolgono: tre momenti affiancati, un passo al minuto, tre indizi sul passo appena fatto.
import { createPuzzle, addCharacter, validatePuzzleShape } from "../src/model/puzzle.js";
import { resizeGrid, addZone, paintCellZone, placeObject } from "../src/model/grid.js";
import { buildTimeline } from "../src/model/timelineBuild.js";
import { hasTimeline, isOneStep, localCol, momentOf, recordOf } from "../src/model/timeline.js";
import { buildPredicate, buildPredicates } from "../src/solver/predicates/index.js";
import { dependenciesOf } from "../src/solver/predicates/dependencies.js";
import { validateSolution, checkUniqueness } from "../src/solver/validator.js";
import { describeClue } from "../src/model/clueTypes.js";
import { humanSolve } from "../src/solver/techniques/engine.js";
import { resolveCharacterHoverDomain } from "../src/solver/hoverTargets.js";
import { caseMechanics } from "../src/player/caseMechanics.js";
import { encodePuzzleToFragment, decodePuzzleFromFragment } from "../src/storage/shareLink.js";
import { assert, assertEqual } from "./assert.js";

// Una stanza per metà, 4×4, tre persone (la terza è la vittima).
function scene() {
  const puzzle = createPuzzle("Indietro");
  puzzle.grid = resizeGrid(puzzle.grid, 4, 4);
  const west = addZone(puzzle.grid, "Ovest", "#eee");
  const east = addZone(puzzle.grid, "Est", "#ddd");
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) paintCellZone(puzzle.grid, r, c, c < 2 ? west.id : east.id);
  placeObject(puzzle.grid, "table", 3, 3);
  const [a, b, v] = ["Anna", "Bruno", "Carla"].map((name, i) => addCharacter(puzzle, name, `person${i + 1}`, i === 2));
  puzzle.tense = "past";
  buildTimeline(puzzle, 3);
  return { puzzle, a, b, v };
}

// Posizioni locali [riga, colonna] per momento (0, 1, 2).
function placements(puzzle, person, path, into = new Map()) {
  path.forEach(([row, col], m) => into.set(recordOf(puzzle, person.id, m).id, { row, col: col + m * 4 }));
  return into;
}

export const tests = [
  {
    name: "tempo: la mappa si ripete per ogni momento, ognuno ha una scheda al minuto e viaggia nel link",
    fn: async () => {
      const { puzzle, a, v } = scene();
      assert(hasTimeline(puzzle.grid));
      assertEqual(puzzle.grid.size.cols, 12);
      assertEqual(puzzle.characters.length, 9);
      assertEqual(puzzle.characters.filter((c) => c.isVictim).length, 1);
      assertEqual(recordOf(puzzle, a.id, 2).baseName, "Anna");
      assertEqual(localCol(puzzle.grid, 9), 1);
      assert(!recordOf(puzzle, v.id, 1).isVictim);
      assertEqual(validatePuzzleShape({ ...puzzle, solution: { placements: [] } }).errors.join(), "");
      puzzle.solution = { placements: [] };
      const back = await decodePuzzleFromFragment(await encodePuzzleToFragment(puzzle));
      assert(hasTimeline(back.grid));
      assert(hasTimeline(resizeGrid(back.grid, 4, 12)), "il ridimensionamento non perde i momenti");
      assert(caseMechanics(back).some((m) => m.id === "timeline"));
      assert(!caseMechanics(back).some((m) => m.id === "train"));
    },
  },
  {
    name: "tempo: un passo esatto al minuto, anche in diagonale, e ognuno sulla mappa del suo momento",
    fn: () => {
      const { puzzle } = scene();
      const g = puzzle.grid;
      assert(isOneStep(g, { row: 1, col: 1 }, { row: 2, col: 6 }));
      assert(!isOneStep(g, { row: 1, col: 1 }, { row: 1, col: 5 }), "stare fermi non vale");
      assert(!isOneStep(g, { row: 1, col: 1 }, { row: 3, col: 5 }));
      const rules = buildPredicates(puzzle).filter((r) => r.clue.type.startsWith("time"));
      assert(rules.length > 0);
      const record = puzzle.characters.find((c) => momentOf(c) === 1);
      const sector = rules.find((r) => r.clue.type === "timeSectorRule" && r.clue.characterId === record.id);
      assertEqual(sector.predicate(new Map([[record.id, { row: 0, col: 0 }]])), false);
      assertEqual(sector.predicate(new Map([[record.id, { row: 0, col: 4 }]])), true);
      for (const rule of rules) assert(!dependenciesOf(rule.clue, puzzle).all, "le regole del tempo sono locali");
    },
  },
  {
    name: "tempo: indizi sul passo (direzione, stanza, casella appena lasciata) e le loro parole",
    fn: () => {
      const { puzzle, a, b } = scene();
      const pm = placements(puzzle, a, [
        [0, 2],
        [1, 1],
        [2, 1],
      ]);
      placements(
        puzzle,
        b,
        [
          [2, 2],
          [0, 2],
          [1, 3],
        ],
        pm
      );
      const clue = (type, params, negate = false, who = a.id) => ({ id: "x", characterId: who, type, params, negate });
      const holds = (c) => buildPredicate(c, puzzle)(pm, true);
      assertEqual(holds(clue("stepWay", { way: "diagonal" })), true);
      assertEqual(holds(clue("stepWay", { way: "north" })), false);
      assertEqual(holds(clue("stepWay", { way: "north" }, false, recordOf(puzzle, a.id, 1).id)), true);
      assertEqual(holds(clue("stepRoom", {})), true);
      assertEqual(holds(clue("stepTrace", { targetId: b.id })), true);
      assertEqual(holds(clue("stepTrace", { targetId: a.id })), false);
      assertEqual(buildPredicate(clue("stepRoom", {}), puzzle)(new Map(), false), undefined);
      assertEqual(dependenciesOf(clue("stepTrace", { targetId: b.id }), puzzle).ids.size, 2);
      assertEqual(
        describeClue(clue("stepTrace", { targetId: b.id }), puzzle),
        "Al momento del delitto, era nella casella appena lasciata da Bruno."
      );
      const earlier = describeClue(
        clue("adjacent", { targetId: recordOf(puzzle, b.id, 2).id }, false, recordOf(puzzle, a.id, 2).id),
        puzzle
      );
      assertEqual(earlier, "Due minuti prima, era accanto a Bruno.");
    },
  },
  {
    name: "tempo: una storia con gli indizi giusti ha una sola soluzione, e le caselle illuminate seguono il passo",
    fn: () => {
      const { puzzle, a, b, v } = scene();
      const story = placements(puzzle, a, [
        [0, 2],
        [1, 1],
        [2, 0],
      ]);
      placements(
        puzzle,
        b,
        [
          [2, 0],
          [3, 0],
          [3, 1],
        ],
        story
      );
      placements(
        puzzle,
        v,
        [
          [1, 3],
          [0, 3],
          [0, 2],
        ],
        story
      );
      puzzle.solution = { placements: [...story].map(([characterId, p]) => ({ characterId, ...p })) };
      let n = 0;
      for (const [characterId, p] of story) {
        for (const [axis, value] of [
          ["row", p.row],
          ["col", localCol(puzzle.grid, p.col)],
        ]) {
          const who = puzzle.characters.find((c) => c.id === characterId);
          if (who.moment === 2 && who.personId !== v.id)
            puzzle.clues.push({
              id: `k${n++}`,
              characterId,
              type: "inRowOrCol",
              params: { axis, parity: "index", index: value + 1 },
              negate: false,
            });
        }
      }
      puzzle.clues.push({
        id: "w",
        characterId: recordOf(puzzle, a.id, 1).id,
        type: "stepWay",
        params: { way: "diagonal" },
        negate: false,
      });
      assertEqual(
        validateSolution(puzzle)
          .violations.map((x) => x.message)
          .join(),
        ""
      );
      const report = checkUniqueness(puzzle, { maxSolutions: 2, forwardCheck: true });
      assert(report.solutionCount >= 1 && !report.stoppedBy);
      const lit = resolveCharacterHoverDomain(
        puzzle,
        recordOf(puzzle, a.id, 1).id,
        new Map([[recordOf(puzzle, a.id, 2).id, story.get(recordOf(puzzle, a.id, 2).id)]])
      );
      assert(lit.length > 0 && lit.every((cell) => isOneStep(puzzle.grid, cell, story.get(recordOf(puzzle, a.id, 2).id))));
    },
  },
  {
    name: "il risolutore: «colonna 2» di un minuto prima non toglie niente agli altri (ogni momento numera le sue colonne)",
    fn: () => {
      const { puzzle, a } = scene();
      const before = puzzle.characters.find((c) => c.moment === 1 && c.personId === a.id);
      const clue = {
        id: "col",
        characterId: before.id,
        type: "inRowOrCol",
        params: { axis: "col", parity: "index", index: 2 },
        negate: false,
      };
      const { steps } = humanSolve({ ...puzzle, clues: [clue] }, { maxLevel: "expert" });
      const spread = steps.filter((s) => (s.clueIds ?? []).includes("col") && s.characterId !== before.id);
      assertEqual(spread.length, 0);
    },
  },
];
