// `node tools/example-case.mjs [> file.json]`
//
// The case of the tutorial page, told for whoever wants to draw it somewhere else (a presentation): the map with its pictures, the clues in
// words with the cells they leave, the deduction step by step as a person does it and as the human solver writes it, and the case itself.
globalThis.__SLEUTHARY_LANG__ = "it";
import { fileURLToPath } from "node:url";
import { installLocalStorage } from "../test/node/shims.mjs";

installLocalStorage();
const { buildTutorialCase, cluePossibleCells, deriveSteps, ROOMS } = await import("../src/tutorial/tutorialCase.js");
const { characterIcon, isEdgeObjectType, objectIcon } = await import("../src/model/icons.js");
const { describeClue } = await import("../src/model/clueTypes.js");
const { deductionsFromSolver } = await import("../src/solver/deductions/fromSolver.js");
const { describeDeductions } = await import("../src/solver/deductions/describe.js");
const { techniqueName } = await import("../src/solver/techniques/names.js");

// Our pictures lean on a soft shadow defined in the page: elsewhere it isn't there, and the shape that asks for it would not be drawn.
const plainSvg = (svg) => svg.replace(/ filter="url\([^"]*\)"/g, "").replace(/\s+/g, " ");
const cellOf = ({ row, col }) => [row, col];

export function exampleCase() {
  const built = buildTutorialCase();
  const { puzzle, grid, suspects, characters } = built;
  const number = new Map(puzzle.characters.map((c, i) => [c.id, i]));
  const { deductions } = deductionsFromSolver(puzzle);
  const lines = describeDeductions(puzzle, deductions, { areas: true });
  return {
    format: "sleuthary-example-case",
    rows: grid.size.rows,
    cols: grid.size.cols,
    rooms: ROOMS.map((room) => ({ name: room.name(), color: room.color, rows: room.rows })),
    objects: grid.objects.map((o) => {
      const { label, icon, edgeIcon } = objectIcon(o.typeId);
      const edge = isEdgeObjectType(o.typeId);
      return { at: cellOf(o), type: o.typeId, label, ...(edge ? { side: o.side } : {}), svg: plainSvg(edge ? edgeIcon : icon) };
    }),
    people: puzzle.characters.map((c) => ({ name: c.name, victim: !!c.isVictim, svg: plainSvg(characterIcon(c.icon).icon) })),
    clues: suspects.map((s) => ({
      who: number.get(s.id),
      text: describeClue(
        puzzle.clues.find((c) => c.characterId === s.id),
        puzzle
      ),
      cells: cluePossibleCells(built, s).map(cellOf),
    })),
    steps: deriveSteps(built).map((step) => ({
      kind: step.kind,
      who: step.character ? number.get(step.character.id) : null,
      cell: step.cell ? cellOf(step.cell) : null,
      domain: step.domain?.map(cellOf) ?? null,
      options: step.options?.map(cellOf) ?? null,
      placed: [...step.placed].map(([id, cell]) => [number.get(id), ...cellOf(cell)]),
    })),
    victim: number.get(characters.victim.id),
    solver: deductions.steps.map((step, i) => ({ name: techniqueName(step.rule), text: lines[i].text })),
    puzzle: { ...puzzle, deductions },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(exampleCase()));
