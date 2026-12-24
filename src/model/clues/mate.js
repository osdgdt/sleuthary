import { t } from "../../i18n/i18n.js";
import { targetLabel, withCompare } from "./shared.js";

// Clues about who has whom in their sights, in a case that ends in checkmate (see model/mate.js). Only offered there
// (`mate: true`). The king is never counted: no clue is about the victim.
const countParam = () => withCompare({ name: "count", kind: "number", min: 0, default: 1, label: t("Quanti") });

export const MATE_CLUES = {
  attacks: {
    mate: true,
    label: t("Tiene sotto tiro"),
    params: [{ name: "targetId", kind: "character", set: true, label: t("Personaggio") }],
    describe: (params, puzzle) => t("Tiene sotto tiro {v}.", { v: targetLabel(puzzle, params.targetId) }),
  },
  attacksCount: {
    mate: true,
    label: t("Tiene sotto tiro N persone"),
    params: countParam(),
    describe: (params) => {
      const count = Number.isFinite(params.count) ? params.count : 1;
      if (count === 0 && !params._loose) return t("Non tiene sotto tiro nessuno.");
      return count === 1 ? t("Tiene sotto tiro esattamente una persona.") : t("Tiene sotto tiro esattamente {count} persone.", { count });
    },
    // («not nobody» is said the other way round; any other number is denied as usual)
    negatedDescribe: (params) => (params.count === 0 && !params._loose ? t("Tiene sotto tiro almeno una persona.") : null),
  },
  attackedBy: {
    mate: true,
    label: t("È sotto il tiro di N pezzi"),
    params: countParam(),
    describe: (params) => {
      const count = Number.isFinite(params.count) ? params.count : 1;
      if (count === 0 && !params._loose) return t("Non è sotto il tiro di nessuno.");
      return count === 1 ? t("È sotto il tiro di esattamente un pezzo.") : t("È sotto il tiro di esattamente {count} pezzi.", { count });
    },
    negatedDescribe: (params) => (params.count === 0 && !params._loose ? t("È sotto il tiro di almeno un pezzo.") : null),
  },
};
