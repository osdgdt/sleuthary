import { t } from "../../i18n/i18n.js";
import { DIRECTIONS } from "../../util/geometry.js";
import { targetLabel, withCompare, SHORT_DIRECTION_LABELS } from "./shared.js";

// Clues about the footprints of a clay court (see model/clay.js). Only offered there (`clay: true`). The victim left no
// trail: no clue is about them.
const countParam = (min = 0) => withCompare({ name: "count", kind: "number", min, default: 1, label: t("Quanti") });
const countOf = (params) => (Number.isFinite(params.count) ? params.count : 1);

const SIDE_TEXT = {
  north: () => t("La sua scia parte dal bordo nord."),
  south: () => t("La sua scia parte dal bordo sud."),
  east: () => t("La sua scia parte dal bordo est."),
  west: () => t("La sua scia parte dal bordo ovest."),
};
const NOT_SIDE_TEXT = {
  north: () => t("La sua scia non parte dal bordo nord."),
  south: () => t("La sua scia non parte dal bordo sud."),
  east: () => t("La sua scia non parte dal bordo est."),
  west: () => t("La sua scia non parte dal bordo ovest."),
};

export const CLAY_CLUES = {
  trailMeets: {
    clay: true,
    label: t("La sua scia incrocia N volte quella di"),
    params: [{ name: "targetId", kind: "character", label: t("Personaggio") }, ...countParam()],
    describe: (params, puzzle) => {
      const v = targetLabel(puzzle, params.targetId);
      const count = countOf(params);
      if (count === 0 && !params._loose) return t("La sua scia non incrocia mai quella di {v}.", { v });
      if (count === 1) return t("La sua scia incrocia una volta sola quella di {v}.", { v });
      if (count === 2) return t("La sua scia incrocia due volte quella di {v}.", { v });
      return t("La sua scia incrocia {count} volte quella di {v}.", { count, v });
    },
    negatedDescribe: (params, puzzle) =>
      countOf(params) === 1
        ? t("Non è vero che la sua scia incrocia una volta sola quella di {v}.", { v: targetLabel(puzzle, params.targetId) })
        : t("La sua scia non incrocia {count} volte quella di {v}.", { count: countOf(params), v: targetLabel(puzzle, params.targetId) }),
  },
  trailMeetsCount: {
    clay: true,
    label: t("La sua scia incrocia le scie di N persone"),
    params: countParam(),
    describe: (params) => {
      const count = countOf(params);
      if (count === 0 && !params._loose) return t("La sua scia non incrocia nessun'altra scia.");
      return count === 1
        ? t("La sua scia incrocia la scia di una sola persona.")
        : t("La sua scia incrocia le scie di {count} persone diverse.", { count });
    },
    negatedDescribe: (params) => t("La sua scia non incrocia le scie di {count} persone diverse.", { count: countOf(params) }),
  },
  trailSide: {
    clay: true,
    label: t("La sua scia parte da un bordo"),
    params: [{ name: "direction", kind: "enum", values: DIRECTIONS, labels: SHORT_DIRECTION_LABELS, label: t("Direzione") }],
    describe: (params) => (SIDE_TEXT[params.direction] ?? SIDE_TEXT.north)(),
    negatedDescribe: (params) => (NOT_SIDE_TEXT[params.direction] ?? NOT_SIDE_TEXT.north)(),
  },
  trailTurns: {
    clay: true,
    label: t("La sua scia svolta N volte"),
    params: countParam(),
    describe: (params) => {
      const count = countOf(params);
      if (count === 0 && !params._loose) return t("La sua scia non svolta mai.");
      return count === 1 ? t("La sua scia svolta una volta sola.") : t("La sua scia svolta {count} volte.", { count });
    },
    negatedDescribe: (params) => t("La sua scia non svolta {count} volte.", { count: countOf(params) }),
  },
  trailLonger: {
    clay: true,
    label: t("La sua scia è più lunga di quella di"),
    params: [{ name: "targetId", kind: "character", label: t("Personaggio") }],
    describe: (params, puzzle) => t("La sua scia è più lunga di quella di {v}.", { v: targetLabel(puzzle, params.targetId) }),
    negatedDescribe: (params, puzzle) => t("La sua scia non è più lunga di quella di {v}.", { v: targetLabel(puzzle, params.targetId) }),
  },
  trailWet: {
    clay: true,
    label: t("La sua scia finisce sul bagnato"),
    params: [],
    describe: () => t("La sua scia finisce sul bagnato."),
    negatedDescribe: () => t("La sua scia finisce all'asciutto."),
  },
};
