// The lights in the dark (model/lights.js), taught with little maps.
import { t } from "../i18n/i18n.js";
import { FOUR, NOT, beside, compass } from "./shared.js";

const world = {
  map: ["AAABB", "AAABB", "AAABB", "CCCDD", "CCCDD"],
  rooms: () => ({ A: t("Cucina"), B: t("Salotto"), C: t("Studio"), D: t("Bagno") }),
  lights: 1,
  labels: true,
  cast: {},
};
const lit = (of, who, more) => ({ of, type: "litBy", params: { targetId: `@c:${who}` }, ...more });
const seen = (of, count, more) => ({ of, type: "lightsSeen", params: { count }, ...more });

export default {
  id: "lights",
  title: () => t("Al buio: le luci"),
  pages: [
    {
      title: () => t("Ognuno ha una luce"),
      text: () => [
        t("È buio, e ogni sospettato ha una luce che illumina le caselle intorno a lui, a un passo di distanza, anche in diagonale."),
        t("Anna è in R2 C2: la sua luce arriva a tutte le caselle attorno, dalla riga 1 alla 3 e dalla colonna 1 alla 3."),
        t("La vittima non ha la luce."),
      ],
      world: { ...world, cast: { a: { at: [1, 1] } } },
    },
    {
      title: () => t("La luce non passa i muri"),
      text: () => [
        t("La luce si ferma al muro: illumina solo caselle della stessa stanza."),
        t("Bruno è in R3 C3, in Cucina. R3 C4 e R4 C3 sono a un passo da lui, ma sono in altre stanze: restano al buio."),
      ],
      world: { ...world, cast: { b: { at: [2, 2] } } },
      show: {
        cells: [
          {
            at: [
              [2, 3],
              [3, 2],
            ],
            as: "no",
          },
        ],
      },
    },
    {
      title: () => t("Dove due luci si toccano è viola"),
      text: () => [
        t("Una casella illuminata da due persone diventa viola."),
        t(
          "Una persona ha sempre la sua luce addosso. Quindi, se la raggiunge anche la luce di un altro, sta nel viola. Le due cose vanno insieme: se Anna vede la luce di Bruno, Bruno vede quella di Anna."
        ),
      ],
      world: { ...world, cast: { a: { at: [0, 1] }, b: { at: [1, 2] } } },
    },
    {
      title: () => t("È nella luce di qualcuno"),
      text: () => [
        t("Anna deve essere a un passo da Bruno, anche in diagonale, e nella sua stanza."),
        t(
          "Le caselle nella riga e nella colonna di Bruno sono escluse, come sempre: restano le quattro in diagonale, meno quelle oltre il muro."
        ),
      ],
      world: { ...world, cast: { b: { at: [1, 2] } } },
      clue: lit("a", "b"),
    },
    {
      title: () => t("Non è nella luce di qualcuno"),
      text: () => [
        t(
          "Qui basta che sia lontana più di un passo, oppure in un'altra stanza. R1 C4 e R3 C4 sono vicine a Bruno, ma dall'altra parte del muro: vanno bene."
        ),
      ],
      world: { ...world, cast: { b: { at: [1, 2] } } },
      clue: lit("a", "b", NOT),
    },
    {
      title: () => t("Sta nel viola"),
      text: () => [
        t(
          "Non dice di chi è l'altra luce: basta che la raggiunga quella di almeno una persona. La vittima non conta, perché non ha la luce."
        ),
      ],
      world: { ...world, cast: { b: { at: [1, 1] }, c: { at: [3, 4] }, v: { at: [4, 0], victim: true } } },
      clue: { of: "a", type: "inPurple", params: {} },
    },
    {
      title: () => t("Quante luci vede"),
      text: () => [
        t("Si contano le luci degli altri che arrivano sulla sua casella. La sua non conta mai."),
        t("In R2 C2 arrivano sia quella di Bruno sia quella di Carla: due luci. È l'unica casella che va bene."),
      ],
      world: { ...world, cast: { b: { at: [0, 0] }, c: { at: [2, 2] } } },
      clue: seen("a", 2),
    },
    {
      title: () => t("Non vede nessuna luce"),
      text: () => [
        t("È il contrario del viola: nessuno a un passo da lei nella sua stanza."),
        t("In questa mappa le va bene qualunque casella fuori dalla luce di Bruno e di Carla."),
      ],
      world: { ...world, cast: { b: { at: [1, 1] }, c: { at: [3, 4] } } },
      clue: seen("a", 0),
    },
  ],
  example: {
    world: {
      ...world,
      cast: FOUR,
      objects: [
        { type: "table", at: [1, 1] },
        { type: "plant", at: [3, 4] },
        { type: "chair", at: [2, 0] },
        { type: "shelf", at: [0, 3] },
        { type: "lamp", at: [4, 1] },
      ],
    },
    solution: { a: [4, 2], b: [3, 1], c: [1, 0], d: [0, 4], v: [2, 3] },
    clues: [compass("a", "south", "b"), compass("a", "east", "b"), lit("b", "a"), beside("c", "table"), seen("c", 0), beside("d", "shelf")],
    steps: [
      { uses: [5], about: ["d"], text: () => t("Dario è accanto allo scaffale, in Salotto: {d}.") },
      { uses: [3], about: ["c"], text: () => t("Carla è accanto al tavolo, in Cucina: {c}.") },
      {
        uses: [2],
        about: ["b", "a"],
        text: () =>
          t(
            "Bruno è nella luce di Anna: sono vicini in diagonale e nella stessa stanza. In Cucina no: con Carla sarebbero in tre nelle righe 1, 2 e 3, e Dario non avrebbe più una riga. In Salotto e in Bagno no: con Dario sarebbero in tre in due colonne. Sono nello Studio: {b}."
          ),
      },
      {
        uses: [0],
        about: ["a", "b"],
        text: () => t("Anna è a sud di Bruno: lei è nella riga 5 e lui nella riga 4. Bruno è in {b}, Anna in {a}."),
      },
      { uses: [1], about: ["a"], text: () => t("Anna è anche a est di Bruno: è in {a}.") },
      {
        uses: [4],
        about: ["c"],
        text: () =>
          t("Le colonne 2 e 3 sono occupate: Carla è in {c}. Controllo: in Cucina non c'è nessun altro, quindi non vede nessuna luce."),
      },
      {
        uses: ["rule"],
        about: ["d", "v"],
        text: () =>
          t("La riga 2 è di Carla, quindi Dario è in {d}. Alla vittima resta {v}, in Salotto, da sola con Dario: è lui l'assassino."),
      },
    ],
  },
};
