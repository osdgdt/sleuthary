import { t } from "../../i18n/i18n.js";

// The rule of the cases with a hidden idol (model/idol.js): never offered, it only has a text for messages.
export const IDOL_CLUES = {
  madnessRule: {
    internal: true,
    label: t("Follia"),
    params: [],
    describe: () => t("Chi vede l'Idolo è folle: tutti i suoi indizi sono falsi."),
  },
};
