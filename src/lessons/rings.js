// The maps in layers (model/rings.js), taught with little maps.
import { t } from "../i18n/i18n.js";
import { FOUR, NOT, onA } from "./shared.js";

const world = {
  map: ["AAABB", "AAABB", "ACCCB", "DDCCB", "DDDBB"],
  rooms: () => ({ A: t("Cucina"), B: t("Salotto"), C: t("Studio"), D: t("Bagno") }),
  rings: true,
  labels: true,
};
const furnished = {
  ...world,
  objects: [
    { type: "table", at: [1, 1] },
    { type: "plant", at: [0, 4] },
    { type: "chair", at: [3, 1] },
    { type: "shelf", at: [4, 3] },
    { type: "lamp", at: [2, 3] },
  ],
};
const order = (of, relation, who, more) => ({ of, type: "ringOrder", params: { relation, targetId: `@c:${who}` }, ...more });

export default {
  id: "rings",
  title: () => t("A strati, come una cipolla"),
  pages: [
    {
      title: () => t("La mappa è fatta di strati"),
      text: () => [
        t("Oltre alle stanze, questa mappa ha degli strati: anelli uno dentro l'altro, come una cipolla."),
        t("Lo strato 1 è il bordo della mappa. Lo strato 2 è l'anello subito dentro. In mezzo c'è il cuore, qui la sola casella R3 C3."),
        t("«Più dentro» vuol dire più vicino al cuore, «più fuori» più vicino al bordo."),
      ],
      world,
    },
    {
      title: () => t("Gli strati non sono le stanze"),
      text: () => [
        t("Strati e stanze sono due cose diverse: gli anelli attraversano i muri."),
        t("Anna è in Cucina e Bruno è in Salotto: stanze diverse, ma tutti e due sul bordo, quindi nello stesso strato."),
        t("Carla è in Cucina come Anna, ma sta nello strato 2: stessa stanza, strati diversi."),
      ],
      world: { ...world, cast: { a: { at: [2, 0] }, b: { at: [0, 3] }, c: { at: [1, 1] } } },
    },
    {
      title: () => t("L'indizio che dice lo strato"),
      text: () => [
        t("Anna può stare in qualunque casella del 2° anello, in qualsiasi stanza. Le caselle del bordo e il cuore sono escluse."),
      ],
      world,
      clue: { of: "a", type: "onRing", params: { ring: 2 } },
    },
    {
      title: () => t("Più dentro, più fuori"),
      text: () => [
        t("Si confrontano solo gli strati, non la distanza. Bruno è nello strato 2: più dentro di lui c'è solo il cuore."),
        t("«Uno strato più dentro» sarebbe più preciso: esattamente l'anello successivo."),
      ],
      world: { ...world, cast: { b: { at: [1, 3] } } },
      clue: order("a", "inner", "b"),
    },
    {
      title: () => t("Quando l'indizio dice «non»"),
      text: () => [
        t("Bruno è sul bordo. Se Anna non è nel suo strato, sta nel 2° anello o nel cuore."),
        t("Le caselle grigie sono nella riga o nella colonna di Bruno: lì non può stare nessun altro, come sempre."),
      ],
      world: { ...world, cast: { b: { at: [0, 3] } } },
      clue: order("a", "same", "b", NOT),
    },
    {
      title: () => t("Quante persone nello stesso strato"),
      text: () => [
        t("Si contano gli altri nel suo anello, lei esclusa, in qualunque stanza."),
        t("Carla è sola nel 2° anello: lì Anna avrebbe un'altra persona. Sul bordo ne avrebbe due, Bruno e Dario: troppe."),
      ],
      world: { ...world, cast: { b: { at: [0, 3] }, c: { at: [3, 1] }, d: { at: [4, 4] } } },
      clue: { of: "a", type: "ringMates", params: { count: 1 } },
    },
  ],
  example: {
    world: { ...furnished, cast: FOUR },
    solution: { a: [3, 1], b: [1, 3], c: [2, 2], d: [0, 0], v: [4, 4] },
    clues: [
      onA("a", "chair"),
      order("a", "outer", "c"),
      { of: "b", type: "onRing", params: { ring: 1 }, ...NOT },
      { of: "c", type: "ringMates", params: { count: 0 } },
      order("d", "same", "b", NOT),
    ],
    steps: [
      {
        uses: [0],
        about: ["a"],
        text: () => t("Si comincia da un indizio normale: c'è una sola sedia, in {a}. Anna è lì, cioè nello strato 2."),
      },
      {
        uses: [1],
        about: ["c"],
        text: () => t("Anna è più fuori di Carla, quindi Carla è più dentro di lei. Più dentro dello strato 2 c'è solo il cuore: {c}."),
      },
      {
        uses: [2],
        about: ["b"],
        text: () =>
          t(
            "Bruno non è sul bordo e il cuore è occupato: è nello strato 2. Tolte le righe e le colonne di Anna e di Carla (e il tavolo), resta {b}."
          ),
      },
      {
        uses: [4],
        about: ["d", "v"],
        text: () =>
          t(
            "Dario non è nello strato 2 di Bruno: è sul bordo. Per lui e per la vittima restano le righe 1 e 5 e le colonne 1 e 5, cioè gli angoli. In R1 C5 c'è la pianta, quindi uno sta in R1 C1 e l'altro in R5 C5."
          ),
      },
      {
        uses: ["rule"],
        about: ["d", "v"],
        text: () =>
          t(
            "La vittima è in una stanza con una sola altra persona. In R1 C1 (Cucina) sarebbe da sola; in {v} (Salotto) c'è Bruno. Dunque Dario è in {d}, e l'assassino è Bruno."
          ),
      },
      {
        uses: [3],
        about: [],
        text: () => t("Controllo finale: Carla è davvero l'unica persona del suo strato, il cuore. Tutti gli indizi tornano."),
      },
    ],
  },
};
