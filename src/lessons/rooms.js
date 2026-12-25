// The seals and the thefts: rules about who shares a room. Taught with little maps.
import { t } from "../i18n/i18n.js";
import { HOME, THREE, compass, inRoom, onA } from "./shared.js";

const temple = {
  map: ["AAAB", "AABB", "CCBB", "CCDD"],
  rooms: () => ({ A: t("Cripta"), B: t("Navata"), C: t("Sacrestia"), D: t("Chiostro") }),
  labels: true,
  seals: [
    { kind: "anubis", at: [0, 2] },
    { kind: "anubis", at: [2, 3] },
    { kind: "ra", at: [2, 1] },
    { kind: "ra", at: [1, 0] },
  ],
};
const onSeal = (of, sealKind, more) => ({ of, type: "onSeal", params: { sealKind }, ...more });

export const seals = {
  id: "seals",
  title: () => t("Sigilli"),
  pages: [
    {
      title: () => t("Il sigillo di Anubi: da solo"),
      text: () => [
        t("Su alcune caselle c'è un sigillo. Chi sta su un sigillo di Anubi è da solo nella sua stanza."),
        t("Bruno è sul sigillo di Anubi in R3 C4: nella Navata non può esserci nessun altro, nemmeno la vittima."),
      ],
      world: { ...temple, cast: { b: { at: [2, 3] } } },
      show: {
        cells: [
          {
            at: [
              [0, 3],
              [1, 2],
              [1, 3],
              [2, 2],
            ],
            as: "no",
          },
        ],
      },
    },
    {
      title: () => t("Il sigillo di Ra: in compagnia"),
      text: () => [
        t("Chi sta su un sigillo di Ra NON è da solo: nella sua stanza c'è almeno un'altra persona."),
        t("Anna è sul sigillo di Ra in R2 C1: qualcuno dev'essere in Cripta con lei, nelle caselle verdi."),
      ],
      world: { ...temple, cast: { a: { at: [1, 0] } } },
      show: {
        cells: [
          {
            at: [
              [0, 1],
              [0, 2],
            ],
            as: "ok",
          },
        ],
      },
    },
    {
      title: () => t("Un sigillo può restare vuoto"),
      text: () => [
        t("Nessuno è obbligato a stare su un sigillo: la regola vale solo se qualcuno ci sta sopra."),
        t(
          "E vale per tutti, anche se nessun indizio lo dice: la vittima, per esempio, è sempre in compagnia dell'assassino, quindi non è mai su un sigillo di Anubi. Nemmeno l'assassino."
        ),
      ],
      world: { ...temple, cast: {} },
    },
    {
      title: () => t("L'indizio che parla di un sigillo"),
      text: () => [t("Dice su quale sigillo sta la persona, non quale casella: i sigilli di Ra sono due.")],
      world: { ...temple, cast: {} },
      clue: onSeal("a", "ra"),
    },
  ],
  example: {
    world: {
      ...temple,
      cast: THREE,
      objects: [
        { type: "table", at: [0, 0] },
        { type: "plant", at: [0, 3] },
        { type: "lamp", at: [3, 1] },
      ],
    },
    solution: { a: [1, 0], b: [2, 3], c: [3, 2], v: [0, 1] },
    clues: [onSeal("a", "ra"), onSeal("b", "anubis"), inRoom("c", "D")],
    steps: [
      { uses: [2], about: ["c"], text: () => t("Carla è nel Chiostro: {c}.") },
      { uses: [0], about: ["a"], text: () => t("Anna è su un sigillo di Ra: {a}. Lì non è da sola.") },
      { uses: [1], about: ["b"], text: () => t("Bruno è su un sigillo di Anubi: {b}. Lì è da solo.") },
      {
        uses: ["seals"],
        about: ["a", "b", "c"],
        text: () =>
          t(
            "Se Anna fosse in R3 C2, in Sacrestia, la sua compagnia potrebbe stare solo in R4 C1, ma la riga 4 è di Carla. Quindi Anna è in {a}, in Cripta. Bruno non può essere in Cripta con lei, perché dev'essere da solo: è in {b}. La colonna 4 è occupata: Carla è in {c}."
          ),
      },
      {
        uses: ["rule"],
        about: ["v"],
        text: () => t("Alla vittima resta {v}, in Cripta: è lei la compagnia di Anna sul sigillo di Ra. L'assassina è Anna."),
      },
    ],
  },
};

export const theft = {
  id: "theft",
  title: () => t("Un furto"),
  pages: [
    {
      title: () => t("Nessun delitto: un furto"),
      text: () => [
        t(
          "In questo caso nessuno muore: a una persona hanno rubato qualcosa. È disegnata in grigio come le vittime degli altri casi, e non ha indizi."
        ),
        t("Le regole sono le stesse di sempre. Il ladro è l'unica persona nella stanza di chi è stato derubato."),
        t("Qui, nello Studio, con la persona derubata c'è solo Anna: è lei la ladra."),
      ],
      world: { ...HOME, cast: { a: { at: [3, 1] }, b: { at: [1, 3] }, c: { at: [0, 2] }, v: { at: [2, 0], victim: true } } },
    },
  ],
  example: {
    story: "theft",
    world: HOME,
    solution: { a: [3, 1], b: [1, 3], c: [0, 2], v: [2, 0] },
    clues: [onA("a", "chair"), compass("b", "east", "c"), inRoom("c", "B")],
    steps: [
      { uses: [0], about: ["a"], text: () => t("Anna è sull'unica sedia: {a}.") },
      { uses: [2], about: ["c"], text: () => t("Carla è in Salotto: {c}. La colonna 2 e la riga 4 sono occupate da Anna.") },
      {
        uses: [1],
        about: ["b", "c"],
        text: () => t("Bruno è a est di Carla: lei è nella colonna 3 e lui nella 4. Carla è in {c}, Bruno in {b}."),
      },
      {
        uses: ["rule"],
        about: ["b", "c", "v"],
        text: () =>
          t(
            "Valerio, il derubato, dev'essere con una sola persona. Nella colonna 1 può stare in R1 C1, in Cucina da solo, o in R3 C1, nello Studio con Anna: è in {v}. Allora Bruno è in {b} e Carla in {c}. La ladra è Anna."
          ),
      },
    ],
  },
};
