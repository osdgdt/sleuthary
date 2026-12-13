// Glossary entries of the maps where the sea rises (see examples.js for the format of an entry).
import { t } from "../i18n/i18n.js";

const MAP = ["AABCC", "AABCC", "AABCC", "AABCC", "AABCC"];
const ROOM_NAMES = () => ({ A: t("Giungla"), B: t("Spiaggia"), C: t("Montagna") });
const SINKS = { A: 2, B: 1 };

export const TIDE_ENTRIES = [
  {
    id: "underAt",
    type: "underAt",
    family: "tides",
    owner: "a",
    params: { tide: 1 },
    explain: () => t("Con le maree alcune zone finiscono sott'acqua, ma nessuno si muove: chi era lì si ritrova in mare."),
    world: { map: MAP, rooms: ROOM_NAMES, sinks: SINKS, cast: { b: { at: [3, 0] }, c: { at: [4, 3] } } },
  },
  {
    id: "sameIslet",
    type: "sameIslet",
    family: "tides",
    owner: "a",
    params: { tide: 1, targetId: "@c:b" },
    explain: () => t("Un isolotto è un gruppo di caselle asciutte che si toccano di lato, anche di zone diverse. L'acqua li separa."),
    world: { map: MAP, rooms: ROOM_NAMES, sinks: SINKS, cast: { b: { at: [3, 0] }, c: { at: [4, 3] } } },
  },
  {
    id: "isletMates",
    type: "isletMates",
    family: "tides",
    owner: "a",
    params: { tide: 1, count: 1 },
    explain: () => t("Conta le altre persone che, con quella marea, stanno sullo stesso isolotto."),
    world: { map: MAP, rooms: ROOM_NAMES, sinks: SINKS, cast: { b: { at: [3, 0] }, c: { at: [4, 3] } } },
  },
];
