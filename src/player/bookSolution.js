// «Soluzione del libro» from the steps the player copied (model/bookSteps.js): each step of the book becomes a step of
// walkthrough.js, with the author's words, or the sentences the site makes from its facts.
import { domainsAfter } from "../model/bookSteps.js";
import { describeDeductions } from "../solver/deductions/describe.js";
import { openWalkthrough } from "./walkthroughView.js";

const MAX_NOTES = 14; // a person with more cells left than this gets no notes: they would cover the map
const MAX_LISTED = 10;
const MAX_CLUES = 3;
const pairs = (cells) => cells.map(({ row, col }) => [row, col]);

export function bookWalkthrough(puzzle, book) {
  const lines = new Map(
    describeDeductions(puzzle, book, { maxCells: MAX_LISTED, maxClues: MAX_CLUES, areas: true }).map((line) => [line.id, line.text])
  );
  const facts = new Map(book.steps.map((step) => [step.id, step.conclusion]));
  return {
    steps: book.groups.map((group, index) => {
      const own = group.steps.map((id) => facts.get(id));
      const after = domainsAfter(puzzle, book, index + 1);
      const place = own.filter((fact) => fact.type === "at").map((fact) => fact.characterId);
      const maybe = [];
      const exclude = [];
      for (const fact of own) {
        if (fact.type === "empty") exclude.push({ who: null, cells: pairs(fact.cells) });
        if (fact.type !== "not" || place.includes(fact.characterId)) continue;
        const left = [...after.get(fact.characterId)].map((k) => k.split(":").map(Number));
        if (left.length > MAX_NOTES) exclude.push({ who: fact.characterId, cells: pairs(fact.cells) });
        else if (!maybe.some((m) => m.who === fact.characterId)) maybe.push({ who: fact.characterId, cells: left });
      }
      return { text: group.text ?? group.steps.map((id) => lines.get(id)).join(" "), place, maybe, exclude };
    }),
  };
}

export const openBookSolution = (puzzle, book) => openWalkthrough({ ...puzzle, walkthrough: bookWalkthrough(puzzle, book) });
