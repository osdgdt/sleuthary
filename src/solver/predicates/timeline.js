// The rules and clue types of a case told backwards (model/timeline.js, model/clues/timeline.js).
import { isOneStep, localCol, momentAt, momentOf, personOf, recordOf } from "../../model/timeline.js";
import { cellAt } from "../../model/grid.js";
import { posOfCharacter } from "./helpers.js";

export const STEP_CLUE_TYPES = new Set(["stepWay", "stepRoom", "stepTrace"]);

// The other record a step clue reads: the owner's own (for a trace, the target's) one minute before. null when there is none.
export function stepPartner(puzzle, clue) {
  const owner = puzzle.characters.find((c) => c.id === clue.characterId);
  if (!owner) return null;
  let who = owner;
  if (clue.type === "stepTrace") {
    who = puzzle.characters.find((c) => c.id === clue.params?.targetId);
    if (!who || personOf(who) === personOf(owner)) return null;
  }
  return recordOf(puzzle, personOf(who), momentOf(owner) + 1);
}

// A step clue judges two places: now (the owner's) and one minute before (the partner's).
const stepBuilder =
  (type, judge) =>
  ({ puzzle, ownerId, params }) => {
    const partner = stepPartner(puzzle, { type, characterId: ownerId, params });
    if (!partner) return () => false;
    return (pm) => {
      const now = posOfCharacter(pm, ownerId);
      const before = posOfCharacter(pm, partner.id);
      return now && before ? judge(puzzle.grid, now, before, params) : undefined;
    };
  };

const wayOf = (grid, now, before) => {
  const rows = now.row - before.row;
  const cols = localCol(grid, now.col) - localCol(grid, before.col);
  if (rows && cols) return "diagonal";
  if (rows) return rows < 0 ? "north" : "south";
  return cols < 0 ? "west" : "east";
};

// The rooms of two moments are different zones of the grid: the same room has the same name.
const roomName = (grid, pos) => grid.zones.find((z) => z.id === cellAt(grid, pos.row, pos.col)?.zoneId)?.name ?? null;

export const builders = {
  stepWay: stepBuilder(
    "stepWay",
    (grid, now, before, params) => isOneStep(grid, now, before) && wayOf(grid, now, before) === (params.way || "north")
  ),
  stepRoom: stepBuilder("stepRoom", (grid, now, before) => roomName(grid, now) !== roomName(grid, before)),
  stepTrace: stepBuilder(
    "stepTrace",
    (grid, now, before) => now.row === before.row && localCol(grid, now.col) === localCol(grid, before.col)
  ),
};

// The base rules: everybody's record stands on the map of its moment, and from one minute to the next moves exactly one step.
export function timelineRules(puzzle) {
  const { grid } = puzzle;
  const rules = [];
  const rule = (type, characterId, params, predicate) =>
    rules.push({ clue: { id: null, type, characterId, params, negate: false }, predicate });
  for (const record of puzzle.characters) {
    const moment = momentOf(record);
    rule("timeSectorRule", record.id, {}, (pm) => {
      const at = posOfCharacter(pm, record.id);
      return at ? momentAt(grid, at.row, at.col) === moment : undefined;
    });
    const before = recordOf(puzzle, personOf(record), moment + 1);
    if (!before) continue;
    const step = (pm) => {
      const a = posOfCharacter(pm, record.id);
      const b = posOfCharacter(pm, before.id);
      return a && b ? isOneStep(grid, a, b) : undefined;
    };
    // one for each end, so that the cells lit for a person take their step into account whichever end they are
    rule("timeStepRule", record.id, { targetId: before.id }, step);
    rule("timeStepRule", before.id, { targetId: record.id }, step);
  }
  return rules;
}
