// Glossary entries of the cases told backwards (see examples.js for the format of an entry). The little worlds show two
// minutes side by side: the crime on the left, one minute before on the right.
import { t } from "../i18n/i18n.js";

const MAP = ["AABBAABB", "AABBAABB", "AABBAABB", "AABBAABB"];
const ROOM_NAMES = () => ({ A: t("Studio"), B: t("Salotto") });
const world = (cast) => ({
  map: MAP,
  rooms: ROOM_NAMES,
  timeline: true,
  wagons: { sizes: [4, 4], names: () => [t("Il delitto"), t("Un minuto prima")] },
  cast,
});

export const TIMELINE_ENTRIES = [
  {
    id: "stepWay",
    type: "stepWay",
    family: "timeline",
    owner: "a",
    params: { way: "north" },
    explain: () =>
      t(
        "Nei casi che si riavvolgono, da un minuto all'altro ognuno fa esattamente un passo, anche in diagonale. «Dritto verso nord»: stessa colonna, una riga più su di un minuto prima."
      ),
    world: world({ a1: { at: [2, 5], of: "a", moment: 1 } }),
  },
  {
    id: "stepRoom",
    type: "stepRoom",
    family: "timeline",
    owner: "a",
    params: {},
    explain: () => t("Con l'ultimo passo il personaggio è entrato in un'altra stanza: un minuto prima stava altrove."),
    world: world({ a1: { at: [2, 5], of: "a", moment: 1 } }),
  },
  {
    id: "stepTrace",
    type: "stepTrace",
    family: "timeline",
    owner: "a",
    params: { targetId: "@c:b" },
    explain: () => t("La casella è quella dove stava l'altra persona un minuto prima: si guarda la stessa casella sulle due mappe."),
    world: world({ b: {}, b1: { at: [2, 6], of: "b", moment: 1 } }),
  },
];
