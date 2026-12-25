// What the lessons share: the cast, two maps and short ways to write a clue (see engine.js for the format).
import { t } from "../i18n/i18n.js";

export const THREE = { a: { gender: "female" }, b: { gender: "male" }, c: { gender: "female" }, v: { victim: true, gender: "male" } };
export const FOUR = { ...THREE, d: { gender: "male" } };

export const CORNER_ROOMS = ["AABB", "AABB", "CCBB", "CCCC"];
export const threeRooms = () => ({ A: t("Cucina"), B: t("Salotto"), C: t("Studio") });
export const HOME = {
  map: CORNER_ROOMS,
  rooms: threeRooms,
  labels: true,
  cast: THREE,
  objects: [
    { type: "table", at: [1, 0] },
    { type: "plant", at: [0, 3] },
    { type: "chair", at: [3, 1] },
    { type: "lamp", at: [2, 2] },
  ],
};

const clue = (type, params) => (of, value, more) => ({ of, type, params: params(value), ...more });
export const beside = clue("adjacent", (o) => ({ targetId: `@t:${o}` }));
export const onA = clue("onObjectType", (objectTypeId) => ({ objectTypeId }));
export const inRoom = clue("inRoom", (z) => ({ zoneId: `@z:${z}` }));
export const inRow = clue("inRowOrCol", (index) => ({ axis: "row", index }));
export const inCol = clue("inRowOrCol", (index) => ({ axis: "col", index }));
export const compass = (of, direction, who) => ({ of, type: "directionDistance", params: { direction, targetId: `@c:${who}` } });
export const NOT = { negate: true };
// «X, e inoltre Y»: two statements in one page of the notebook
export const both = (of, x, y) => {
  const spec = ({ type, params, negate }) => ({ type, params, ...(negate ? { negate } : {}) });
  return { of, type: "orClue", params: { joiner: "and", a: spec(x), b: spec(y) } };
};
