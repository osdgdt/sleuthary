// Core of tools/make-campaign.mjs: a whole story campaign from a spec, as a campaign pack (src/campaign/campaignPack.js).
// Same method as the case library (tools/lib/library-build.mjs): each case fixes the map, the cast and the TRUE solution,
// the clues are proposed among those true in it and kept only when the case has exactly one solution. On top of that:
//   - every case of the campaign is built around one MECHANIC (rings, tides, clay, idol, notebook…): its clue types are
//     always allowed, whatever the level, and at least `minMechanic` of them must be in the finished set;
//   - the level is measured by the human solver (src/solver/techniques/), not by propagation alone: the hardest reasoning a
//     case cannot do without must be one of `levels`;
//   - the house rules of the library hold (no clue about the victim, she is the last and goes in the one cell left, no
//     "closer to", suspects in alphabetical order, victim's name with V).
// Italian only: a campaign is written in one language.
//
// Spec (a module that exports it as `default`):
//   { key, title, description?, finale?, level: "easy" | "medium" | "hard" | "expert", grid?: { …fields merged into every
//     case's grid, e.g. { rings: true } }, cases: [CaseSpec] }
//   CaseSpec: { key, title, map, zones: { A: "Name" | { name, sinks?, … } }, objects?, cast: [{ key, name, icon?, gender?, bio?,
//     victim?, look?, extra? }], solution: { key: [row, col] }, briefing, resolution, intro?, outro?, levels?, mode?,
//     minMechanic?, require?, seed?, tries?, tense?, story?, grid?, reveals?: { [caseKey]: n },
//     hardest?: [technique ids allowed as the hardest reasoning], maxRedundant?, essential?: true | { clues?, open?, spare? } }
//   `essential` (book style, a mechanic with clue types of its own): the case cannot be solved without the mechanic's clues, and
//   none of them is too many (essential.mjs).
//   `style: "book"` (on the spec): the clues come in the proportions of a puzzle book (book-style.mjs), with 1 or 2 clues of
//   the mechanic in each case and, for each level, as many clues per suspect as the books have.
//   `mechanicObjects` (on the spec): object types that ARE the mechanic (["gem"] for a game of gem grabbing): a clue that speaks
//   of them counts as a clue of the mechanic, always allowed and counted for `minMechanic`.
//   `anyVictimName: true` (on the spec): the cast is a known one (a game, a film), so the victim's name need not start with V.
//   `reveals` (on the last case, usually): n of its mechanic clues are hidden until the named earlier case is solved.
// The mechanics that are a RULE rather than clue types need a little more in the case spec:
//   - hidden idol (`grid.idol: true`): `idol: [row, col]`, an empty cell; whoever stands in its row or column gets only FALSE
//     clues (true clues turned around), the others only true ones; the idol must be the only cell that fits the solution;
//   - torn notebook (`grid.notebook: true`, `forged?: true`): each suspect gets exactly one page (a clue about themselves,
//     drawn at random among the true ones; with `forged` the murderer's page is false), then clues about nobody are added
//     until the case has one solution; `pageNaming` (0.7): how often what is added to a page names somebody else (the fewer,
//     the more people can have written it); `tightPages: true`: no phrase that says nothing on its page (page-phrases.mjs);
//   - clay court (`grid.clay: true` or `clay: { wet: [[r, c]], murderer: key }` in the case): the trails are drawn here from
//     the solution, each from an edge to where the suspect stopped; the murderer's goes over the victim's cell (it takes the
//     place of the room rule), the others never do; a suspect on a wet cell walked into it straight from the last footprint.
// `io.readSeeds/writeSeeds` remember the seed that passed, per case, so a rebuild is fast and identical.
import { buildBase, trueClues, composeClues, measure, verify, rng, addClue, withoutVictim, holdsIn, victimCellOptions } from "./author.mjs";
import { houseRuleProblems } from "./case-report.mjs";
import { contrastFloors } from "./floor-contrast.mjs";
import { phraseJudge } from "./page-phrases.mjs";
import { bookAllows, bookDraw, BOOK_CLUES_PER_SUSPECT } from "./book-style.mjs";
import { clumsy, distill, giveEveryoneAClue, notEssential, ESSENTIAL_CLUES } from "./essential.mjs";
const { setTense } = await import("../../src/model/puzzle.js");
const { checkUniqueness } = await import("../../src/solver/validator.js");
const { zoneOfCell } = await import("../../src/model/grid.js");
const { MODES } = await import("../../src/solver/composer.js");
const { humanSolve, levelIndex } = await import("../../src/solver/techniques/engine.js");
const { CLUE_TYPES } = await import("../../src/model/clueTypes.js");
const { narrowClue } = await import("../../src/model/clueUpgrade.js");
const { PACK_FORMAT, PACK_VERSION, parsePack } = await import("../../src/campaign/campaignPack.js");
const { isOccupiable, setSeal } = await import("../../src/model/grid.js");
const { clayOf, trailAt, walkers, INWARD } = await import("../../src/model/clay.js");
const { checkers } = await import("../../src/model/mate.js");
const { idolCellsFor } = await import("../../src/solver/predicates/idol.js");
const { buildPredicate } = await import("../../src/solver/predicates/index.js");
const { names } = await import("../../src/model/notebook.js");
const { OBJECT_TYPES } = await import("../../src/model/icons.js");

// A piece of furniture the site doesn't know has no picture and no name, and its clues read «era accanto a un oggetto».
function knownObjects({ key, objects = [] }) {
  const unknown = [...new Set(objects.map((o) => o.type).filter((type) => !Object.hasOwn(OBJECT_TYPES, type)))];
  if (unknown.length)
    throw new Error(`${key}: mobili che non esistono: ${unknown.join(", ")} (i nomi giusti sono in OBJECT_TYPES, src/model/icons.js)`);
  return objects;
}

export const CAMPAIGN_GENERATOR_VERSION = 1;
const BANNED_TYPES = new Set(["closerTo"]);
const MECHANIC_FLAGS = ["gems", "rings", "tides", "clay", "idol", "notebook", "lights", "mate", "timeline", "floors"];
const LEVEL_MODE = { easy: "easy", medium: "medium", hard: "hard", expert: "expert" };

// The clue types that only exist with a mechanic (the ones `suggestions.js` offers only when the map has it).
export const MECHANIC_TYPES = new Set(
  Object.entries(CLUE_TYPES)
    .filter(([, def]) => MECHANIC_FLAGS.some((flag) => def[flag]))
    .map(([type]) => type)
);
export const isMechanicClue = (clue) => MECHANIC_TYPES.has(clue.type) || MECHANIC_TYPES.has(narrowClue(clue).type);
const flip = (k) => ({ ...k, negate: !k.negate });
const { withClues } = await import("../../src/solver/composer.js");
const withoutNotebook = (puzzle) => {
  const copy = structuredClone(puzzle);
  delete copy.grid.notebook;
  delete copy.grid.forged;
  return copy;
};
// One page of a torn notebook: its parts joined by «e inoltre» (a single part stays a plain clue).
const nestedOf = (k) => ({ type: k.type, params: k.params, ...(k.negate ? { negate: true } : {}) });
const pageOf = (parts) =>
  parts.slice(1).reduce(
    (page, k) => ({
      type: "orClue",
      characterId: page.characterId,
      params: { joiner: "and", a: nestedOf(page), b: nestedOf(k) },
      negate: false,
    }),
    parts[0]
  );
// The idol in the row of A and the column of B makes the same people mad as the idol in the row of B and the column of A
// (one of them may be the victim, who says nothing): the twin cell gets something nobody can stand on, so that the idol has
// one place only. `idolTwin: false` leaves the map alone; `idolTwinObject` chooses what goes there (default: a statue).
function withIdolTwinBlocked(spec, c) {
  const idolOn = (c.grid?.idol ?? spec.grid?.idol) === true;
  if (!idolOn || !Array.isArray(c.idol) || c.idolTwin === false) return c;
  const cells = Object.values(c.solution);
  const rowOwner = cells.find(([r]) => r === c.idol[0]);
  const colOwner = cells.find(([, cc]) => cc === c.idol[1]);
  if (!rowOwner || !colOwner) return c;
  const twin = [colOwner[0], rowOwner[1]];
  if (twin[0] === c.idol[0] && twin[1] === c.idol[1]) return c;
  if ((c.objects ?? []).some((o) => o.row === twin[0] && o.col === twin[1])) return c;
  return { ...c, objects: [...(c.objects ?? []), { type: c.idolTwinObject ?? "statue", row: twin[0], col: twin[1] }] };
}

const forgedOff = (puzzle) => {
  if (!puzzle.grid.forged) return puzzle;
  const copy = structuredClone(puzzle);
  delete copy.grid.forged;
  return copy;
};

// ---- clay court: the trails, drawn from the solution ------------------------------------------------------------------
const SIDES = ["north", "south", "west", "east"];
const onSide = (grid, [r, c]) =>
  SIDES.filter((side) => ({ north: r === 0, south: r === grid.size.rows - 1, west: c === 0, east: c === grid.size.cols - 1 })[side]);

// A shortest path (random among the shortest ones) from `starts` to `goal` over the cells `ok` lets through, or null.
function walk(grid, starts, goal, ok, random) {
  const k = ([r, c]) => `${r},${c}`;
  const prev = new Map(starts.filter(ok).map((cell) => [k(cell), null]));
  let frontier = [...prev.keys()].map((x) => x.split(",").map(Number));
  while (frontier.length > 0 && !prev.has(k(goal))) {
    const next = [];
    for (const [r, c] of frontier.sort(() => random() - 0.5))
      for (const [dr, dc] of Object.values(INWARD).sort(() => random() - 0.5)) {
        const cell = [r + dr, c + dc];
        if (cell[0] < 0 || cell[1] < 0 || cell[0] >= grid.size.rows || cell[1] >= grid.size.cols) continue;
        if (prev.has(k(cell)) || !ok(cell)) continue;
        prev.set(k(cell), [r, c]);
        next.push(cell);
      }
    frontier = next;
  }
  if (!prev.has(k(goal))) return null;
  const path = [];
  for (let cell = goal; cell; cell = prev.get(k(cell))) path.unshift(cell);
  return path;
}

function edgeCells(grid) {
  const out = [];
  for (let r = 0; r < grid.size.rows; r++) for (let c = 0; c < grid.size.cols; c++) if (onSide(grid, [r, c]).length > 0) out.push([r, c]);
  return out;
}

// The side a path enters from: the one whose first step matches, else any side of its first cell.
function sideOf(grid, path) {
  const sides = onSide(grid, path[0]);
  if (path.length > 1) {
    const step = [path[1][0] - path[0][0], path[1][1] - path[0][1]];
    const match = sides.find((side) => INWARD[side][0] === step[0] && INWARD[side][1] === step[1]);
    if (match) return match;
  }
  return sides[0];
}

// One trail for each suspect (in the order of `targets`: [{ id, cell, murderer }]), or null when this draw does not work.
function drawTrails(grid, targets, victimCell, wetList, random) {
  const k = ([r, c]) => `${r},${c}`;
  const wet = new Set(wetList.map(k));
  const taken = new Set(targets.map((t) => k(t.cell)));
  const vk = k(victimCell);
  const trails = [];
  for (const t of targets) {
    const own = k(t.cell);
    const dry = (cell) => !wet.has(k(cell)) && isOccupiable(grid, cell[0], cell[1]);
    const free = (cell) => dry(cell) && (!taken.has(k(cell)) || k(cell) === own) && k(cell) !== vk;
    let path = null;
    let wetTrail = false;
    if (!wet.has(own)) {
      if (t.murderer) {
        const first = walk(grid, edgeCells(grid), victimCell, (cell) => dry(cell) && !taken.has(k(cell)), random);
        const rest = first && walk(grid, [victimCell], t.cell, (cell) => (dry(cell) && !taken.has(k(cell))) || k(cell) === own, random);
        if (first && rest && new Set([...first, ...rest.slice(1)].map(k)).size === first.length + rest.length - 1)
          path = [...first, ...rest.slice(1)];
      } else path = walk(grid, edgeCells(grid), t.cell, free, random);
    } else {
      if (t.murderer) return null;
      // walked into the wet ground straight ahead: find the last footprint behind the cell
      for (const [dr, dc] of Object.values(INWARD).sort(() => random() - 0.5)) {
        let [r, c] = [t.cell[0] - dr, t.cell[1] - dc];
        while (wet.has(k([r, c]))) [r, c] = [r - dr, c - dc];
        if (r < 0 || c < 0 || r >= grid.size.rows || c >= grid.size.cols || !free([r, c])) continue;
        const last = [r, c];
        const behind = [r - dr, c - dc];
        const entering = onSide(grid, last).find((side) => INWARD[side][0] === dr && INWARD[side][1] === dc);
        if (entering) {
          path = [last];
          break;
        }
        if (behind[0] < 0 || behind[1] < 0 || behind[0] >= grid.size.rows || behind[1] >= grid.size.cols || !free(behind)) continue;
        const before = walk(grid, edgeCells(grid), behind, (cell) => free(cell) && k(cell) !== k(last), random);
        if (before) {
          path = [...before, last];
          break;
        }
      }
      wetTrail = true;
    }
    if (!path) return null;
    let from = sideOf(grid, path);
    if (wetTrail && path.length === 1)
      from =
        onSide(grid, path[0]).find((side) => {
          const [dr, dc] = INWARD[side];
          return wet.has(k([path[0][0] + dr, path[0][1] + dc]));
        }) ?? from;
    const trail = { from, path };
    if (wetTrail) trail.wet = true;
    trails.push(trail);
  }
  return trails;
}

// Draws trails until each suspect's cell ends their own trail and only the murderer walked over the victim.
function clayTrails(grid, spec, c, ids, victimKey) {
  const clay = c.clay ?? {};
  const wetList = clay.wet ?? [];
  if (!clay.murderer) throw new Error(`${c.key}: sulla terra battuta serve clay.murderer (la chiave dell'assassino)`);
  const victimCell = c.solution[victimKey];
  const targets = Object.entries(c.solution)
    .filter(([key]) => key !== victimKey)
    .map(([key, cell]) => ({ key, id: ids[key], cell, murderer: key === clay.murderer }));
  for (let attempt = 1; attempt <= 300; attempt++) {
    const random = rng((clay.seed ?? 1) * 1000 + attempt);
    const trails = drawTrails(grid, targets, victimCell, wetList, random);
    if (!trails) continue;
    const g = { ...grid, clay: { wet: wetList.map(([r, cc]) => [r, cc]), trails } };
    const found = clayOf(g);
    const owns = targets.every((t, i) => trailAt(g, { row: t.cell[0], col: t.cell[1] })?.index === i);
    if (!owns) continue;
    const pm = new Map(targets.map((t) => [t.id, { row: t.cell[0], col: t.cell[1] }]));
    pm.set(ids[victimKey], { row: victimCell[0], col: victimCell[1] });
    const who = walkers({ grid: g, characters: [...targets.map((t) => ({ id: t.id })), { id: ids[victimKey], isVictim: true }] }, pm);
    if (who.length !== 1 || who[0] !== ids[clay.murderer]) continue;
    if (found.puddles.size > 0 && targets.some((t) => found.puddles.has(`${t.cell[0]},${t.cell[1]}`))) continue;
    return g.clay;
  }
  throw new Error(`${c.key}: non riesco a disegnare le scie (prova un altro clay.seed o meno caselle bagnate)`);
}

function fingerprint(spec, caseSpec, pool) {
  const text = JSON.stringify([
    CAMPAIGN_GENERATOR_VERSION,
    caseSpec,
    spec.grid ?? null,
    pool.map((c) => [c.characterId, c.type, c.params, !!c.negate]),
  ]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

// The library's spec format (tools/lib/author.mjs buildBase) from a campaign case: one language, zones that may carry
// extra fields (the tide that sinks them…), mechanic fields on the grid, characters with a portrait (`look`).
export function baseOf(spec, c) {
  const zoneName = (z) => (typeof z === "string" ? z : z.name);
  const lib = {
    map: c.map,
    zones: Object.fromEntries(Object.entries(c.zones).map(([letter, z]) => [letter, { it: zoneName(z) }])),
    textures: Object.fromEntries(
      Object.entries(c.zones)
        .filter(([, z]) => z?.texture)
        .map(([letter, z]) => [letter, z.texture])
    ),
    objects: knownObjects(c),
    cast: c.cast.map((m) => ({
      key: m.key,
      names: { it: m.name },
      icon: m.icon ?? (m.victim ? "victim" : "person1"),
      gender: GENDERS[m.gender] ?? m.gender ?? null,
      piece: m.piece,
      bio: { it: m.bio ?? "" },
      victim: !!m.victim,
    })),
    solution: c.solution,
    text: { it: { title: c.title } },
  };
  const { puzzle, ids } = buildBase(lib, "it");
  Object.assign(puzzle.grid, structuredClone(spec.grid ?? {}), structuredClone(c.grid ?? {}));
  // seals on cells: [[row, col, "anubis" | "ra"]]
  for (const [row, col, kind] of c.seals ?? [])
    if (!setSeal(puzzle.grid, row, col, kind)) throw new Error(`${c.key}: sigillo non valido in ${row},${col}`);
  // hidden roles: `roles` as the model has them (model/roles.js), `roleOf` = { castKey: roleId | null } the true answer
  if (c.roles) {
    puzzle.roles = structuredClone(c.roles);
    puzzle.solution.roles = Object.fromEntries(c.cast.map((m) => [ids[m.key], c.roleOf?.[m.key] ?? null]));
  }
  const letters = Object.keys(c.zones);
  puzzle.grid.zones.forEach((zone, i) => {
    const z = c.zones[letters[i]];
    if (z && typeof z === "object")
      for (const [k, v] of Object.entries(z)) if (!["name", "texture"].includes(k)) zone[k] = structuredClone(v);
  });
  for (const m of c.cast) {
    const character = puzzle.characters.find((x) => x.id === ids[m.key]);
    if (m.look) character.look = structuredClone(m.look);
    Object.assign(character, structuredClone(m.extra ?? {}));
  }
  if (spec.style === "book") contrastFloors(puzzle.grid);
  // stable ids, the same at every build (the clue unlocks of the pack refer to clue ids)
  const map = new Map();
  puzzle.id = `camp_${spec.key}_${c.key}`;
  puzzle.characters.forEach((x, i) => map.set(x.id, `c${i + 1}`));
  puzzle.grid.zones.forEach((z, i) => map.set(z.id, `z${i + 1}`));
  puzzle.grid.objects.forEach((o, i) => map.set(o.id, `o${i + 1}`));
  let json = JSON.stringify(puzzle);
  for (const [from, to] of map) json = json.split(`"${from}"`).join(`"${to}"`);
  return { puzzle: JSON.parse(json), ids: Object.fromEntries(Object.entries(ids).map(([k, v]) => [k, map.get(v)])) };
}

// the model's genders are "male" / "female": a spec may say "m" / "f"
const GENDERS = { m: "male", f: "female" };

export function finish(spec, c, base, clues) {
  const puzzle = structuredClone(base);
  puzzle.author = spec.author ?? "Sleuthary";
  puzzle.difficulty = c.difficulty ?? spec.level;
  setTense(puzzle, c.tense ?? spec.tense ?? "past");
  if (c.story) puzzle.story = c.story; // "theft": same rules, the victim is the one robbed
  clues.forEach((k, i) => {
    const clue = addClue(puzzle, k.characterId, k.type, k.params);
    clue.id = `k${i + 1}`;
    if (k.negate) clue.negate = true;
  });
  const victim = puzzle.characters.find((x) => x.isVictim);
  const vp = puzzle.solution.placements.find((p) => p.characterId === victim.id);
  let murdererId;
  if (puzzle.grid.clay || puzzle.grid.mate) {
    const pm = new Map(puzzle.solution.placements.map((p) => [p.characterId, { row: p.row, col: p.col }]));
    murdererId = (puzzle.grid.mate ? checkers : walkers)(puzzle, pm)[0];
  } else {
    const vzone = zoneOfCell(puzzle.grid, vp.row, vp.col);
    murdererId = puzzle.solution.placements.find(
      (p) => p.characterId !== victim.id && zoneOfCell(puzzle.grid, p.row, p.col) === vzone
    )?.characterId;
  }
  const murderer = murdererId ? puzzle.characters.find((x) => x.id === murdererId).name : "";
  const fill = (s = "") => s.replaceAll("{murderer}", murderer).replaceAll("{victim}", victim.name);
  puzzle.briefing = fill(c.briefing);
  puzzle.resolutionNote = fill(c.resolution);
  puzzle.createdAt = puzzle.updatedAt = Date.UTC(2026, 11, 1);
  puzzle.verifiedSolution = true;
  return { puzzle, murderer };
}

const levelOf = (puzzle) => {
  const result = humanSolve(puzzle, { maxWork: 5_000_000 });
  return { status: result.status, level: result.level ?? "easy", hardest: result.hardest };
};

// The clues of the mechanic in one case: the mechanic's own clue types, and the clues that speak of the spec's
// `mechanicObjects` (by type, "any gem", or by one object of that type on this map).
function mechanicTest(spec, base) {
  const types = new Set(spec.mechanicObjects ?? []);
  if (types.size === 0) return isMechanicClue;
  const objectIds = base.grid.objects.filter((o) => types.has(o.typeId)).map((o) => o.id);
  const marks = [...[...types].flatMap((type) => [`"objtype:${type}"`, `"objectTypeId":"${type}"`]), ...objectIds.map((id) => `"${id}"`)];
  return (clue) => isMechanicClue(clue) || marks.some((mark) => JSON.stringify(clue.params ?? {}).includes(mark));
}

// More true clues until everybody has one and there are as many per suspect as the books have (the case stays unique).
function topUp(clues, pool, suspectIds, perSuspect, draw, random) {
  const have = new Set(clues.map((k) => JSON.stringify([k.characterId, k.type, k.params, !!k.negate])));
  const add = (k) => {
    const key = k && JSON.stringify([k.characterId, k.type, k.params, !!k.negate]);
    if (!key || have.has(key)) return false;
    have.add(key);
    clues.push(k);
    return true;
  };
  for (const id of suspectIds) {
    if (clues.some((k) => k.characterId === id)) continue;
    const own = pool.filter((k) => k.characterId === id && !k.negate);
    for (let i = 0; i < 20 && !add(draw(own, random)[0]); i++);
  }
  const wanted = Math.round(perSuspect * suspectIds.length);
  for (let i = 0; i < 60 && clues.length < wanted; i++) add(draw(pool, random)[0]);
}

// -> { pack, report }: report = one line per case (seed, clues, level, hardest reasoning, murderer).
export async function buildCampaign(spec, { io, only = [], log = console.log }) {
  const seeds = (await io.readSeeds()) ?? {};
  const out = [];
  const report = [];
  for (const [index, original] of spec.cases.entries()) {
    const c = withIdolTwinBlocked(spec, original);
    const levels = c.levels ?? [spec.level];
    const mode = { ...MODES[c.mode ?? LEVEL_MODE[levels[levels.length - 1]] ?? "medium"] };
    const allowBase = mode.allowType;
    const { puzzle: base, ids } = baseOf(spec, c);
    const isMechanicClue = mechanicTest(spec, base);
    mode.allowType = (k) => isMechanicClue(k) || allowBase(k);
    const book = spec.style === "book";
    const level = levels[levels.length - 1];
    // (a wider choice and no redundancy kept on purpose: the weak clues of the books need more of them to close a case, and
    // the top-up below already brings them to the books' number)
    if (book) Object.assign(mode, { allowType: () => true, negateChance: 1, pruneChance: 1, sample: 24, draw: bookDraw(base, 24) });
    const victimKey = c.cast.find((m) => m.victim).key;
    if (base.grid.clay || c.clay) base.grid.clay = clayTrails(base.grid, spec, c, ids, victimKey);
    const idol = base.grid.idol === true;
    const notebook = base.grid.notebook === true;
    const forged = notebook && base.grid.forged === true;
    const minMechanic = c.minMechanic ?? (idol || notebook ? 0 : 1);
    if (idol && !Array.isArray(c.idol)) throw new Error(`${c.key}: con l'idolo serve idol: [riga, colonna]`);
    const madIds = new Set(
      idol
        ? Object.entries(c.solution)
            .filter(([key, [r, cc]]) => key !== victimKey && (r === c.idol[0] || cc === c.idol[1]))
            .map(([key]) => ids[key])
        : []
    );
    if (idol && madIds.size === 0) throw new Error(`${c.key}: nessuno vede l'idolo (stessa riga o colonna)`);
    if (idol && Object.values(c.solution).some(([r, cc]) => r === c.idol[0] && cc === c.idol[1]))
      throw new Error(`${c.key}: l'idolo è su una casella occupata`);
    const withoutKey = (obj) => Object.fromEntries(Object.entries(obj).filter(([k]) => k !== victimKey));
    // (in a gem rush the victim grabs gems too: the clues are judged with her on the map, and never speak of her)
    const gems = base.grid.gems === true;
    const vless = gems ? base : withoutVictim(base);
    const idsNoV = withoutKey(ids);
    const fullPlacements = new Map(Object.entries(c.solution).map(([key, [row, col]]) => [ids[key], { row, col }]));
    const suspects = new Map([...fullPlacements].filter(([id]) => id !== ids[victimKey]));
    // (a forged notebook needs pages to judge who can be the murderer: the empty case is looked at without it)
    const options = victimCellOptions(forgedOff(base), suspects);
    if (options !== 1) throw new Error(`${c.key}: con i sospettati piazzati la vittima ha ${options} caselle possibili (deve essere 1)`);
    const aboutVictim = (k) => k.characterId === ids[victimKey] || JSON.stringify(k.params ?? {}).includes(`"${ids[victimKey]}"`);
    // (and never of a gem as if it were a piece of furniture, «next to a gem»: what counts is who grabbed it)
    const gemIds = base.grid.objects.filter((o) => o.typeId === "gem").map((o) => `"${o.id}"`);
    const aboutGem = (k) => ['"gem"', '"objtype:gem"', ...gemIds].some((mark) => JSON.stringify(k.params ?? {}).includes(mark));
    let pool = trueClues(vless, gems ? ids : idsNoV, gems ? c.solution : withoutKey(c.solution)).filter(
      (k) => !BANNED_TYPES.has(k.type) && !(gems && (aboutVictim(k) || aboutGem(k))) && holdsIn(k, base, fullPlacements)
    );
    // the book style: the mechanic's clues apart (1 or 2 of them in each case), the others only as the books say them
    const mechanicClues = pool.filter(
      (k) => isMechanicClue(k) && (MECHANIC_TYPES.has(narrowClue(k).type) || MECHANIC_TYPES.has(k.type) || bookAllows(k, vless))
    );
    if (book) pool = pool.filter((k) => !isMechanicClue(k) && bookAllows(k, vless));
    // the mad ones (who see the idol) say only false things: their true clues turned around
    if (idol) pool = pool.map((k) => (madIds.has(k.characterId) ? flip(k) : k));
    // the torn notebook: one page about each suspect (never naming them twice), the rest are clues about nobody
    const murdererKey = (() => {
      const vzone = zoneOfCell(base.grid, ...c.solution[victimKey]);
      return Object.keys(c.solution).find((key) => key !== victimKey && zoneOfCell(base.grid, ...c.solution[key]) === vzone);
    })();
    const pagesBy = notebook
      ? Object.fromEntries(
          Object.keys(idsNoV).map((key) => {
            const id = ids[key];
            const own = pool.filter((k) => k.characterId === id && !names({ params: k.params }, id));
            return [key, own];
          })
        )
      : null;
    const notebookPool = pool;
    if (notebook) pool = pool.filter((k) => !k.characterId);
    const mechanicPool = book ? mechanicClues.length : pool.filter(isMechanicClue).length;
    if (mechanicPool === 0 && minMechanic > 0) throw new Error(`${c.key}: nessun indizio della meccanica è vero in questa soluzione`);
    // (a notebook's pages are drawn from the whole pool: it is part of the fingerprint too)
    const key = fingerprint(spec, c, notebook ? notebookPool : pool);
    const stored = seeds[c.key]?.key === key ? seeds[c.key] : null;
    const rebuild = only.length > 0 && only.includes(c.key);
    const tries = c.tries ?? 400;
    const start = c.seed ?? 1;
    // the stored seed first; should it no longer pass (the engine changed), the search goes on from the start
    const range = Array.from({ length: tries }, (_, i) => start + i);
    // (a changed fingerprint — only the texts, say — still tries the seed that passed before: it usually still does)
    const previous = stored ?? seeds[c.key] ?? null;
    const order = previous && !rebuild ? [previous.seed, ...range.filter((seed) => seed !== previous.seed)] : range;
    // clues every set holds, about nobody (the rules of the evening: «in ogni stanza al massimo due persone»…)
    const given = (c.given ?? []).map((k) => ({
      type: k.type,
      params: structuredClone(k.params ?? {}),
      negate: !!k.negate,
      characterId: null,
    }));
    for (const k of given) if (!holdsIn(k, base, fullPlacements)) throw new Error(`${c.key}: l'indizio fisso ${k.type} è falso`);
    const phrases = notebook && c.tightPages ? phraseJudge(base) : null;
    let chosen = null;
    const why = {};
    const skip = (reason) => (why[reason] = (why[reason] ?? 0) + 1);
    for (const seed of order) {
      let clues;
      if (notebook) {
        // 1. an ordinary case first (clues with their owner shown), then 2. each suspect's clues become their page, and
        // 3. while the anonymous pages leave room, more true things are added to them (a page naming somebody else tells
        // who did NOT write it: that is what tells people apart)
        const pick = rng(seed * 104729 + 7);
        // (a forged page is judged with the victim on the board: her room is what says who the murderer, the forger, can be)
        const judged = forged ? base : vless;
        const composed = await composeClues(withoutNotebook(vless), notebookPool, { random: rng(seed), ...mode, fixed: given });
        const plain = composed && [...given, ...composed];
        if (!plain) {
          skip("composizione fallita");
          continue;
        }
        const partsBy = Object.fromEntries(Object.keys(pagesBy).map((key) => [key, plain.filter((k) => k.characterId === ids[key])]));
        const generic = plain.filter((k) => !k.characterId);
        const others = (k) => Object.values(idsNoV).some((id) => id !== k.characterId && names({ params: k.params }, id));
        const more = (key) => {
          const used = new Set(partsBy[key].map((k) => JSON.stringify([k.type, k.params, !!k.negate])));
          // («a nord di Lucrezia, a una riga a nord di Lucrezia»: the same thing twice on one page)
          const again = (k) =>
            k.type === "directionDistance" &&
            partsBy[key].some(
              (x) => x.type === k.type && x.params.targetId === k.params.targetId && x.params.direction === k.params.direction
            );
          const left = pagesBy[key].filter(
            (k) => !used.has(JSON.stringify([k.type, k.params, !!k.negate])) && !again(k) && (!k.negate || pick() < 0.4)
          );
          const naming = left.filter(others);
          const from = naming.length > 0 && pick() < (c.pageNaming ?? 0.7) ? naming : left;
          const draw = () => (from.length > 0 ? from[Math.floor(pick() * from.length)] : null);
          if (!phrases) return draw();
          for (let i = 0; i < 25; i++) {
            const k = draw();
            if (k && idleOn(key, [...partsBy[key], k]).length === 0) return k;
          }
          return null;
        };
        // (as the page is read: the forger's one says the opposite)
        const idleOn = (key, parts) => phrases.idle(forged && key === murdererKey ? parts.map(flip) : parts);
        if (phrases)
          for (const key of Object.keys(partsBy)) {
            const idle = idleOn(key, partsBy[key]);
            partsBy[key] = partsBy[key].filter((_, i) => !idle.includes(i));
          }
        for (const key of Object.keys(partsBy)) if (partsBy[key].length === 0) partsBy[key].push(more(key));
        if (Object.values(partsBy).some((parts) => parts.includes(null))) {
          skip("pagina senza niente da dire");
          continue;
        }
        const pagesNow = () =>
          Object.entries(partsBy).map(([key, parts]) => pageOf(forged && key === murdererKey ? parts.map(flip) : parts));
        let ok = false;
        for (let step = 0; step <= (c.pageSteps ?? 16); step++) {
          if (
            checkUniqueness(withClues(judged, [...pagesNow(), ...generic]), { maxSolutions: 2, forwardCheck: true }).solutionCount === 1
          ) {
            ok = true;
            break;
          }
          const open = Object.keys(partsBy).filter((key) => partsBy[key].length < (c.maxPageParts ?? 4));
          if (open.length === 0) break;
          const key = open[Math.floor(pick() * open.length)];
          const extra = more(key);
          if (extra) partsBy[key].push(extra);
        }
        clues = [...pagesNow(), ...generic];
        if (!ok) {
          // still room: clues about nobody, added by the composer on top of the pages
          const rest = await composeClues(judged, pool, { random: rng(seed + 1), ...mode, fixed: clues });
          if (!rest) {
            skip("pagine ambigue");
            continue;
          }
          clues = [...clues, ...rest];
        }
      } else if (idol) {
        // every mad one says at least one (false) thing: else the idol has nothing to do
        const pick = rng(seed * 7907 + 3);
        // (and so does everybody else, true things: an idol that fits elsewhere too would make an ending to argue about)
        const fixed = Object.values(idsNoV).map((id) => {
          const own = pool.filter((k) => k.characterId === id && (!k.negate || pick() < 0.5));
          return own[Math.floor(pick() * own.length)];
        });
        if (fixed.some((k) => !k)) throw new Error(`${c.key}: qualcuno non ha indizi possibili`);
        // (on the whole case: without the victim the idol could stand on her empty cell)
        const rest = await composeClues(base, pool, { random: rng(seed), ...mode, fixed });
        clues = rest && [...fixed, ...rest];
      } else if (book) {
        const pick = rng(seed * 7919 + 1);
        const fixed = [...given];
        // one or two clues of the mechanic (none where the mechanic is a rule of the map: mate, floors without such clues)
        // (an essential mechanic starts with more of them than it needs: the spare ones are dropped below)
        const least = c.essential ? (c.essential.clues ?? ESSENTIAL_CLUES) + (c.essential.spare ?? 4) : minMechanic;
        const wanted = mechanicClues.length === 0 ? 0 : Math.max(least, pick() < 0.5 ? 1 : 2);
        const mech = mechanicClues.filter((k) => !(c.essential && clumsy([k])) && (!k.negate || pick() < (c.essential ? 0.4 : 0.15)));
        while (fixed.length < wanted + given.length && mech.length > 0) fixed.push(mech.splice(Math.floor(pick() * mech.length), 1)[0]);
        const rest = await composeClues(vless, pool, { random: rng(seed), ...mode, fixed });
        clues = rest && [...fixed, ...rest];
        if (clues && c.essential) {
          const count = (set, max) => checkUniqueness(withClues(base, set), { maxSolutions: max, forwardCheck: true }).solutionCount;
          if (count(clues, 2) !== 1) {
            skip("soluzione non unica");
            continue;
          }
          clues = distill(clues, isMechanicClue, count, pick);
          const people = Object.values(idsNoV);
          const ok = clues.filter(isMechanicClue).length >= (c.essential.clues ?? ESSENTIAL_CLUES);
          if (!ok || !giveEveryoneAClue(clues, pool, people, isMechanicClue, count, pick)) {
            skip(ok ? "qualcuno senza indizi" : "pochi indizi della meccanica");
            continue;
          }
          const reason = notEssential(clues, isMechanicClue, count, c.essential === true ? {} : c.essential);
          if (reason) {
            skip(reason);
            continue;
          }
        } else if (clues) topUp(clues, pool, Object.values(idsNoV), BOOK_CLUES_PER_SUSPECT[level] ?? 1.2, mode.draw, pick);
      } else {
        const rest = await composeClues(vless, pool, { random: rng(seed), ...mode, fixed: given });
        clues = rest && [...given, ...rest];
      }
      // the composer rarely picks enough clues of the mechanic on its own: then the same seed again, with some of them fixed
      if (!book && !notebook && clues && clues.filter(isMechanicClue).length < minMechanic) {
        const pick = rng(seed * 7919 + 1);
        const mech = pool.filter((k) => isMechanicClue(k) && (!k.negate || pick() < mode.negateChance));
        const fixed = [...given];
        while (fixed.length < minMechanic + given.length && mech.length > 0)
          fixed.push(mech.splice(Math.floor(pick() * mech.length), 1)[0]);
        const rest = await composeClues(vless, pool, { random: rng(seed), ...mode, fixed });
        clues = rest && [...fixed, ...rest];
      }
      if (!clues) {
        skip("composizione fallita");
        continue;
      }
      // «tra Gilbert e Gilbert»: the same target twice says nothing a reader can follow
      if (/"targetAId":("[^"]*"),"targetBId":\1/.test(JSON.stringify(clues))) {
        skip("bersaglio doppio");
        continue;
      }
      const m = measure(vless, clues, idsNoV);
      if (!Object.values(m.perChar).every((n) => n >= 1) && (c.everyoneHasClues ?? true)) {
        skip("qualcuno senza indizi");
        continue;
      }
      const used = new Set(clues.map((k) => narrowClue(k).type).concat(clues.map((k) => k.type)));
      if (!(c.require ?? []).every((type) => used.has(type))) {
        skip("tipi richiesti mancanti");
        continue;
      }
      if (clues.filter(isMechanicClue).length < minMechanic) {
        skip("pochi indizi della meccanica");
        continue;
      }
      if (m.nClues > (book ? 4 : 3) * m.nChars + 3) {
        skip("troppi indizi");
        continue;
      }
      const { puzzle } = finish(spec, c, base, clues);
      if (checkUniqueness(puzzle, { maxSolutions: 2, forwardCheck: true }).solutionCount !== 1) {
        skip("soluzione non unica");
        continue;
      }
      if (idol) {
        const checks = puzzle.clues.map((clue) => ({ clue, predicate: buildPredicate(clue, puzzle) }));
        const spots = idolCellsFor(puzzle, checks, fullPlacements);
        if (spots.length !== 1 || spots[0].row !== c.idol[0] || spots[0].col !== c.idol[1]) {
          skip("idolo non individuabile");
          continue;
        }
      }
      const measured = levelOf(puzzle);
      if (measured.status !== "solved" || !levels.includes(measured.level)) {
        skip(`livello ${measured.status === "solved" ? `${measured.level} (${measured.hardest})` : measured.status}`);
        continue;
      }
      if (c.hardest && !c.hardest.includes(measured.hardest)) {
        skip(`ragionamento ${measured.hardest}`);
        continue;
      }
      if (c.maxRedundant != null && (await verify(puzzle)).redundant > c.maxRedundant) {
        skip("troppi indizi superflui");
        continue;
      }
      chosen = { clues, seed, measured };
      break;
    }
    if (!chosen)
      throw new Error(
        `${c.key}: nessun seme (${order.length} provati) dà un caso unico di livello ${levels.join("/")} con la meccanica (meccanica possibile: ${mechanicPool} indizi; scartati: ${JSON.stringify(why)})`
      );
    seeds[c.key] = { seed: chosen.seed, key };
    await io.writeSeeds(seeds);

    const { puzzle, murderer } = finish(spec, c, base, chosen.clues);
    const { redundant } = await verify(puzzle);
    const rules = houseRuleProblems(puzzle, "it", { anyVictimName: spec.anyVictimName });
    if (rules.length > 0) throw new Error(`${c.key}: ${rules.join("; ")}`);
    const mechanic = puzzle.clues.filter(isMechanicClue);
    out.push({ c, puzzle, mechanic, notebook });
    const line = {
      n: index + 1,
      key: c.key,
      title: c.title,
      size: `${c.map.length}×${c.map[0].length}`,
      seed: chosen.seed,
      clues: puzzle.clues.length,
      mechanic: idol
        ? `${madIds.size} folli`
        : notebook
          ? `${Object.keys(pagesBy).length} pagine${forged ? ", una falsa" : ""}`
          : mechanic.length,
      level: chosen.measured.level,
      hardest: chosen.measured.hardest,
      redundant,
      murderer,
    };
    report.push(line);
    log(
      `${String(line.n).padStart(2)} ${c.key.padEnd(14)} ${line.size} seed=${line.seed} indizi=${line.clues} meccanica=${line.mechanic} livello=${line.level} (${line.hardest}) superflui=${redundant} assassino=${murderer}`
    );
  }

  // hidden clues: n mechanic clues of a case wait for an earlier case
  const cases = out.map(({ c, puzzle, mechanic, notebook }) => {
    const entry = { key: c.key, label: c.label ?? c.title, puzzle };
    if (c.intro) entry.intro = c.intro;
    if (c.outro) entry.outro = c.outro;
    const unlocks = {};
    // (never a page of a torn notebook: each suspect must have theirs in sight)
    const free = notebook
      ? puzzle.clues.filter((k) => !k.characterId)
      : [...mechanic, ...puzzle.clues.filter((k) => !mechanic.includes(k))];
    for (const [byKey, n] of Object.entries(c.reveals ?? {}))
      for (let i = 0; i < n && free.length > 0; i++) unlocks[free.shift().id] = byKey;
    if (Object.keys(unlocks).length > 0) entry.unlocks = unlocks;
    return entry;
  });
  const pack = { format: PACK_FORMAT, version: PACK_VERSION, key: spec.key, title: spec.title, cases };
  if (spec.description) pack.description = spec.description;
  if (spec.finale) pack.finale = spec.finale;
  const { errors } = parsePack(structuredClone(pack));
  if (errors.length > 0) throw new Error("pacchetto non valido: " + errors.join(" · "));
  return { pack, report };
}

export { levelIndex };
