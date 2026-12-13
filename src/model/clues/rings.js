import { t } from "../../i18n/i18n.js";
import { targetLabel, withCompare } from "./shared.js";
import { ringTotal } from "../rings.js";

// Clues about the LAYERS of a case in rings (see model/rings.js). Only offered when the case has rings (`rings: true`).

// «nello strato più esterno», «nel 2° strato», «nel cuore».
function ringPlace(puzzle, ring) {
  if (ring === 1) return t("nello strato più esterno");
  if (puzzle?.grid?.size && ring === ringTotal(puzzle.grid)) return t("nel cuore della mappa");
  return t("nel {n}° strato", { n: ring });
}

export function ringRelationLabel(relation) {
  switch (relation) {
    case "inner":
      return t("più dentro di");
    case "outer":
      return t("più fuori di");
    case "same":
      return t("nello stesso strato di");
    case "justInside":
      return t("uno strato più dentro di");
    case "justOutside":
      return t("uno strato più fuori di");
    default:
      return relation;
  }
}
const RING_RELATIONS = ["inner", "outer", "same", "justInside", "justOutside"];
export const RING_RELATION_LABELS = Object.fromEntries(RING_RELATIONS.map((r) => [r, ringRelationLabel(r)]));

export const RING_CLUES = {
  onRing: {
    rings: true,
    label: t("È in un certo strato"),
    params: [{ name: "ring", kind: "number", min: 1, default: 1, label: t("Strato (1 = il più esterno)") }],
    describe: (params, puzzle) => t("È {place}.", { place: ringPlace(puzzle, Number.isFinite(params.ring) ? params.ring : 1) }),
  },
  ringOrder: {
    rings: true,
    label: t("È in uno strato più dentro o più fuori di"),
    params: [
      { name: "relation", kind: "enum", values: RING_RELATIONS, labels: RING_RELATION_LABELS, label: t("Quale strato") },
      { name: "targetId", kind: "character", set: true, label: t("Personaggio") },
    ],
    describe: (params, puzzle) => t("È {rel} {v}.", { rel: ringRelationLabel(params.relation), v: targetLabel(puzzle, params.targetId) }),
  },
  ringMates: {
    rings: true,
    label: t("Nel suo strato ci sono N altre persone"),
    params: withCompare({ name: "count", kind: "number", min: 0, default: 1, label: t("Quante persone") }),
    describe: (params) => {
      const count = Number.isFinite(params.count) ? params.count : 1;
      if (count === 0 && !params._loose) return t("È l'unica persona del suo strato.");
      return count === 1
        ? t("Nel suo strato c'è esattamente un'altra persona.")
        : t("Nel suo strato ci sono esattamente {count} altre persone.", { count });
    },
    negatedDescribe: (params) => {
      const count = Number.isFinite(params.count) ? params.count : 1;
      if (count === 0 && !params._loose) return t("Non è l'unica persona del suo strato.");
      return count === 1
        ? t("Nel suo strato non c'è esattamente un'altra persona.")
        : t("Nel suo strato non ci sono esattamente {count} altre persone.", { count });
    },
  },
};
