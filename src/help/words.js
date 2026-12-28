// The words of the help are written in both languages side by side, `w("italiano", "English")`, and not in the dictionary of the
// site (src/i18n/): they are long, they are read only when the window «?» is open, and so they are loaded only then.
import { getLanguage } from "../i18n/i18n.js";

export const w = (it, en) => (getLanguage() === "en" ? en : it);
