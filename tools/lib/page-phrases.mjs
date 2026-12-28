// The phrases of a notebook page that say nothing: what another phrase of the same page already says («sola con una donna» and
// «qualcun altro nella stanza era una donna»), and what is true of almost anybody anywhere. Found by looking at many scenes drawn at
// random (one person per row and column, on cells where people can stand), not by reasoning about the clue types: so it knows the
// map too («era nella riga 3» already says «nella stessa riga di un tavolo» where that row has a table).
import { rng, holdsIn } from "./author.mjs";
const { isOccupiable } = await import("../../src/model/grid.js");

const SCENES = 2500;
const ALMOST_ALWAYS = 0.88; // true in this part of the scenes: the phrase says nothing
const ENOUGH = 12; // scenes in which a phrase must hold before saying what follows from it

export function randomScenes(puzzle, count = SCENES, seed = 7) {
  const random = rng(seed);
  const { rows, cols } = puzzle.grid.size;
  const free = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => col).filter((col) => isOccupiable(puzzle.grid, row, col))
  );
  const scenes = [];
  for (let tries = 0; scenes.length < count && tries < count * 20; tries++) {
    const taken = [];
    for (const open of free) {
      const left = open.filter((col) => !taken.includes(col));
      if (left.length === 0) break;
      taken.push(left[Math.floor(random() * left.length)]);
    }
    if (taken.length < rows) continue;
    const order = [...taken.keys()];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    scenes.push(new Map(puzzle.characters.slice(0, rows).map((c, i) => [c.id, { row: order[i], col: taken[order[i]] }])));
  }
  return scenes;
}

// -> { idle(parts): [index of each phrase that says nothing on that page] }, with the truth of every clue remembered.
export function phraseJudge(puzzle) {
  const plain = structuredClone(puzzle);
  delete plain.grid.notebook;
  delete plain.grid.forged;
  const scenes = randomScenes(plain);
  const known = new Map();
  const truth = (clue) => {
    const key = JSON.stringify([clue.characterId, clue.type, clue.params, !!clue.negate]);
    if (!known.has(key)) known.set(key, new Set(scenes.keys().filter((i) => holdsIn(clue, plain, scenes[i]))));
    return known.get(key);
  };
  const idle = (parts) => {
    const truths = parts.map(truth);
    const out = new Set();
    truths.forEach((mine, j) => {
      const said = truths.some((other, i) => i !== j && !out.has(i) && other.size >= ENOUGH && other.isSubsetOf(mine));
      if (said || mine.size > scenes.length * ALMOST_ALWAYS) out.add(j);
    });
    return [...out];
  };
  return { idle };
}
