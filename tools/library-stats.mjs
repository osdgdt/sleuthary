// `node tools/library-stats.mjs <folder of the private repository> [--jobs=4] [--write]`
//
// The collections of the books in numbers, all their cases, copied or not: how big the maps are, how many people, rooms and pieces of
// furniture, which clues, how the human solver gets through them. With --write it goes to passaggi/biblioteca.json (one record per case,
// kept by its fingerprint: only the cases that changed are worked out again).
// Only numbers and kinds come out: no name, no sentence, no map. It writes only inside that folder.
globalThis.__SLEUTHARY_LANG__ = "it";
import { writeFileSync } from "node:fs";
import { cpus } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installLocalStorage } from "../test/node/shims.mjs";

installLocalStorage();
const { fingerprint, readCollections, recordsOf, sizesOf } = await import("./lib/private-cases.mjs");
const VERSION = 1; // to be raised when what is worked out for a case changes
const SOLVE_MS = 60_000; // the solver on a whole case, trying too
const REASON_MS = 10_000; // and only reasoning (as in book-report.mjs)

// What a case is made of. `mentions`: how many clues speak of each kind of furniture.
export async function shapeOf(puzzle) {
  const { familyIdOf } = await import("../src/model/clueFamilies.js");
  const { isEdgeObjectType } = await import("../src/model/icons.js");
  const count = (list) => {
    const out = {};
    for (const x of list) out[x] = (out[x] ?? 0) + 1;
    return out;
  };
  const { grid, clues } = puzzle;
  const typesIn = (clue) => {
    const text = JSON.stringify(clue.params ?? {});
    const found = [...text.matchAll(/"objtype:([^"]+)"|"objectTypeId":"([^"]+)"/g)].map((m) => m[1] ?? m[2]);
    return [...new Set(found)];
  };
  const here = grid.objects.map((o) => o.typeId);
  const cells = count(grid.cells.flat().flatMap((c) => (c.zoneId && !c.blocked ? [c.zoneId] : [])));
  return {
    rows: grid.size.rows,
    cols: grid.size.cols,
    people: puzzle.characters.length,
    rooms: Object.values(cells).sort((a, b) => b - a),
    furniture: count(here.filter((type) => !isEdgeObjectType(type))),
    edges: count(here.filter((type) => isEdgeObjectType(type))),
    mentions: count(clues.flatMap(typesIn)),
    clues: clues.map((c) => ({ type: c.type, family: familyIdOf(c.type), scene: !c.characterId, not: !!c.negate })),
    roles: (puzzle.roles?.list ?? puzzle.roles?.defs ?? []).length,
    difficulty: puzzle.difficulty ?? null,
    solution: !!puzzle.walkthrough,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const folder = args.find((a) => !a.startsWith("--"));
  if (!folder) {
    console.error("Uso: node tools/library-stats.mjs <cartella del repository privato> [--jobs=4] [--write]");
    process.exit(1);
  }
  const cases = readCollections(folder).map((c) => ({
    ...c,
    key: fingerprint(VERSION, c.puzzle.clues, c.puzzle.grid, c.puzzle.roles ?? null, c.puzzle.characters.length),
  }));
  if (process.env.LIBRARY_STATS_IDS !== undefined) {
    const { humanSolve } = await import("../src/solver/techniques/engine.js");
    const wanted = new Set(JSON.parse(process.env.LIBRARY_STATS_IDS));
    for (const { id, key, collection, number, puzzle } of cases.filter((c) => wanted.has(c.id))) {
      const started = performance.now();
      const whole = humanSolve(puzzle, { deadline: started + SOLVE_MS });
      const ms = Math.round(performance.now() - started);
      const reasoned = humanSolve(puzzle, { maxLevel: "hard", deadline: performance.now() + REASON_MS });
      process.send({
        id,
        key,
        collection,
        number,
        ...(await shapeOf(puzzle)),
        solver: { status: whole.status, level: whole.level, hardest: whole.hardest, steps: whole.steps.length, counts: whole.counts, ms },
        reasoned: { status: reasoned.status, placed: reasoned.placements.size },
      });
    }
    process.disconnect();
  } else {
    const file = path.join(folder, "passaggi", "biblioteca.json");
    const jobs = Number(args.find((a) => a.startsWith("--jobs="))?.slice(7) ?? cpus().length);
    const told = (r) =>
      `${r.id}: ${r.solver.status} in ${r.solver.steps} passi, ${r.solver.ms} ms; ragionando ${r.reasoned.placed}/${r.people}`;
    const { records, fresh } = await recordsOf(cases, { file, script: process.argv[1], args, variable: "LIBRARY_STATS_IDS", jobs, told });
    const { CLUE_FAMILIES } = await import("../src/model/clueFamilies.js");
    const { CLUE_TYPES } = await import("../src/model/clueTypes.js");
    const { OBJECT_TYPES } = await import("../src/model/icons.js");
    const { TECHNIQUES } = await import("../src/solver/techniques/catalog.js");
    const { techniqueName } = await import("../src/solver/techniques/names.js");
    const objects = new Set(records.flatMap((r) => [...Object.keys(r.furniture), ...Object.keys(r.edges), ...Object.keys(r.mentions)]));
    const labels = {
      types: Object.fromEntries(Object.entries(CLUE_TYPES).map(([id, def]) => [id, def.label ?? id])),
      families: Object.fromEntries(CLUE_FAMILIES.map((f) => [f.id, f.title()])),
      objects: Object.fromEntries([...objects].map((id) => [id, OBJECT_TYPES[id]?.label ?? id])),
      techniques: Object.fromEntries(TECHNIQUES.map((x) => [x.id, techniqueName(x.id)])),
      levels: Object.fromEntries(TECHNIQUES.map((x) => [x.id, x.level])),
    };
    const text = JSON.stringify({ format: "murdoku-library-stats", version: VERSION, sizes: sizesOf(cases), labels, cases: records });
    if (args.includes("--write")) writeFileSync(file, `${text}\n`);
    else console.log(text);
    console.error(`${records.length} casi, ${fresh} nuovi`);
  }
}
