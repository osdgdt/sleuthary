// Glossary entries of the cases on a clay court (see examples.js for the format of an entry).
import { t } from "../i18n/i18n.js";

const ONE_ROOM = ["AAAAA", "AAAAA", "AAAAA", "AAAAA", "AAAAA"];
const ROOM_NAMES = () => ({ A: t("Campo") });
// Anna's trail runs from the west along the second row, Bruno's comes down from the north and crosses it, Carla's comes
// in from the south and goes on over the wet ground (the top of the last column).
const clay = {
  wet: [
    [0, 4],
    [1, 4],
    [2, 4],
  ],
  trails: [
    {
      from: "west",
      path: [
        [1, 0],
        [1, 1],
        [1, 2],
        [1, 3],
      ],
    },
    {
      from: "north",
      path: [
        [0, 1],
        [1, 1],
        [2, 1],
      ],
    },
    {
      from: "south",
      path: [
        [4, 4],
        [3, 4],
      ],
      wet: true,
    },
  ],
};
// whoever the clue is about is not on the map yet
const world = { map: ONE_ROOM, rooms: ROOM_NAMES, clay, cast: { b: { at: [2, 1] }, c: { at: [0, 4] } } };
const wetWorld = { ...world, cast: { a: { at: [1, 3] }, b: { at: [2, 1] } } };

export const CLAY_ENTRIES = [
  {
    id: "trailMeets",
    type: "trailMeets",
    family: "clay",
    owner: "a",
    params: { targetId: "@c:b", count: 1 },
    explain: () => t("Due scie si incrociano in ogni casella che hanno in comune."),
    world,
  },
  {
    id: "trailMeetsCount",
    type: "trailMeetsCount",
    family: "clay",
    owner: "a",
    params: { count: 1 },
    explain: () => t("Conta le persone la cui scia tocca la sua, non quante volte."),
    world,
  },
  {
    id: "trailSide",
    type: "trailSide",
    family: "clay",
    owner: "a",
    params: { direction: "west" },
    explain: () => t("Il bordo da cui è entrato: il numero della scia sta su quel lato."),
    world,
  },
  {
    id: "trailTurns",
    type: "trailTurns",
    family: "clay",
    owner: "a",
    params: { count: 0 },
    explain: () => t("Una svolta è un cambio di direzione. Sul bagnato si va dritti."),
    world,
  },
  {
    id: "trailLonger",
    type: "trailLonger",
    family: "clay",
    owner: "a",
    params: { targetId: "@c:b" },
    explain: () => t("La lunghezza si conta in caselle, dall'ingresso a dove si è fermato, bagnato compreso."),
    world,
  },
  {
    id: "trailWet",
    type: "trailWet",
    family: "clay",
    owner: "c",
    params: {},
    explain: () => t("Chi è entrato nel bagnato ha tirato dritto ed è ancora lì: le sue orme non si vedono più."),
    world: wetWorld,
  },
];
