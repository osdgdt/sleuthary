// The little cases of the lessons (one per special rule: see index.js), solved the way a person would: each step names what
// it uses (some clues, a rule) and the engine works out, by trying every arrangement of a tiny map, where people can still
// be. The author writes only the words: a cell shown in a lesson can never disagree with the game. Pure: no DOM.
//
//   { world, grid?, solution: { a: [r, c] }, owners?: ["b", …], idolAt?: [r, c],
//     clues: [{ of: "a" | null, type, params, negate? }],
//     steps: [{ text, uses: [0, 1, "rule"], about?: ["a", "idol", "page:0"], lies?: [2] }] }
//
// `uses` lists the clues by their place, plus "rule": the rule of who is with the victim (or the one that takes its place),
// "seals": the rule of the seals, "trails": where the footprints let people stand.
// `{a}` in a text is where Anna can still be after the step, `{idol}` where the idol can be. `about` says what the step shows:
// people, the idol, who can have written a page. `lies`: the clues the step finds to be false.
import { t } from "../i18n/i18n.js";
import { buildWorld, castName, resolveRefs } from "../glossary/examples.js";
import { withFaces } from "../glossary/faces.js";
import { isOccupiable } from "../model/grid.js";
import { lineKeyFns } from "../model/sectors.js";
import { setSolutionPlacement } from "../model/puzzle.js";
import { hasIdol, idolSpots, seesIdol } from "../model/idol.js";
import { hasNotebook, hasForged, names, partsOf, setNotebook, setForged } from "../model/notebook.js";
import { clayAllows } from "../model/clay.js";
import { buildPredicate, buildPredicates } from "../solver/predicates/index.js";
import { cellName } from "../model/cellName.js";

// The case as the game has it: grid, people, clues, solution.
export function buildLessonCase(def) {
  // everybody is on the map from the start only in the solution
  const cast = Object.fromEntries(Object.entries(def.world.cast).map(([key, spec]) => [key, { ...spec, at: undefined }]));
  const built = buildWorld({ ...def.world, cast });
  const { puzzle, grid, characters } = built;
  if (def.idol) grid.idol = true;
  if (def.notebook) {
    setNotebook(grid, true);
    grid.pagesInOrder = true; // the words of the lesson name them by number
  }
  if (def.notebook === "forged") setForged(grid, true);
  if (def.story) puzzle.story = def.story;
  const ctx = { characters, objects: built.objects, zones: built.zones, roles: built.roles, grid };
  puzzle.clues = def.clues.map((clue, i) => ({
    id: `lesson-${i}`,
    characterId: clue.of ? characters[clue.of].id : null,
    type: clue.type,
    params: resolveRefs(clue.params ?? {}, ctx),
    negate: !!clue.negate,
  }));
  for (const [key, [row, col]] of Object.entries(def.solution)) setSolutionPlacement(puzzle, characters[key].id, row, col);
  return withFaces({ ...built, ctx });
}

const samePlace = (a, b) => a.row === b.row && a.col === b.col;

function permutations(list) {
  if (list.length <= 1) return [list];
  return list.flatMap((x, i) => permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest]));
}

// Every arrangement the rules of the lines allow: { at: Map(id -> cell), idol, owners: [id by page] }.
export function arrangements({ puzzle, grid }) {
  const { rowKey, colKey, pillarKey } = lineKeyFns(grid);
  const cells = [];
  for (let row = 0; row < grid.size.rows; row++)
    for (let col = 0; col < grid.size.cols; col++) if (isOccupiable(grid, row, col)) cells.push({ row, col });
  const lines = (p) => [`r${rowKey(p.row, p.col)}`, `c${colKey(p.row, p.col)}`, ...(pillarKey ? [`p${pillarKey(p.row, p.col)}`] : [])];
  const boards = [];
  const place = (i, at, taken) => {
    if (i === puzzle.characters.length) {
      boards.push(at);
      return;
    }
    for (const cell of cells) {
      const own = lines(cell);
      if (own.some((l) => taken.has(l))) continue;
      place(i + 1, new Map(at).set(puzzle.characters[i].id, cell), new Set([...taken, ...own]));
    }
  };
  place(0, new Map(), new Set());
  const spots = hasIdol(grid) ? idolSpots(grid) : [null];
  const suspects = puzzle.characters.filter((c) => !c.isVictim).map((c) => c.id);
  const pages = puzzle.clues.filter((c) => c.characterId);
  // nobody writes about themselves
  const shares = hasNotebook(grid) ? permutations(suspects).filter((owners) => pages.every((clue, i) => !names(clue, owners[i]))) : [null];
  return boards.flatMap((at) =>
    spots
      .filter((idol) => !idol || ![...at.values()].some((p) => samePlace(p, idol)))
      .flatMap((idol) => shares.map((owners) => ({ at, idol, owners })))
  );
}

// The person alone with the victim in the victim's room, or null.
export function culpritOf({ puzzle, grid }, at) {
  const victim = puzzle.characters.find((c) => c.isVictim);
  const zone = (id) => grid.cells[at.get(id).row][at.get(id).col].zoneId;
  const near = puzzle.characters.filter((c) => c !== victim && zone(c.id) === zone(victim.id));
  return near.length === 1 ? near[0].id : null;
}

// -> { "rule": test, 0: test, … }: does an arrangement respect that clue (or the rule of the victim)?
function testsOf(built) {
  const { puzzle, grid } = built;
  const base = buildPredicates({ ...puzzle, grid: { ...grid, idol: undefined, notebook: undefined, forged: undefined }, clues: [] });
  const obeys = (checks) => (m) => checks.every(({ predicate }) => predicate(m.at, true) === true);
  const tests = {
    rule: obeys(base.filter(({ clue }) => clue.type !== "sealRule")),
    seals: obeys(base.filter(({ clue }) => clue.type === "sealRule")),
    // where the footprints let each person stand, whoever the murderer is
    trails: (m) => puzzle.characters.every((c) => clayAllows(grid, c, m.at.get(c.id).row, m.at.get(c.id).col)),
  };
  const cache = new Map();
  const holds = (clue, i, owner, at) => {
    const id = `${i}|${owner}`;
    if (!cache.has(id)) cache.set(id, buildPredicate({ ...clue, characterId: owner }, puzzle));
    return cache.get(id)(at, true) === true;
  };
  const pages = puzzle.clues.filter((c) => c.characterId);
  puzzle.clues.forEach((clue, i) => {
    tests[i] = (m) => {
      const owner = m.owners && clue.characterId ? m.owners[pages.indexOf(clue)] : clue.characterId;
      const truth = holds(clue, i, owner, m.at);
      if (!owner) return truth;
      if (m.idol) return truth !== seesIdol(m.at.get(owner), m.idol);
      // the murderer's own page: everything it says is false, one statement at a time
      if (hasForged(grid) && culpritOf(built, m.at) === owner)
        return partsOf(clue).every((part, n) => !holds({ ...part, id: clue.id, params: part.params ?? {} }, `${i}.${n}`, owner, m.at));
      return truth;
    };
  });
  return tests;
}

const unique = (cells) => {
  const seen = new Map();
  for (const c of cells) seen.set(`${c.row},${c.col}`, c);
  return [...seen.values()].sort((a, b) => a.row - b.row || a.col - b.col);
};

const listed = (names) =>
  names.length <= 1 ? (names[0] ?? "") : t("{first} o {last}", { first: names.slice(0, -1).join(", "), last: names.at(-1) });

// The case worked out: { puzzle (with `walkthrough`, as walkthrough.js reads it), steps: [{ text, clues, idol, pages }] }.
export function solveLesson(def, built = buildLessonCase(def)) {
  const { puzzle, characters } = built;
  const keyOf = new Map(Object.entries(characters).map(([key, c]) => [c.id, key]));
  const tests = testsOf(built);
  let left = arrangements(built);
  const placed = new Set();
  const steps = def.steps.map((step) => {
    const before = left.length;
    for (const use of step.uses ?? []) left = left.filter(tests[use]);
    const where = (key) => unique(left.map((m) => m.at.get(characters[key].id)));
    const idol = left[0]?.idol ? unique(left.map((m) => m.idol)) : [];
    const writers = (i) => [...new Set(left.map((m) => m.owners?.[i]))].map((id) => keyOf.get(id)).sort();
    const params = {};
    for (const key of Object.keys(characters)) params[key] = listed(where(key).map((c) => cellName(puzzle, c)));
    params.idol = listed(idol.map((c) => cellName(puzzle, c)));
    const out = {
      lies: step.lies ?? [],
      clues: (step.uses ?? []).filter(Number.isInteger),
      before,
      after: left.length,
      idol: null,
      pages: {},
      where: {},
    };
    const maybe = [];
    const place = [];
    for (const about of step.about ?? []) {
      if (about === "idol") out.idol = idol;
      else if (about.startsWith("page:")) out.pages[about.slice(5)] = writers(Number(about.slice(5)));
      else {
        const cells = where(about);
        out.where[about] = cells;
        if (cells.length === 1) {
          place.push(characters[about].id);
          placed.add(about);
        } else maybe.push({ who: characters[about].id, cells: cells.map((c) => [c.row, c.col]) });
      }
    }
    const said = step.text().replace(/\{(\w+)\}/g, (match, name) => (name in params ? params[name] : match));
    return { ...out, text: said, title: step.title?.() ?? null, walk: { text: said, maybe, place } };
  });
  puzzle.walkthrough = { steps: steps.map((s) => s.walk) };
  return { ...built, steps, left, placed };
}

export { castName };
