// `node tools/book-report.mjs <folder of the private repository> [--jobs=4] [--write]`
//
// What the human solver (src/solver/techniques) still lacks, read off the solutions of the books: every fact copied with «📖 Passaggi»
// (passaggi/<collection>/<number>.json) and every solution written in the collections themselves (`walkthrough`) is asked of the solver,
// starting from what the book has said before (deductions/reach.js); then every case of the collections is given to it whole.
// Prints the report; with --write it goes to passaggi/rapporto.md, and the cases where the solver gets stuck to passaggi/bloccati.json
// (the stars in the list of a collection). It only reads and writes inside that folder: nothing of the books enters this repository.
globalThis.__SLEUTHARY_LANG__ = "it";
import { fork } from "node:child_process";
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
  console.error("Uso: node tools/book-report.mjs <cartella del repository privato> [--jobs=4] [--write]");
  process.exit(1);
}
const STUCK_MS = 10_000; // time for a whole case
const FACT_MS = 15_000; // and for a fact

const { migratePuzzle } = await import("../src/model/migrations.js");
const { bookFromWalkthrough } = await import("../src/model/bookSteps.js");

// The cases, with the steps of the book when there are some: those copied by hand come before those written in the collection.
function readCases() {
  const cases = [];
  for (const file of readdirSync(folder).filter((f) => f.endsWith("-raccolta.json"))) {
    const { title, cases: list } = JSON.parse(readFileSync(path.join(folder, file), "utf8"));
    const collection = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    list.forEach((puzzle, i) => {
      migratePuzzle(puzzle);
      const copied = path.join(folder, "passaggi", collection, `${String(i + 1).padStart(3, "0")}.json`);
      const book = existsSync(copied)
        ? JSON.parse(readFileSync(copied, "utf8")).book
        : puzzle.walkthrough
          ? bookFromWalkthrough(puzzle, puzzle.walkthrough)
          : null;
      cases.push({ collection, number: i + 1, puzzle, book });
    });
  }
  return cases;
}

// ---- one worker: every `jobs`-th question ------------------------------------------------------------------------------------
if (process.env.BOOK_REPORT_PART !== undefined) {
  const { humanSolve } = await import("../src/solver/techniques/engine.js");
  const { reachOf } = await import("../src/solver/deductions/reach.js");
  const { entails } = await import("../src/solver/deductions/entails.js");
  const { findPremises } = await import("../src/solver/deductions/fromSolver.js");
  const { describeDeductions } = await import("../src/solver/deductions/describe.js");
  const part = Number(process.env.BOOK_REPORT_PART);
  const jobs = Number(flag("jobs", cpus().length));
  let turn = 0;
  for (const { collection, number, puzzle, book } of readCases()) {
    if (turn++ % jobs === part) {
      const result = humanSolve(puzzle, { maxLevel: "hard", deadline: performance.now() + STUCK_MS });
      process.send({
        kind: "case",
        collection,
        number,
        status: result.status,
        placed: result.placements.size,
        of: puzzle.characters.length,
      });
    }
    for (const [i, step] of (book?.steps ?? []).entries()) {
      if (turn++ % jobs !== part) continue;
      const facts = book.steps.slice(0, i).map((s) => s.conclusion);
      let { how, technique } = reachOf(puzzle, { facts, conclusion: step.conclusion, deadline: performance.now() + FACT_MS });
      let from = null;
      if (how === "no" || how === "trying" || how === "unknown") {
        const all = puzzle.clues.map((c) => c.id);
        if (entails(puzzle, { facts, clueIds: all, conclusion: step.conclusion, maxWork: 3_000_000 }) === "no") how = "false";
        else {
          const scope = book.steps.slice(0, i).map((s) => ({ id: s.id, fact: s.conclusion }));
          const premises = findPremises(puzzle, { conclusion: step.conclusion, scope, clueIds: step.premises.clues, maxWork: 3_000_000 });
          const typeOf = new Map(puzzle.clues.map((c) => [c.id, c.type]));
          if (premises) from = { clues: [...new Set(premises.clues.map((id) => typeOf.get(id)))].sort(), facts: premises.steps.length };
        }
      }
      const text = describeDeductions(puzzle, book, { maxCells: 8, maxClues: 3, areas: true }).find((line) => line.id === step.id)?.text;
      process.send({ kind: "fact", collection, number, how, technique, type: step.conclusion.type, from, text });
    }
  }
  process.exit(0);
}

// ---- the whole --------------------------------------------------------------------------------------------------------------
const jobs = Number(flag("jobs", cpus().length));
const answers = [];
await Promise.all(
  Array.from({ length: jobs }, (_, part) => {
    const child = fork(fileURLToPath(import.meta.url), args, { env: { ...process.env, BOOK_REPORT_PART: String(part) } });
    child.on("message", (message) => answers.push(message));
    return new Promise((resolve, reject) => child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`exit ${code}`)))));
  })
);
const { techniqueName } = await import("../src/solver/techniques/names.js");
const order = (a, b) => a.collection.localeCompare(b.collection) || a.number - b.number;
const facts = answers.filter((a) => a.kind === "fact").sort(order);
const cases = answers.filter((a) => a.kind === "case").sort(order);
const count = (how) => facts.filter((f) => f.how === how).length;
const grouped = (list, nameOf) => {
  const groups = new Map();
  for (const item of list) groups.set(nameOf(item), [...(groups.get(nameOf(item)) ?? []), item]);
  return [...groups].sort((a, b) => b[1].length - a[1].length);
};
const missing = facts.filter((f) => ["no", "trying", "unknown"].includes(f.how));
const HOW = { no: "non ci arriva", trying: "solo per tentativi", unknown: "troppo lungo da dire", false: "non segue dai passi di prima" };
const lines = [
  "# Che cosa manca al solver umano",
  "",
  `Fatti dei libri: ${facts.length}, da ${new Set(facts.map((f) => `${f.collection} ${f.number}`)).size} casi.`,
  "",
  `- ci arriva: ${count("reasoning") + count("known")}`,
  `- solo per tentativi: ${count("trying")}`,
  `- non ci arriva: ${count("no")}`,
  `- troppo lungo da dire: ${count("unknown")}`,
  `- non segue dai passi di prima (da ricontrollare): ${count("false")}`,
  "",
  `Casi interi: ne risolve ${cases.filter((c) => c.status === "solved").length} su ${cases.length} senza tentativi; persone a posto ${cases.reduce((n, c) => n + c.placed, 0)} su ${cases.reduce((n, c) => n + c.of, 0)}.`,
  "",
  "## I fatti che mancano, per indizi da cui seguono",
  "",
  ...grouped(missing, (f) => (f.from ? f.from.clues.join(" + ") || "solo le regole e i passi di prima" : "premesse non trovate")).flatMap(
    ([name, list]) => [
      `### ${name} (${list.length})`,
      "",
      ...list.map((f) => `- ${f.collection} ${f.number}, ${HOW[f.how]}: ${f.text}`),
      "",
    ]
  ),
  "## Da ricontrollare",
  "",
  ...facts.filter((f) => f.how === "false").map((f) => `- ${f.collection} ${f.number}: ${f.text}`),
  "",
  "## I ragionamenti con cui ci arriva",
  "",
  ...grouped(
    facts.filter((f) => f.technique),
    (f) => techniqueName(f.technique)
  ).map(([name, list]) => `- ${name}: ${list.length}`),
  "",
];
const report = lines.join("\n");
console.log(report);
if (args.includes("--write")) {
  writeFileSync(path.join(folder, "passaggi", "rapporto.md"), report);
  const stuck = {};
  for (const { collection, number, status } of cases) if (status !== "solved") (stuck[collection] ??= []).push(number);
  writeFileSync(path.join(folder, "passaggi", "bloccati.json"), `${JSON.stringify(stuck)}\n`);
}
