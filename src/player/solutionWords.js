// The words of the solution told step by step (solver/solutionPath.js finds the steps, without a word): each step becomes a page
// of the window of the lessons, in the form walkthrough.js draws ({ title, text, place, exclude }) with its `lines`: what is said,
// each with the clues it leans on right below.
import { t } from "../i18n/i18n.js";
import { cellName } from "../model/cellName.js";
import { hasClay } from "../model/clay.js";
import { hasMate } from "../model/mate.js";
import { culpritLine, isTheft } from "./storyWords.js";

const MAX_LISTED = 8; // more cells than this are only counted (the map shows them)

const joined = (names, together) =>
  names.length <= 1 ? (names[0] ?? "") : together({ first: names.slice(0, -1).join(", "), last: names[names.length - 1] });

// `path`: what solutionPath() found; `culprit`: the name of the murderer (or of the thief), told on the last page.
export function solutionSteps(puzzle, path, culprit) {
  const nameOf = (id) => puzzle.characters.find((c) => c.id === id)?.name ?? "";
  const victim = puzzle.characters.find((c) => c.isVictim)?.name ?? "";
  const at = ([row, col]) => cellName(puzzle, { row, col });
  const oneOf = (cells) =>
    cells.length > MAX_LISTED ? t("altre {n} caselle", { n: cells.length }) : joined(cells.map(at), (p) => t("{first} o {last}", p));

  function linesOf(step) {
    const name = nameOf(step.who);
    if (step.bare) return [];
    const lines = [];
    const alone = step.cells.length === 1;
    if (alone)
      lines.push({
        text: step.own.length
          ? t("Con questi indizi, e le righe e le colonne già occupate, a {name} resta una casella sola.", { name })
          : t("Con le righe e le colonne già occupate, a {name} resta una casella sola.", { name }),
        clues: step.own,
      });
    else if (step.cells.length > MAX_LISTED)
      lines.push({ text: t("{name} potrebbe stare in {n} caselle.", { name, n: step.cells.length }), clues: step.own });
    else lines.push({ text: t("{name} potrebbe stare in {cells}.", { name, cells: oneOf(step.cells) }), clues: step.own });
    for (const { cells, clues, stuck } of step.ruledOut) {
      const where = oneOf(cells);
      const text = stuck
        ? t("Non in {cells}: per {who} non resterebbe nessuna casella.", { cells: where, who: nameOf(stuck) })
        : clues.length === 0
          ? !victim || hasClay(puzzle.grid) || hasMate(puzzle.grid)
            ? t("Non in {cells}: le regole del caso non tornerebbero.", { cells: where })
            : t("Non in {cells}: con {victim} dev'esserci una persona sola, e in ogni riga e colonna qualcuno.", { cells: where, victim })
          : clues.length === 1
            ? t("Non in {cells}: questo indizio non potrebbe più essere vero.", { cells: where })
            : t("Non in {cells}: questi indizi non potrebbero più essere veri tutti insieme.", { cells: where });
      lines.push({ text, clues });
    }
    return lines;
  }

  const steps = path.steps.map((step) => {
    const name = nameOf(step.who);
    const lines = linesOf(step);
    const cell = at(step.cell);
    lines.push({
      text: lines.length ? t("Quindi {name} è in {cell}.", { name, cell }) : t("{name} è in {cell}.", { name, cell }),
      clues: [],
    });
    return {
      title: t("{name} è in {cell}", { name, cell }),
      text: lines.map((l) => l.text).join("\n"),
      lines,
      clues: [...new Set(lines.flatMap((l) => l.clues))],
      place: [step.who],
      exclude: step.ruledOut.map(({ cells }) => ({ who: step.who, cells })),
    };
  });
  if (culprit && steps.length) {
    const lines = [
      victim && { text: t("Ci sono tutti. Guarda chi è con {victim}.", { victim }), clues: [] },
      { text: culpritLine(puzzle, culprit), clues: [] },
    ].filter(Boolean);
    steps.push({
      title: isTheft(puzzle) ? t("Il ladro") : t("Il colpevole"),
      text: lines.map((l) => l.text).join("\n"),
      lines,
      clues: [],
    });
  }
  return steps;
}
