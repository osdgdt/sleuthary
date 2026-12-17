import { t } from "../../i18n/i18n.js";
import {
  targetLabel,
  joinAnd,
  withCompare,
  optionalPropertyParams,
  propertyAfterSomeone,
  describeNestedClue,
  SHORT_DIRECTION_LABELS,
  SUPERLATIVE_DIRECTION_LABELS,
} from "./shared.js";
import { DIRECTIONS } from "../../util/geometry.js";

// Clues about the ORDER of the rooms (the order of the list of rooms of the case: «Buca 1, Buca 2…») and about parity and counts
// along a direction. They were added for the big cases of murdoku.com (the golf course, the offices).

const ZONE_RELATIONS = ["after", "before", "justAfter", "justBefore"];

export const ORDER_CLUES = {
  // «Le stanze pari hanno un numero pari di persone (zero compreso)»: every one of the chosen rooms, each on its own.
  roomsParity: {
    scope: "generic",
    label: t("Ogni stanza scelta ha un numero pari/dispari di persone"),
    params: [
      {
        name: "parity",
        kind: "enum",
        values: ["even", "odd"],
        labels: { even: t("pari (zero compreso)"), odd: t("dispari") },
        label: t("Numero di persone"),
      },
      { name: "zoneIds", kind: "characterOrObjectMulti", onlyZones: true, label: t("Le stanze") },
    ],
    describe: (params, puzzle) => {
      const rooms = joinAnd((params.zoneIds || []).map((id) => targetLabel(puzzle, id)));
      return params.parity === "odd"
        ? t("Le stanze {rooms} hanno un numero dispari di persone.", { rooms })
        : t("Le stanze {rooms} hanno un numero pari di persone (zero compreso).", { rooms });
    },
  },
  // «Aveva un numero di buca più alto di Harry»: the room of the owner comes after / before / just after / just before the room of
  // the other person in the list of the rooms.
  zoneOrder: {
    label: t("È in una stanza che viene dopo/prima (nell'elenco delle stanze) di quella di"),
    params: [
      {
        name: "relation",
        kind: "enum",
        values: ZONE_RELATIONS,
        labels: {
          after: t("dopo quella di"),
          before: t("prima di quella di"),
          justAfter: t("subito dopo quella di"),
          justBefore: t("subito prima di quella di"),
        },
        label: t("Rispetto a"),
      },
      { name: "targetId", kind: "characterOrObject", set: true, label: t("Bersaglio") },
    ],
    describe: (params, puzzle) => {
      const v = targetLabel(puzzle, params.targetId);
      switch (params.relation) {
        case "before":
          return t("È in una stanza con un numero più basso di quella di {v}.", { v });
        case "justAfter":
          return t("È nella stanza subito dopo quella di {v}.", { v });
        case "justBefore":
          return t("È nella stanza subito prima di quella di {v}.", { v });
        default:
          return t("È in una stanza con un numero più alto di quella di {v}.", { v });
      }
    },
  },
  // «Esattamente tre proprietari a ovest di lei»: how many people (with a property) lie strictly to one side of the owner.
  countInDirection: {
    label: t("Quante persone sono a nord/sud/est/ovest di lui/lei"),
    params: [
      { name: "direction", kind: "enum", values: DIRECTIONS, labels: SHORT_DIRECTION_LABELS, label: t("Direzione") },
      ...withCompare({ name: "count", kind: "number", min: 0, default: 1, label: t("Quante persone") }),
      ...optionalPropertyParams,
    ],
    describe: (params, puzzle) => {
      const side = SUPERLATIVE_DIRECTION_LABELS[params.direction] || params.direction;
      const n = params.count;
      const exact = params.countCompare === "atLeast" ? t("almeno") : params.countCompare === "atMost" ? t("al massimo") : t("esattamente");
      if (params.property === "custom") {
        const nested = describeNestedClue(params.customClue, puzzle);
        return t("{exact} {n} persone {side} di lui/lei verificano: {nested}.", { exact, n, side, nested: nested ?? "?" });
      }
      const who = params.property ? propertyAfterSomeone(params, puzzle) : "";
      return t("{exact} {n} persone {who} sono {side} di lui/lei.", { exact, n, who, side });
    },
  },
};
