// The message made of the remarks one shares: the words of the person first, then the technical line.   (`names`: kind -> its name)
import { whereLine } from "./whereAmI.js";
import { w } from "./words.js";

export const remarksText = (remarks, names) =>
  [
    w("Osservazioni su Sleuthary", "Remarks about Sleuthary"),
    ...remarks.map((r) => [`${names[r.kind] ?? ""}`, r.text, whereLine(r.where) && `(${whereLine(r.where)})`].filter(Boolean).join("\n")),
  ].join("\n\n");
