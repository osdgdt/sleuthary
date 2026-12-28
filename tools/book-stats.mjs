// `node tools/book-stats.mjs <folder of the private repository> [--jobs=4] [--write]`
//
// How a book reasons, in numbers: from every solution copied with «📖 Passaggi» (passaggi/<collection>/<number>.json) or already written in
// the collections (`walkthrough`). For each case: its steps, what each fact says, the clues and the earlier facts it follows from, when
// each person finds their place; and the same case solved by the human solver, to compare. With --write it goes to
// passaggi/statistiche.json (one record per case, kept by the fingerprint of its steps: only the new cases are worked out again).
// Only numbers and the kinds of clues come out: no name, no sentence, no map. It writes only inside that folder.
globalThis.__SLEUTHARY_LANG__ = "it";
import { fork } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installLocalStorage } from "../test/node/shims.mjs";

installLocalStorage();
const args = process.argv.slice(2);
const flag = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? fallback;
const folder = args.find((a) => !a.startsWith("--"));
if (!folder) {
  console.error("Uso: node tools/book-stats.mjs <cartella del repository privato> [--jobs=4] [--write]");
  process.exit(1);
}
const VERSION = 3; // to be raised when what is worked out for a case changes
const SOLVE_MS = 60_000; // time for the human solver on a whole case
const FACT_MS = 15_000; // and on a fact
const OUT = path.join(folder, "passaggi", "statistiche.json");

const { migratePuzzle } = await import("../src/model/migrations.js");
const { bookFromWalkthrough, bookProgress, domainsAt, standableCells } = await import("../src/model/bookSteps.js");

function readCases() {
  const cases = [];
  const sizes = {};
  for (const file of readdirSync(folder).filter((f) => f.endsWith("-raccolta.json"))) {
    const { title, cases: list } = JSON.parse(readFileSync(path.join(folder, file), "utf8"));
    const collection = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    sizes[collection] = list.length;
    list.forEach((puzzle, i) => {
      migratePuzzle(puzzle);
      const copied = path.join(folder, "passaggi", collection, `${String(i + 1).padStart(3, "0")}.json`);
      const record = existsSync(copied) ? JSON.parse(readFileSync(copied, "utf8")) : null;
      const book = record?.book ?? (puzzle.walkthrough ? bookFromWalkthrough(puzzle, puzzle.walkthrough) : null);
      if (!book?.steps.length) return;
      const key = createHash("sha1")
        .update(JSON.stringify([VERSION, puzzle.clues, puzzle.grid, book]))
        .digest("hex")
        .slice(0, 16);
      cases.push({
        id: `${collection}/${i + 1}`,
        collection,
        number: i + 1,
        of: list.length,
        puzzle,
        book,
        key,
        copiedAt: record?.editedAt ?? null,
      });
    });
  }
  return { cases, sizes };
}

// ---- one worker: every `jobs`-th case --------------------------------------------------------------------------------------
if (process.env.BOOK_STATS_IDS !== undefined) {
  const { humanSolve } = await import("../src/solver/techniques/engine.js");
  const { reachOf } = await import("../src/solver/deductions/reach.js");
  const { findPremises } = await import("../src/solver/deductions/fromSolver.js");
  const { familyIdOf } = await import("../src/model/clueFamilies.js");
  const wanted = new Set(JSON.parse(process.env.BOOK_STATS_IDS));
  for (const { id, collection, number, of, puzzle, book, key, copiedAt } of readCases().cases.filter((c) => wanted.has(c.id))) {
    const clueOf = new Map(puzzle.clues.map((c) => [c.id, c]));
    const groupOf = new Map(book.groups.flatMap((group, i) => group.steps.map((stepId) => [stepId, i])));
    const victim = puzzle.characters.find((c) => c.isVictim)?.id;
    const at = new Map(book.steps.map((step, i) => [step.id, i]));
    const depth = new Map();
    const facts = book.steps.map((step, i) => {
      const { conclusion } = step;
      const before = book.steps.slice(0, i);
      const own = puzzle.clues.filter((c) => c.characterId && c.characterId === conclusion.characterId).map((c) => c.id);
      const cited = step.premises?.clues ?? [];
      // (a step copied on the page has its premises already found there; a solution written in the collection cites everything before)
      const premises =
        (copiedAt && cited.length + (step.premises?.steps?.length ?? 0) > 0 ? step.premises : null) ??
        findPremises(puzzle, {
          conclusion,
          scope: before.map((s) => ({ id: s.id, fact: s.conclusion })),
          clueIds: cited.length > 0 ? cited : own,
          maxWork: 1_500_000,
          trialWork: 6_000,
        });
      const steps = (premises?.steps ?? []).filter((n) => at.has(n) && at.get(n) < i);
      depth.set(step.id, 1 + Math.max(0, ...steps.map((n) => depth.get(n) ?? 0)));
      const cellsLeft = (stepId) => domainsAt(puzzle, book, stepId)?.get(conclusion.characterId)?.size ?? null;
      const cells = conclusion.cells?.length ?? 0;
      const reach = reachOf(puzzle, { facts: before.map((s) => s.conclusion), conclusion, deadline: performance.now() + FACT_MS });
      return {
        type: conclusion.type,
        group: groupOf.get(step.id) ?? null,
        trial: step.rule === "hypothesis",
        // how many cells the person had before it, and after
        before: conclusion.characterId ? (i > 0 ? cellsLeft(before.at(-1).id) : standableCells(puzzle.grid).length) : null,
        after: conclusion.characterId ? cellsLeft(step.id) : null,
        cells,
        known: !!premises,
        clues: (premises?.clues ?? []).map((c) => clueOf.get(c)?.type).filter(Boolean),
        ownClue: (premises?.clues ?? []).some((c) => own.includes(c)),
        back: steps.map((n) => i - at.get(n)), // how far behind the facts it uses are
        depth: depth.get(step.id),
        victim: conclusion.characterId === victim,
        how: reach.how,
        technique: reach.technique ?? null,
      };
    });
    const order = book.steps.filter((s) => s.conclusion.type === "at").map((s) => s.conclusion.characterId);
    const started = performance.now();
    const solved = humanSolve(puzzle, { deadline: performance.now() + SOLVE_MS });
    const placedAt = solved.steps.flatMap((s, i) => (s.placed ? [{ who: s.characterId, at: i }] : []));
    const both = placedAt.map((p) => p.who).filter((who) => order.includes(who));
    let same = 0;
    let pairs = 0;
    for (let a = 0; a < both.length; a++)
      for (let b = a + 1; b < both.length; b++) (pairs++, order.indexOf(both[a]) < order.indexOf(both[b]) && same++);
    process.send({
      id,
      key,
      collection,
      number,
      of,
      copiedAt,
      complete: bookProgress(puzzle, book) === "done",
      people: puzzle.characters.length,
      cells: puzzle.grid.size.rows * puzzle.grid.size.cols,
      steps: book.groups.filter((g) => g.steps.length).length,
      words: book.groups.map((g) => (g.text ?? "").split(/\s+/).filter(Boolean).length),
      placed: book.steps.flatMap((s, i) => (s.conclusion.type === "at" ? [i] : [])), // at which fact each person finds their place
      victimPlace: victim ? order.indexOf(victim) : -1,
      clues: puzzle.clues.map((c) => ({ type: c.type, family: familyIdOf(c.type) })),
      facts,
      solver: {
        status: solved.status,
        level: solved.level,
        hardest: solved.hardest,
        steps: solved.steps.length,
        counts: solved.counts,
        placed: placedAt.map((p) => p.at),
        sameOrder: pairs ? same / pairs : null, // how often two people find their place in the same order as in the book
        ms: Math.round(performance.now() - started),
      },
    });
  }
  process.disconnect();
} else {
  const { cases, sizes } = readCases();
  const known = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")).cases : [];
  const done = new Map(known.map((record) => [record.key, record]));
  const todo = cases.filter((c) => !done.has(c.key)).map((c) => c.id);
  const jobs = Math.min(Number(flag("jobs", cpus().length)), Math.max(1, todo.length));
  await Promise.all(
    Array.from({ length: todo.length ? jobs : 0 }, (_, part) => {
      const mine = todo.filter((_id, i) => i % jobs === part);
      const child = fork(fileURLToPath(import.meta.url), args, { env: { ...process.env, BOOK_STATS_IDS: JSON.stringify(mine) } });
      child.on("message", (record) => {
        done.set(record.key, record);
        console.error(`${record.id}: ${record.steps} passi, ${record.facts.length} fatti; il solver ${record.solver.steps}`);
      });
      return new Promise((resolve, reject) => child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`exit ${code}`)))));
    })
  );
  const { CLUE_FAMILIES } = await import("../src/model/clueFamilies.js");
  const { CLUE_TYPES } = await import("../src/model/clueTypes.js");
  const { techniqueName } = await import("../src/solver/techniques/names.js");
  const records = cases.map((c) => done.get(c.key));
  const types = new Set(records.flatMap((r) => r.clues.map((c) => c.type)));
  const techniques = new Set(records.flatMap((r) => [...Object.keys(r.solver.counts), ...r.facts.map((f) => f.technique)]).filter(Boolean));
  const labels = {
    types: Object.fromEntries([...types].map((id) => [id, CLUE_TYPES[id]?.label ?? id])),
    families: Object.fromEntries(CLUE_FAMILIES.map((f) => [f.id, f.title()])),
    techniques: Object.fromEntries([...techniques].map((id) => [id, techniqueName(id)])),
  };
  const text = JSON.stringify({ format: "murdoku-book-stats", version: VERSION, sizes, labels, cases: records });
  if (args.includes("--write")) writeFileSync(OUT, `${text}\n`);
  else console.log(text);
  console.error(`${records.length} casi, ${todo.length} nuovi`);
}
