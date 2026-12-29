// An exercise for the network: a scene with some true clues, and the first steps the solver takes from them. It is not a case to
// play: the solution need not be the only one, nor within reach. That is what makes it cheap (no search for a clue set), so there can
// be tens of thousands, with every type of clue and with the hidden roles, which the synthetic cases never have.
//
// drillCase({ seed, theme, rows, cols, layout, maxSteps }) -> { puzzle, meta } | { failed: reason, meta }
//   puzzle.deductions: the steps, each one with premises that prove it; `meta.deductions.status` how the solver was doing.
const { rng } = await import("../../../src/solver/composer.js");
const { enumerateParams, fitsPuzzle, declaredPlacementMap } = await import("../../../src/solver/suggestions.js");
const { deductionsFromSolver } = await import("../../../src/solver/deductions/fromSolver.js");
const { addClue, setTense } = await import("../../../src/model/puzzle.js");
const { addRole, setRoleCount, ROLE_PRESETS } = await import("../../../src/model/roles.js");
const { cellAt } = await import("../../../src/model/grid.js");
const { buildPredicate } = await import("../../../src/solver/predicates/index.js");
const { CLUE_TYPES } = await import("../../../src/model/clueTypes.js");
const { INTERNAL_FORMS, upgradeClueSpec } = await import("../../../src/model/clueUpgrade.js");
const { withDeclared } = await import("../../../src/model/declared.js");
import { THEME_IDS } from "./themes.mjs";
import { chooseShape, buildMap, pick, shuffle } from "./map.mjs";
import { castAndSolve } from "./cast.mjs";
import { bookTypeWeight, mix, stableIds } from "./case.mjs";

export const DRILL_VERSION = 2;
const TRIAL_WORK = 8_000; // to see whether a premise is needed: a quarter of the usual, for the same premises at twice the speed
const UNUSED = new Set(["closerTo", "zoneOrder"]); // not in the house rules; not in the network's vocabulary
const ONE_OBJECT = /"obj_/;
const ROLE_CASES = 0.35; // how many exercises have hidden roles (the second book: more than half)
const ROLE_CLUES = { hasRole: 200, roleDirection: 11, roleSatisfies: 13 };
const HOW_MANY = [0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3]; // clues about one person

// Hidden roles, as the book has them: nobles and their rooms, or one to three roles without a place of their own.
function addRoles(puzzle, random) {
  const people = puzzle.characters;
  const at = new Map(puzzle.solution.placements.map((p) => [p.characterId, cellAt(puzzle.grid, p.row, p.col).zoneId]));
  const zones = [...new Set(at.values())];
  const given = {};
  if (random() < 0.45 && zones.length > 2) {
    const noble = new Set(shuffle([...zones], random).slice(0, 1 + Math.floor(random() * (zones.length / 2))));
    puzzle.grid.zones.forEach((z) => noble.has(z.id) && (z.kind = "noble"));
    const [lord, serf, knight] = ROLE_PRESETS.medieval.roles.map(([name, rule]) => addRole(puzzle, name, rule));
    puzzle.roles.everyone = true;
    for (const c of people) given[c.id] = (random() < 0.3 ? knight : noble.has(at.get(c.id)) ? lord : serf).id;
  } else {
    const names =
      random() < 0.4 ? ROLE_PRESETS.outlaws.roles : shuffle([...ROLE_PRESETS.tasks.roles], random).slice(0, 1 + Math.floor(random() * 3));
    const defs = names.map(([name]) => addRole(puzzle, name, "none"));
    const left = shuffle([...people], random);
    for (const def of defs) for (let n = 1 + Math.floor(random() * 2); n > 0 && left.length > 0; n--) given[left.pop().id] = def.id;
    for (const c of left) given[c.id] = null;
  }
  puzzle.solution.roles = given;
  for (const def of puzzle.roles.defs)
    if (random() < 0.8) setRoleCount(puzzle, def.id, Object.values(given).filter((r) => r === def.id).length);
}

const MERGED_NAME = (type) => (["peopleIn", "exactlyNWithProperty", "noOneWithProperty"].includes(type) ? "peopleCount" : "inOwnRoom");

// Draws true clues about `owner` (null: the whole scene), one at a time: the type first, then its parameters at random until it is
// true. Six in ten follow how often the book uses each type; the others treat every type alike: the network must meet the rare ones too.
function chooser(puzzle, places, owner, random) {
  const view = withDeclared(puzzle);
  const groups = new Map(); // the type as it is said -> the forms it is suggested through
  for (const [type, def] of Object.entries(CLUE_TYPES)) {
    if ((def.scope === "generic") !== (owner === null) || UNUSED.has(type) || !fitsPuzzle(type, def, puzzle)) continue;
    const name = INTERNAL_FORMS.has(type) ? MERGED_NAME(type) : type;
    groups.has(name) ? groups.get(name).push(type) : groups.set(name, [type]);
  }
  const names = [...groups.keys()];
  const weight = (name) => ROLE_CLUES[name] ?? bookTypeWeight(name);
  const total = names.reduce((sum, name) => sum + weight(name), 0);
  const cache = new Map();
  const one = (wantTrue = true, tries = 12) => {
    for (let k = 0; k < tries && names.length > 0; k++) {
      let name = pick(names, random);
      if (random() < 0.6) {
        let x = random() * total;
        name = names.find((n) => (x -= weight(n)) < 0) ?? name;
      }
      const type = pick(groups.get(name), random);
      if (!cache.has(type))
        cache.set(
          type,
          enumerateParams(CLUE_TYPES[type], puzzle, owner).filter((p) => !ONE_OBJECT.test(JSON.stringify(p)))
        );
      const all = cache.get(type);
      const negate = random() < 0.08;
      for (let i = 0; i < 40 && all.length > 0; i++) {
        const params = pick(all, random);
        const clue = { id: "x", type, characterId: owner, params, negate };
        let holds = null;
        try {
          holds = buildPredicate(clue, view)(places, true);
        } catch {
          continue;
        }
        if (wantTrue ? holds !== true : holds !== false) continue;
        const spec = upgradeClueSpec({ type, params: JSON.parse(JSON.stringify(params)) });
        return { type: spec.type, characterId: owner, params: spec.params, negate };
      }
    }
    return null;
  };
  return () => {
    if (owner === null || random() > 0.05) return one();
    // «A or B»: one of the two is true, the other usually is not
    const pair = shuffle([one(), one(random() < 0.2)], random);
    if (pair.some((c) => !c || c.negate)) return one();
    const [a, b] = pair.map(({ type, params }) => ({ type, params }));
    return { type: "orClue", characterId: owner, params: { joiner: "or", a, b }, negate: false };
  };
}

export function drillCase({ seed = 1, theme = null, rows = null, cols = null, layout = null, maxSteps = 16, maxWork = 400_000 } = {}) {
  const random = rng(mix(seed ^ 0x3c6ef372));
  const themeId = theme ?? pick(THEME_IDS, random);
  const meta = { seed, theme: themeId, level: null, drill: DRILL_VERSION };
  let puzzle = null;
  for (let attempt = 0; attempt < 12 && !puzzle; attempt++) {
    const shape = chooseShape(themeId, random, { rows, cols, layout });
    if (shape.rows * shape.cols > 170) continue;
    const map = buildMap(themeId, shape, random);
    if (map && castAndSolve(map, themeId, random)) {
      puzzle = map;
      meta.layout = shape.layout;
    }
  }
  if (!puzzle) return { failed: "map", meta };
  if (random() < ROLE_CASES) addRoles(puzzle, random);
  const places = declaredPlacementMap(puzzle);
  const add = (c) => {
    if (!c) return;
    const clue = addClue(puzzle, c.characterId, c.type, c.params);
    if (c.negate) clue.negate = true;
  };
  for (const person of puzzle.characters) {
    const draw = chooser(puzzle, places, person.id, random);
    for (let n = person.isVictim ? Number(random() < 0.25) : pick(HOW_MANY, random); n > 0; n--) add(draw());
  }
  const scene = chooser(puzzle, places, null, random);
  for (let n = pick([0, 1, 1, 2, 2, 3], random); n > 0; n--) add(scene());
  const said = new Set();
  const declared = withDeclared(puzzle);
  puzzle.clues = puzzle.clues.filter((c) => {
    const key = JSON.stringify([c.characterId, c.type, c.params, !!c.negate]);
    return !said.has(key) && said.add(key) && buildPredicate(c, declared)(places, true) === true;
  });
  puzzle.clues.forEach((c, i) => (c.id = `k${i + 1}`));
  if (puzzle.clues.length < 3) return { failed: "clues", meta };
  const made = deductionsFromSolver(puzzle, {
    partial: true,
    maxSteps,
    trialWork: TRIAL_WORK,
    solveOptions: { maxLevel: "hard", maxWork },
  });
  if (made.status === "contradiction") return { failed: "contradiction", meta };
  const steps = made.deductions.steps;
  if (steps.length === 0 || made.report.unproved.length > 0) return { failed: steps.length === 0 ? "steps" : "unproved", meta };
  puzzle.deductions = made.deductions;
  puzzle.title = `Esercizio ${seed}`;
  puzzle.author = "Sleuthary (sintetico)";
  setTense(puzzle, "past");
  meta.deductions = { status: made.status === "solved" ? "solved" : "partial", steps: steps.length };
  meta.clues = puzzle.clues.length;
  meta.size = [puzzle.grid.size.rows, puzzle.grid.size.cols];
  meta.people = puzzle.characters.length;
  return { puzzle: stableIds(puzzle, seed), meta };
}
