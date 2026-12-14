// The rules of the private cases that need no Firebase (privateCases.js, the administrators' panel and the player use
// them): the email address of an invitation and the reading of a case file.
import { migratePuzzle } from "../model/migrations.js";
import { validatePuzzleShape } from "../model/puzzle.js";

// Kept in step with firestore.rules, "Private cases".
export const PRIVATE_MAX_CHARS = 500000;
export const PRIVATE_PREFIX = "private_";
export const privatePuzzleId = (code) => `${PRIVATE_PREFIX}${code}`;

// The address as it is stored and compared (lower case); null when it is not one.
export function normalizeEmail(raw) {
  const email = String(raw ?? "")
    .trim()
    .toLowerCase();
  return email.length <= 254 && /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(email) ? email : null;
}

// The text of a `.json` case (or of an exported `.murdoku.json`) -> the puzzle, or null when it is not a valid case.
export function parseCaseFile(text) {
  if (typeof text !== "string" || text.length > PRIVATE_MAX_CHARS * 2) return null;
  try {
    const data = JSON.parse(text);
    const puzzle = data?.puzzle ?? data;
    migratePuzzle(puzzle);
    if (!validatePuzzleShape(puzzle).valid || JSON.stringify(puzzle).length > PRIVATE_MAX_CHARS) return null;
    return puzzle;
  } catch {
    return null;
  }
}
