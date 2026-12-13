// Glossary entries of the maps in layers (see examples.js for the format of an entry).
import { t } from "../i18n/i18n.js";

const HALVES = ["AAABB", "AAABB", "AAABB", "AAABB", "AAABB"];
const ROOM_NAMES = () => ({ A: t("Cucina"), B: t("Salotto") });

export const RING_ENTRIES = [
  {
    id: "onRing",
    type: "onRing",
    family: "rings",
    owner: "a",
    params: { ring: 2 },
    explain: () =>
      t(
        "La mappa è fatta di anelli, uno dentro l'altro: il bordo è lo strato 1, poi si scende verso il cuore. Gli strati non sono le stanze."
      ),
    world: { map: HALVES, rooms: ROOM_NAMES, rings: true, cast: { b: { at: [0, 4] }, c: { at: [4, 2] } } },
  },
  {
    id: "ringOrder",
    type: "ringOrder",
    family: "rings",
    owner: "a",
    params: { relation: "inner", targetId: "@c:b" },
    explain: () => t("Si confrontano gli strati: «più dentro» vuol dire più vicino al cuore della mappa."),
    world: { map: HALVES, rooms: ROOM_NAMES, rings: true, cast: { b: { at: [0, 4] }, c: { at: [4, 2] } } },
  },
  {
    id: "ringMates",
    type: "ringMates",
    family: "rings",
    owner: "a",
    params: { count: 1 },
    explain: () => t("Conta le altre persone che stanno nello stesso anello del personaggio."),
    world: { map: HALVES, rooms: ROOM_NAMES, rings: true, cast: { b: { at: [3, 1] }, c: { at: [0, 4] } } },
  },
];
