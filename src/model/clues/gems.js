import { t, getLanguage } from "../../i18n/i18n.js";
import { targetLabel, withCompare } from "./shared.js";

// Clues about who grabbed the GEMS (see model/gems.js). Only offered when the case is a gem rush.
// «a Anna» is said «ad Anna» in Italian
const euphonic = (text) => (getLanguage() === "it" ? text.replace(/ a (?=A)/, " ad ") : text);
const countOf = (params) => (Number.isFinite(params.count) ? params.count : 1);

export const GEM_CLUES = {
  gemsTaken: {
    gems: true,
    label: t("Ha arraffato N gemme"),
    params: withCompare({ name: "count", kind: "number", min: 0, default: 1, suggestMax: 5, label: t("Quante gemme") }),
    describe: (params) => {
      const count = countOf(params);
      if (count === 0 && !params._loose) return t("Non ha arraffato nessuna gemma.");
      return count === 1 ? t("Ha arraffato esattamente una gemma.") : t("Ha arraffato esattamente {count} gemme.", { count });
    },
    negatedDescribe: (params) => {
      const count = countOf(params);
      if (count === 0 && !params._loose) return t("Ha arraffato almeno una gemma.");
      return count === 1 ? t("Non ha arraffato esattamente una gemma.") : t("Non ha arraffato esattamente {count} gemme.", { count });
    },
  },
  gemsMore: {
    gems: true,
    label: t("Ha arraffato più gemme di"),
    params: [{ name: "targetId", kind: "character", label: t("Personaggio") }],
    describe: (params, puzzle) => t("Ha arraffato più gemme di {v}.", { v: targetLabel(puzzle, params.targetId) }),
    negatedDescribe: (params, puzzle) => t("Ha arraffato tante gemme quante {v}, o di meno.", { v: targetLabel(puzzle, params.targetId) }),
  },
  gemsFrom: {
    gems: true,
    label: t("Ha soffiato una gemma a"),
    params: [{ name: "targetId", kind: "character", label: t("Personaggio") }],
    describe: (params, puzzle) => euphonic(t("Ha soffiato una gemma a {v}.", { v: targetLabel(puzzle, params.targetId) })),
    negatedDescribe: (params, puzzle) => euphonic(t("Non ha soffiato nessuna gemma a {v}.", { v: targetLabel(puzzle, params.targetId) })),
  },
  gemsLeft: {
    gems: true,
    scope: "generic",
    label: t("Sono rimaste a terra N gemme"),
    params: withCompare({ name: "count", kind: "number", min: 0, default: 1, suggestMax: 5, label: t("Quante gemme") }),
    describe: (params) => {
      const count = countOf(params);
      if (count === 0 && !params._loose) return t("Nessuna gemma è rimasta a terra.");
      return count === 1 ? t("Esattamente una gemma è rimasta a terra.") : t("Esattamente {count} gemme sono rimaste a terra.", { count });
    },
    negatedDescribe: (params) => {
      const count = countOf(params);
      if (count === 0 && !params._loose) return t("Almeno una gemma è rimasta a terra.");
      return count === 1
        ? t("Le gemme rimaste a terra non sono esattamente una.")
        : t("Le gemme rimaste a terra non sono esattamente {count}.", { count });
    },
  },
};
