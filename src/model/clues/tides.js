import { t } from "../../i18n/i18n.js";
import { targetLabel, withCompare } from "./shared.js";

// Clues about the TIDES of a case where the sea rises (see model/tides.js). Only offered when some area sinks (`tides: true`).

const tideParam = () => ({ name: "tide", kind: "number", min: 1, default: 1, label: t("Quale marea (1 o 2)") });

export const tideName = (params) => (params.tide === 2 ? t("con la seconda marea") : t("con la prima marea"));

export const TIDE_CLUES = {
  underAt: {
    tides: true,
    label: t("È in acqua con una certa marea"),
    params: [tideParam()],
    describe: (params) => t("È in acqua {tide}.", { tide: tideName(params) }),
  },
  sameIslet: {
    tides: true,
    label: t("È sullo stesso isolotto di"),
    params: [tideParam(), { name: "targetId", kind: "character", set: true, label: t("Personaggio") }],
    describe: (params, puzzle) =>
      t("È sullo stesso isolotto di {v} {tide}.", { v: targetLabel(puzzle, params.targetId), tide: tideName(params) }),
  },
  isletMates: {
    tides: true,
    label: t("Sul suo isolotto ci sono N altre persone"),
    params: [tideParam(), ...withCompare({ name: "count", kind: "number", min: 0, default: 1, label: t("Quante persone") })],
    describe: (params) => {
      const count = Number.isFinite(params.count) ? params.count : 1;
      const tide = tideName(params);
      if (count === 0 && !params._loose) return t("È all'asciutto e senza nessun altro sul suo isolotto {tide}.", { tide });
      return count === 1
        ? t("Ha esattamente un'altra persona sul suo isolotto {tide}.", { tide })
        : t("Ha esattamente {count} altre persone sul suo isolotto {tide}.", { count, tide });
    },
  },
};
