// What the player writes for themselves, on this device only: a page of notes for each case, and remarks about the site (what does
// not work, what is not clear, an idea) that they can send to whoever they want with the share button. Nothing is sent by itself.
import { readJson, remove, writeJson } from "./storage.js";

const CASE_KEY = (key) => `murdoku:notes:case:${key}`;
const SITE_KEY = "murdoku:notes:site";
export const MAX_NOTE = 20_000;
export const REMARK_KINDS = ["broken", "unclear", "idea"];

// ---- the notes of a case ----  (`key`: the one of the achievements, «puzzle:<id>» or «campaign:<campaign>:<case>»)
export const readCaseNote = (key) => {
  const note = readJson(CASE_KEY(key), null);
  return typeof note?.text === "string" ? note.text : "";
};

export function writeCaseNote(key, text) {
  const clean = String(text ?? "").slice(0, MAX_NOTE);
  if (clean.trim()) writeJson(CASE_KEY(key), { text: clean, at: Date.now() });
  else remove(CASE_KEY(key));
}

// ---- the remarks ----  { id, kind, text, at, where, sentAt? }   (`where`: { page, title, screen, browser, language, version })
const isRemark = (r) => !!r && typeof r.id === "string" && typeof r.text === "string";

export function readRemarks() {
  const list = readJson(SITE_KEY, []);
  return Array.isArray(list) ? list.filter(isRemark) : [];
}

const save = (list) => writeJson(SITE_KEY, list);

export function addRemark({ kind, text, where }, now = Date.now()) {
  const clean = String(text ?? "")
    .trim()
    .slice(0, MAX_NOTE);
  if (!clean) return null;
  const list = readRemarks();
  let id = `n${now}`;
  while (list.some((r) => r.id === id)) id += "x";
  const remark = { id, kind: REMARK_KINDS.includes(kind) ? kind : REMARK_KINDS[0], text: clean, at: now, where };
  save([...list, remark]);
  return remark;
}

// (a remark changed after it was sent is to be sent again)
export function changeRemark(id, text) {
  const clean = String(text ?? "")
    .trim()
    .slice(0, MAX_NOTE);
  if (!clean) return removeRemark(id);
  save(readRemarks().map((r) => (r.id === id && r.text !== clean ? { ...r, text: clean, sentAt: undefined } : r)));
}

export const removeRemark = (id) => save(readRemarks().filter((r) => r.id !== id));

export const markSent = (ids, now = Date.now()) => save(readRemarks().map((r) => (ids.includes(r.id) ? { ...r, sentAt: now } : r)));
