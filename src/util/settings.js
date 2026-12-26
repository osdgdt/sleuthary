// The options of the game (the ⚙️ window, player/settingsDialog.js): one record on the device, the same on every page that plays a
// case. Only what the player changed is kept, so a default can still change later.
import { readJson, remove, tryWriteJson } from "../storage/storage.js";

const KEY = "murdoku:settings";
const OLD_SUMMARY_KEY = "murdoku:line-summary"; // a button of its own, before the options existed
export const SETTINGS_CHANGED = "murdoku:settings-changed";

export const DEFAULT_SETTINGS = {
  // the parts of the aids (all off while the 💡 switch is off, see util/aids.js)
  spotlight: true, // the cells that light up for a person or a clue
  kinds: true, // lighting every cell of a kind (a role, a seal, a room, an object)
  freeCounts: true, // the free cells beside rows and columns
  lineSummary: true, // who has notes in each row and column
  rooms: true, // the panel of rooms, roles and seals
  takenLines: true, // the shade on the rows and columns somebody is in
  hoverLines: true, // the row and the column under the mouse
  fillNotes: true, // «Metti tutte le note»
  // what the board does by itself
  crossConflicts: true, // a cell reserved for two people is crossed out
  autoCross: true, // placing somebody crosses out the rest of the row and the column
  // the game
  timer: true,
  hints: true, // the buttons of the hint and of the solution
  hold: "normal", // "short" | "normal" | "long"
  clueSize: "normal", // "normal" | "large" | "huge"
};
export const AID_SETTINGS = ["spotlight", "kinds", "freeCounts", "lineSummary", "rooms", "takenLines", "hoverLines", "fillNotes"];

export const HOLD_TIMES = { short: 300, normal: 500, long: 900 };
export const CLUE_SIZES = { normal: 1, large: 1.18, huge: 1.4 };
const CHOICES = { hold: HOLD_TIMES, clueSize: CLUE_SIZES };

// A value read from the device is used only if it is one of those the option can have.
function valid(name, value) {
  if (CHOICES[name]) return typeof value === "string" && Object.hasOwn(CHOICES[name], value);
  return typeof value === "boolean";
}

function saved() {
  const own = readJson(KEY, null);
  if (own && typeof own === "object") return own;
  // the old button hid the summary, the counts and the rooms together
  return readJson(OLD_SUMMARY_KEY, true) === false ? { lineSummary: false, freeCounts: false, rooms: false } : {};
}

export function readSettings() {
  const own = saved();
  return Object.fromEntries(Object.entries(DEFAULT_SETTINGS).map(([name, value]) => [name, valid(name, own[name]) ? own[name] : value]));
}

const announceChange = () => {
  if (typeof document !== "undefined") document.dispatchEvent(new CustomEvent(SETTINGS_CHANGED));
};

export function setSetting(name, value) {
  if (!Object.hasOwn(DEFAULT_SETTINGS, name) || !valid(name, value)) return;
  tryWriteJson(KEY, { ...saved(), [name]: value }); // (if it cannot be written the choice just is not remembered)
  announceChange();
}

export function resetSettings() {
  remove(OLD_SUMMARY_KEY);
  remove(KEY);
  announceChange();
}

// How long a press must stay still to be a long one.
export const holdMs = () => HOLD_TIMES[readSettings().hold];
