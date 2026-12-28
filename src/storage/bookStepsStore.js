// The steps copied from a book (model/bookSteps.js) on this device: one record per case of a collection, apart from the case
// itself, so that bringing in a collection again never touches them. bookStepsSync.js takes them to the private repository.
//   record = { editedAt (ISO), book (the path, version 2), checks: { fact id: { key, answer } }, sha?, savedAt? }
// `sha`: the version of the file on GitHub this record comes from or was last written to; `savedAt`: the `editedAt` that was saved there.
import { deductionsProblems } from "../model/deductions.js";
import { readJson, writeJson, remove } from "./storage.js";

const KEY = (id) => `murdoku:book-steps:${id}`;
const INDEX_KEY = "murdoku:book-steps-index"; // case id -> { progress, pending } : what a list of cases shows without reading them all
const STUCK_KEY = "murdoku:book-steps-stuck"; // { collection key: [case number] } : where the human solver gets stuck

const isRecord = (r) => !!r && typeof r === "object" && typeof r.editedAt === "string" && !!r.book && typeof r.book === "object";

export function getBookSteps(id) {
  const record = readJson(KEY(id), null);
  return isRecord(record) ? record : null;
}

// A record that fits this case (the same people, clues and map), or null.
export function bookStepsFor(puzzle) {
  const record = getBookSteps(puzzle.id);
  return record && deductionsProblems({ ...puzzle, deductions: record.book }).length === 0 ? record : null;
}

export const isPending = (record) => !!record && record.savedAt !== record.editedAt;

export const bookStepsIndex = () => readJson(INDEX_KEY, {}) ?? {};

// `progress`: "todo" | "partial" | "done" (model/bookSteps.js bookProgress); kept from before when not given.
export function putBookSteps(id, record, progress) {
  writeJson(KEY(id), record);
  const index = bookStepsIndex();
  writeJson(INDEX_KEY, { ...index, [id]: { progress: progress ?? index[id]?.progress ?? "partial", pending: isPending(record) } });
}

export function removeBookSteps(id) {
  remove(KEY(id));
  const index = bookStepsIndex();
  delete index[id];
  writeJson(INDEX_KEY, index);
}

// The next case of a collection to write, after `id` (from the top when it is not given, and again from the top at the end): first
// those where the solver gets stuck, then the others. null when they are all written.
export function nextToWrite(ids, id = null) {
  const index = bookStepsIndex();
  const at = ids.indexOf(id) + 1;
  const todo = [...ids.slice(at), ...ids.slice(0, at)].filter((other) => other !== id && index[other]?.progress !== "done");
  return todo.find(isStuckCase) ?? todo[0] ?? null;
}

export const pendingBookSteps = () =>
  Object.entries(bookStepsIndex())
    .filter(([, entry]) => entry?.pending)
    .map(([id]) => id);

// Where a case of a collection is: «coll_murdoku-2_062» -> { collection: "murdoku-2", number: "062" }; null for any other case.
export function placeOfCase(id) {
  const found = /^coll_([a-z0-9-]+)_(\d+)$/.exec(String(id ?? ""));
  return found ? { collection: found[1], number: found[2] } : null;
}
export const caseAt = (collection, number) => `coll_${collection}_${number}`;

export const setStuckCases = (stuck) => writeJson(STUCK_KEY, stuck);
export function isStuckCase(id) {
  const place = placeOfCase(id);
  const list = place && readJson(STUCK_KEY, {})?.[place.collection];
  return Array.isArray(list) && list.includes(Number(place.number));
}
