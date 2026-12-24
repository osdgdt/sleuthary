// What the words in bold of a clue mean in this game, one short entry each (the popover of a clue, cluePopover.js). The wording
// follows the solver (solver/predicates): «next to» is the four cells around, in the same room; rows and columns are numbered
// from the top and from the left.
import { t } from "../i18n/i18n.js";

// word in the clue (it, en) -> the idea it stands for
export const WORD_KEYS = {
  accanto: "next",
  "next to": "next",
  beside: "next",
  vicino: "near",
  vicina: "near",
  riga: "row",
  righe: "row",
  row: "row",
  rows: "row",
  colonna: "column",
  colonne: "column",
  column: "column",
  columns: "column",
  stanza: "room",
  stanze: "room",
  room: "room",
  rooms: "room",
  angolo: "corner",
  angoli: "corner",
  corner: "corner",
  corners: "corner",
  "da solo": "alone",
  "da sola": "alone",
  alone: "alone",
  insieme: "together",
  together: "together",
  nessuno: "nobody",
  nessuna: "nobody",
  nobody: "nobody",
  bordo: "edge",
  edge: "edge",
  centro: "centre",
  centre: "centre",
  center: "centre",
};

export function wordEntry(key) {
  const entries = {
    next: () => [
      t("Accanto"),
      t("Nella casella a nord, sud, est o ovest, nella stessa stanza. In diagonale non conta."),
      t(
        "Una porta o una finestra è accanto a chi sta nelle caselle che ha ai lati. Di una stanza si è accanto stando fuori, contro la sua parete."
      ),
    ],
    near: () => [t("Più vicino"), t("La distanza si conta in passi: righe di differenza più colonne di differenza.")],
    row: () => [
      t("Riga"),
      t("Una fila orizzontale. Le righe si contano dall'alto: R1 è la prima."),
      t("In ogni riga c'è al massimo una persona."),
    ],
    column: () => [
      t("Colonna"),
      t("Una fila verticale. Le colonne si contano da sinistra: C1 è la prima."),
      t("In ogni colonna c'è al massimo una persona."),
    ],
    room: () => [t("Stanza"), t("Le caselle dello stesso colore chiuse dalle linee spesse. Il nome è sulla mappa o nella legenda.")],
    corner: () => [
      t("Angolo"),
      t("Una casella con il bordo (o il muro) su due lati che si toccano: in un angolo della stanza o della mappa."),
    ],
    alone: () => [t("Da solo"), t("Nella sua stanza non c'è nessun'altra persona.")],
    together: () => [t("Insieme"), t("Vale anche per qualcun altro: per esempio un'altra persona è accanto allo stesso oggetto.")],
    nobody: () => [t("Nessuno"), t("Nessuna persona: se l'indizio dice «nessuno», quel posto è libero.")],
    edge: () => [t("Bordo"), t("Le righe e le colonne più esterne della mappa.")],
    centre: () => [t("Centro"), t("La parte più interna della mappa, lontana dal bordo.")],
  };
  const make = entries[key];
  if (!make) return null;
  const [title, text, note] = make();
  return { title, text, note: note ?? "" };
}
