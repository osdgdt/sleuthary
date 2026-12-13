import { t } from "../../i18n/i18n.js";

// The rule of the cases with a torn notebook (model/notebook.js): never offered, it only has a text for messages.
export const NOTEBOOK_CLUES = {
  notebookRule: {
    internal: true,
    label: t("Il taccuino strappato"),
    params: [],
    describe: () => t("Ogni sospettato ha scritto una sola pagina, e ogni pagina dice il vero di chi l'ha scritta."),
  },
};
