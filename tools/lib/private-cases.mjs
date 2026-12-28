// The collections kept in the private repository, read by the tools that turn them into numbers (book-stats, library-stats): the cases with
// their place in the collection, and the loop that gives out the new ones to a few processes and keeps the answers of the others.
import { fork } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
const { migratePuzzle } = await import("../../src/model/migrations.js");

export const collectionId = (title) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// -> [{ id, collection, number, of, puzzle }]
export function readCollections(folder) {
  return readdirSync(folder)
    .filter((file) => file.endsWith("-raccolta.json"))
    .sort()
    .flatMap((file) => {
      const { title, cases } = JSON.parse(readFileSync(path.join(folder, file), "utf8"));
      const collection = collectionId(title);
      return cases.map((puzzle, i) => {
        migratePuzzle(puzzle);
        return { id: `${collection}/${i + 1}`, collection, number: i + 1, of: cases.length, puzzle };
      });
    });
}

export const sizesOf = (cases) => Object.fromEntries(cases.map((c) => [c.collection, c.of]));
export const fingerprint = (...parts) => createHash("sha1").update(JSON.stringify(parts)).digest("hex").slice(0, 16);

// The records of `cases` ({ id, key }): those already in `file` with the same key, the others worked out by `jobs` copies of `script`, which
// gets the ids in the variable `variable` and sends one message ({ id, key, … }) per case.
export async function recordsOf(cases, { file, script, args, variable, jobs, told }) {
  const known = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).cases : [];
  const done = new Map(known.map((record) => [record.key, record]));
  const todo = cases.filter((c) => !done.has(c.key)).map((c) => c.id);
  const count = Math.min(jobs, todo.length);
  const work = (_, part) => {
    const mine = todo.filter((_id, i) => i % count === part);
    const child = fork(script, args, { env: { ...process.env, [variable]: JSON.stringify(mine) } });
    child.on("message", (record) => {
      done.set(record.key, record);
      if (told) console.error(told(record));
    });
    return new Promise((resolve, reject) => child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`exit ${code}`)))));
  };
  await Promise.all(Array.from({ length: count }, work));
  return { records: cases.map((c) => done.get(c.key)), fresh: todo.length };
}
