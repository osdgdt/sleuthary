import { t, getLanguage } from "../../i18n/i18n.js";
import { zonePhraseEn } from "../placeNames.js";
import { joinOr } from "./shared.js";

// English: the places by their English names («Was in the Booty Cave»); the clue lists the Italian names the author gave.
const placesEn = (params, puzzle) =>
  joinOr(
    [].concat(params.placeName).map((name) => {
      const zone = puzzle?.grid?.zones?.find((z) => z.name === name);
      return zonePhraseEn(zone?.nameEn ?? t(name));
    })
  );

// Clues about places whose name is to be deduced (see model/placeNames.js). The choices of `placeName` are the names of the
// rooms marked as hidden, so the editor, the suggestions and the checks read them from the puzzle (the wizard knows the
// parameter by its `dynamic` marker); `values` stays empty.
export const PLACE_NAME_CLUES = {
  inPlaceNamed: {
    label: t("È nel luogo chiamato…"),
    params: [{ name: "placeName", kind: "enum", multi: true, values: [], dynamic: "placeNames", label: t("Nome del luogo") }],
    describe: (params, puzzle) =>
      getLanguage() === "en"
        ? t("Si trova nella stanza {v}.", { v: placesEn(params, puzzle) })
        : t("È nel luogo chiamato «{name}».", { name: [].concat(params.placeName).join(t(" o ")) }),
    negatedDescribe: (params, puzzle) =>
      getLanguage() === "en"
        ? t("Non si trova nella stanza {v}.", { v: placesEn(params, puzzle) })
        : t("Non è nel luogo chiamato «{name}».", { name: [].concat(params.placeName).join(t(" o ")) }),
  },
};
