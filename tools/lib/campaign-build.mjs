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
//     minMechanic?, require?, seed?, tries?, tense?, grid?, reveals?: { [caseKey]: n } }
//   `reveals` (on the last case, usually): n of its mechanic clues are hidden until the named earlier case is solved.
// `io.readSeeds/writeSeeds` remember the seed that passed, per case, so a rebuild is fast and identical.
import { buildBase, trueClues, composeClues, measure, verify, rng, addClue, withoutVictim, holdsIn, victimCellOptions } from "./author.mjs";
import { houseRuleProblems } from "./case-report.mjs";
const { setTense } = await import("../../src/model/puzzle.js");
const { checkUniqueness } = await import("../../src/solver/validator.js");
const { zoneOfCell } = await import("../../src/model/grid.js");
const { MODES } = await import("../../src/solver/composer.js");
const { humanSolve, levelIndex } = await import("../../src/solver/techniques/engine.js");
const { CLUE_TYPES } = await import("../../src/model/clueTypes.js");
const { narrowClue } = await import("../../src/model/clueUpgrade.js");
const { PACK_FORMAT, PACK_VERSION, parsePack } = await import("../../src/campaign/campaignPack.js");

export const CAMPAIGN_GENERATOR_VERSION = 1;
const BANNED_TYPES = new Set(["closerTo"]);
const MECHANIC_FLAGS = ["rings", "tides", "clay", "idol", "notebook", "lights", "mate", "timeline"];
const LEVEL_MODE = { easy: "easy", medium: "medium", hard: "hard", expert: "expert" };

// The clue types that only exist with a mechanic (the ones `suggestions.js` offers only when the map has it).
export const MECHANIC_TYPES = new Set(
  Object.entries(CLUE_TYPES)
    .filter(([, def]) => MECHANIC_FLAGS.some((flag) => def[flag]))
    .map(([type]) => type)
);
export const isMechanicClue = (clue) => MECHANIC_TYPES.has(clue.type) || MECHANIC_TYPES.has(narrowClue(clue).type);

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
function baseOf(spec, c) {
  const zoneName = (z) => (typeof z === "string" ? z : z.name);
  const lib = {
    map: c.map,
    zones: Object.fromEntries(Object.entries(c.zones).map(([letter, z]) => [letter, { it: zoneName(z) }])),
    textures: Object.fromEntries(
      Object.entries(c.zones)
        .filter(([, z]) => z?.texture)
        .map(([letter, z]) => [letter, z.texture])
    ),
    objects: c.objects ?? [],
    cast: c.cast.map((m) => ({
      key: m.key,
      names: { it: m.name },
      icon: m.icon ?? (m.victim ? "victim" : "person1"),
      gender: m.gender ?? null,
      bio: { it: m.bio ?? "" },
      victim: !!m.victim,
    })),
    solution: c.solution,
    text: { it: { title: c.title } },
  };
  const { puzzle, ids } = buildBase(lib, "it");
  Object.assign(puzzle.grid, structuredClone(spec.grid ?? {}), structuredClone(c.grid ?? {}));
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

function finish(spec, c, base, clues) {
  const puzzle = structuredClone(base);
  puzzle.author = spec.author ?? "Sleuthary";
  puzzle.difficulty = c.difficulty ?? spec.level;
  setTense(puzzle, c.tense ?? spec.tense ?? "past");
  clues.forEach((k, i) => {
    const clue = addClue(puzzle, k.characterId, k.type, k.params);
    clue.id = `k${i + 1}`;
    if (k.negate) clue.negate = true;
  });
  const victim = puzzle.characters.find((x) => x.isVictim);
  const vp = puzzle.solution.placements.find((p) => p.characterId === victim.id);
  const vzone = zoneOfCell(puzzle.grid, vp.row, vp.col);
  const other = puzzle.solution.placements.find((p) => p.characterId !== victim.id && zoneOfCell(puzzle.grid, p.row, p.col) === vzone);
  const murderer = other ? puzzle.characters.find((x) => x.id === other.characterId).name : "";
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

// -> { pack, report }: report = one line per case (seed, clues, level, hardest reasoning, murderer).
export async function buildCampaign(spec, { io, only = [], log = console.log }) {
  const seeds = (await io.readSeeds()) ?? {};
  const out = [];
  const report = [];
  for (const [index, c] of spec.cases.entries()) {
    const levels = c.levels ?? [spec.level];
    const mode = { ...MODES[c.mode ?? LEVEL_MODE[levels[levels.length - 1]] ?? "medium"] };
    const allowBase = mode.allowType;
    mode.allowType = (k) => isMechanicClue(k) || allowBase(k);
    const { puzzle: base, ids } = baseOf(spec, c);
    const victimKey = c.cast.find((m) => m.victim).key;
    const withoutKey = (obj) => Object.fromEntries(Object.entries(obj).filter(([k]) => k !== victimKey));
    const vless = withoutVictim(base);
    const idsNoV = withoutKey(ids);
    const fullPlacements = new Map(Object.entries(c.solution).map(([key, [row, col]]) => [ids[key], { row, col }]));
    const suspects = new Map([...fullPlacements].filter(([id]) => id !== ids[victimKey]));
    const options = victimCellOptions(base, suspects);
    if (options !== 1) throw new Error(`${c.key}: con i sospettati piazzati la vittima ha ${options} caselle possibili (deve essere 1)`);
    const pool = trueClues(vless, idsNoV, withoutKey(c.solution)).filter(
      (k) => !BANNED_TYPES.has(k.type) && holdsIn(k, base, fullPlacements)
    );
    const mechanicPool = pool.filter(isMechanicClue).length;
    if (mechanicPool === 0 && (c.minMechanic ?? 1) > 0)
      throw new Error(`${c.key}: nessun indizio della meccanica è vero in questa soluzione`);
    const key = fingerprint(spec, c, pool);
    const stored = seeds[c.key]?.key === key ? seeds[c.key] : null;
    const rebuild = only.length > 0 && only.includes(c.key);
    const tries = c.tries ?? 400;
    const start = c.seed ?? 1;
    const order = stored && !rebuild ? [stored.seed] : Array.from({ length: tries }, (_, i) => start + i);
    let chosen = null;
    const why = {};
    const skip = (reason) => (why[reason] = (why[reason] ?? 0) + 1);
    for (const seed of order) {
      let clues = await composeClues(vless, pool, { random: rng(seed), ...mode });
      // the composer rarely picks enough clues of the mechanic on its own: then the same seed again, with some of them fixed
      if (clues && clues.filter(isMechanicClue).length < (c.minMechanic ?? 1)) {
        const pick = rng(seed * 7919 + 1);
        const mech = pool.filter((k) => isMechanicClue(k) && (!k.negate || pick() < mode.negateChance));
        const fixed = [];
        while (fixed.length < (c.minMechanic ?? 1) && mech.length > 0) fixed.push(mech.splice(Math.floor(pick() * mech.length), 1)[0]);
        const rest = await composeClues(vless, pool, { random: rng(seed), ...mode, fixed });
        clues = rest && [...fixed, ...rest];
      }
      if (!clues) {
        skip("composizione fallita");
        continue;
      }
      const m = measure(vless, clues, idsNoV);
      if (!Object.values(m.perChar).every((n) => n >= 1)) {
        skip("qualcuno senza indizi");
        continue;
      }
      const used = new Set(clues.map((k) => narrowClue(k).type).concat(clues.map((k) => k.type)));
      if (!(c.require ?? []).every((type) => used.has(type))) {
        skip("tipi richiesti mancanti");
        continue;
      }
      if (clues.filter(isMechanicClue).length < (c.minMechanic ?? 1)) {
        skip("pochi indizi della meccanica");
        continue;
      }
      if (m.nClues > 3 * m.nChars + 3) {
        skip("troppi indizi");
        continue;
      }
      const { puzzle } = finish(spec, c, base, clues);
      if (checkUniqueness(puzzle, { maxSolutions: 2, forwardCheck: true }).solutionCount !== 1) {
        skip("soluzione non unica");
        continue;
      }
      const measured = levelOf(puzzle);
      if (measured.status !== "solved" || !levels.includes(measured.level)) {
        skip(`livello ${measured.status === "solved" ? measured.level : measured.status}`);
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
    const rules = houseRuleProblems(puzzle, "it");
    if (rules.length > 0) throw new Error(`${c.key}: ${rules.join("; ")}`);
    const mechanic = puzzle.clues.filter(isMechanicClue);
    out.push({ c, puzzle, mechanic });
    const line = {
      n: index + 1,
      key: c.key,
      title: c.title,
      size: `${c.map.length}×${c.map[0].length}`,
      seed: chosen.seed,
      clues: puzzle.clues.length,
      mechanic: mechanic.length,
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
  const cases = out.map(({ c, puzzle, mechanic }) => {
    const entry = { key: c.key, label: c.label ?? c.title, puzzle };
    if (c.intro) entry.intro = c.intro;
    if (c.outro) entry.outro = c.outro;
    const unlocks = {};
    const free = [...mechanic, ...puzzle.clues.filter((k) => !isMechanicClue(k))];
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
