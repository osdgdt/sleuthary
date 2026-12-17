// Sets of cells the player keeps highlighted while solving: each set has a colour (one of SET_COLORS) and a name, and any cells.
// They are only a help to remember («these are the possible ones for Anna»): nothing here touches the rules, the aids or the hints.
// Saved with the board (board.js serializes them) and undone like notes: every change pushes an undo entry whose type starts with "cs-".
import { t } from "../i18n/i18n.js";

export const SET_COLORS = 6;
export const MAX_NAME = 40;
const cellKey = (row, col) => `${row},${col}`;

export const emptySets = () => ({ cellSets: [], activeSetId: null });

export function serializeSets(state) {
  return state.cellSets.map((set) => ({ id: set.id, name: set.name, color: set.color, cells: [...set.cells] }));
}

// Tolerant of a snapshot saved before the sets existed, or a damaged one: what does not fit is left out.
export function readSets(saved) {
  const sets = [];
  const used = new Set();
  for (const raw of Array.isArray(saved) ? saved : []) {
    if (!raw || typeof raw.id !== "string" || used.has(raw.id) || sets.length >= SET_COLORS) continue;
    used.add(raw.id);
    const color = Number.isInteger(raw.color) && raw.color >= 0 && raw.color < SET_COLORS ? raw.color : sets.length;
    const cells = new Set((Array.isArray(raw.cells) ? raw.cells : []).filter((k) => typeof k === "string" && /^\d+,\d+$/.test(k)));
    sets.push({ id: raw.id, name: String(raw.name ?? "").slice(0, MAX_NAME), color, cells });
  }
  return sets;
}

export const findSet = (state, id) => state.cellSets.find((set) => set.id === id);
export const activeSet = (state) => findSet(state, state.activeSetId) ?? null;

// The sets that hold a cell, in the order they were made.
export const setsAt = (state, row, col) => {
  const k = cellKey(row, col);
  return state.cellSets.filter((set) => set.cells.has(k));
};

const freeColor = (state) => {
  const taken = new Set(state.cellSets.map((set) => set.color));
  for (let color = 0; color < SET_COLORS; color++) if (!taken.has(color)) return color;
  return -1;
};

// A new set, made active. -> { ok, set } or { ok: false, reason: "too-many" } when all the colours are in use.
export function createCellSet(state) {
  const color = freeColor(state);
  if (color < 0) return { ok: false, reason: "too-many-sets" };
  let n = state.cellSets.length + 1;
  while (findSet(state, `set_${n}`)) n++;
  const set = { id: `set_${n}`, name: t("Insieme {n}", { n }), color, cells: new Set() };
  state.cellSets.push(set);
  const before = state.activeSetId;
  state.activeSetId = set.id;
  state.undoStack.push({ type: "cs-new", id: set.id, before });
  return { ok: true, set };
}

export function selectCellSet(state, id) {
  if (findSet(state, id)) state.activeSetId = id;
}

export function renameCellSet(state, id, name) {
  const set = findSet(state, id);
  const next = String(name ?? "")
    .trim()
    .slice(0, MAX_NAME);
  if (!set || !next || next === set.name) return { ok: false };
  state.undoStack.push({ type: "cs-rename", id, before: set.name });
  set.name = next;
  return { ok: true };
}

export function clearCellSet(state, id) {
  const set = findSet(state, id);
  if (!set || set.cells.size === 0) return { ok: false };
  state.undoStack.push({ type: "cs-clear", id, before: [...set.cells] });
  set.cells = new Set();
  return { ok: true };
}

export function deleteCellSet(state, id) {
  const index = state.cellSets.findIndex((set) => set.id === id);
  if (index < 0) return { ok: false };
  const [set] = state.cellSets.splice(index, 1);
  state.undoStack.push({ type: "cs-delete", set: { ...set, cells: [...set.cells] }, index, active: state.activeSetId });
  if (state.activeSetId === id) state.activeSetId = state.cellSets[0]?.id ?? null;
  return { ok: true };
}

export function clearAllCellSets(state) {
  if (state.cellSets.length === 0) return { ok: false };
  state.undoStack.push({ type: "cs-all", before: serializeSets(state), active: state.activeSetId });
  state.cellSets = [];
  state.activeSetId = null;
  return { ok: true };
}

// A tap on a cell with the «set» tool: adds it to the active set, or takes it off when it is there (`paint`: a drag only adds).
export function toggleInActiveSet(state, row, col, { paint = false } = {}) {
  const set = activeSet(state);
  if (!set) return { ok: false, reason: "no-set" };
  const k = cellKey(row, col);
  if (set.cells.has(k)) {
    if (paint) return { ok: true };
    set.cells.delete(k);
    state.undoStack.push({ type: "cs-cell", id: set.id, k, added: false });
  } else {
    set.cells.add(k);
    state.undoStack.push({ type: "cs-cell", id: set.id, k, added: true });
  }
  return { ok: true };
}

// Undo of one of the entries above. -> true when `action` was one of them.
export function undoCellSetAction(state, action) {
  switch (action.type) {
    case "cs-new": {
      state.cellSets = state.cellSets.filter((set) => set.id !== action.id);
      state.activeSetId = findSet(state, action.before) ? action.before : (state.cellSets[0]?.id ?? null);
      return true;
    }
    case "cs-rename": {
      const set = findSet(state, action.id);
      if (set) set.name = action.before;
      return true;
    }
    case "cs-clear": {
      const set = findSet(state, action.id);
      if (set) set.cells = new Set(action.before);
      return true;
    }
    case "cs-delete": {
      state.cellSets.splice(Math.min(action.index, state.cellSets.length), 0, { ...action.set, cells: new Set(action.set.cells) });
      state.activeSetId = findSet(state, action.active) ? action.active : action.set.id;
      return true;
    }
    case "cs-all": {
      state.cellSets = readSets(action.before);
      state.activeSetId = findSet(state, action.active) ? action.active : (state.cellSets[0]?.id ?? null);
      return true;
    }
    case "cs-cell": {
      const set = findSet(state, action.id);
      if (set) {
        if (action.added) set.cells.delete(action.k);
        else set.cells.add(action.k);
      }
      return true;
    }
    default:
      return false;
  }
}
