// The seals, the thefts and the gems: rules about who shares a room, or stands on what. Taught with little maps.
import { t } from "../i18n/i18n.js";
import { HOME, NOT, THREE, beside, compass, inRoom, onA } from "./shared.js";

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

const mine = {
  ...HOME,
  objects: [
    { type: "gem", at: [0, 1] },
    { type: "gem", at: [1, 3] },
    { type: "gem", at: [3, 0] },
    { type: "table", at: [2, 2] },
  ],
};
const inLine = (of, axis, more) => ({ of, type: "sharesWith", params: { axis, targetId: "@t:gem", relation: "same" }, ...more });

export const gems = {
  id: "gems",
  title: () => t("Le gemme"),
  pages: [
    {
      title: () => t("Chi sta su una gemma ce l'ha in mano"),
      text: () => [
        t("Sulla mappa ci sono delle gemme. Non sono ostacoli: ci si può stare sopra."),
        t("Chi sta su una casella con una gemma la tiene in mano. Una gemma può anche restare a terra, senza nessuno."),
        t("Qui Anna ha una gemma. Bruno no: è solo lì vicino."),
      ],
      world: { ...mine, cast: { a: { at: [0, 1] }, b: { at: [1, 2] } } },
    },
    {
      title: () => t("Si trova su una gemma"),
      text: () => [t("Le gemme sono tre: senza altri indizi, ognuna può essere la sua.")],
      world: { ...mine, cast: {} },
      clue: onA("a", "gem"),
    },
    {
      title: () => t("Accanto a una gemma"),
      text: () => [
        t(
          "«Accanto» vuol dire sopra, sotto, a destra o a sinistra di una gemma, nella stessa stanza. Mai in diagonale, e mai oltre un muro."
        ),
        t("R1 C3 è vicina alla gemma di R1 C2, ma in un'altra stanza: non vale."),
      ],
      world: { ...mine, cast: {} },
      clue: beside("a", "gem"),
    },
    {
      title: () => t("Nella riga o nella colonna di una gemma"),
      text: () => [
        t(
          "Qui i muri non contano: basta che nella sua riga ci sia una gemma, anche lontana. Vale anche se la gemma è proprio sotto di lei."
        ),
        t("L'unica riga senza gemme è la 3."),
      ],
      world: { ...mine, cast: {} },
      clue: inLine("a", "row"),
    },
    {
      title: () => t("Quante persone hanno una gemma"),
      text: () => [
        t("Un indizio può dire quante persone hanno una gemma, senza dire chi. Conta le gemme con qualcuno sopra, non quelle a terra."),
        t("Qui le persone con una gemma sono esattamente una, ed è Bruno. Anna può stare ovunque, ma non sulle altre gemme."),
      ],
      world: { ...mine, cast: { b: { at: [1, 3] } } },
      clue: { of: "a", type: "peopleCount", params: { count: 1, axis: "anywhere", property: "sittingOn", objectTypeId: "gem" } },
    },
  ],
  example: {
    story: "theft",
    world: mine,
    solution: { a: [0, 1], b: [2, 0], c: [1, 2], v: [3, 3] },
    clues: [onA("a", "gem"), inRoom("a", "A"), inLine("b", "row", NOT), beside("c", "gem"), inLine("c", "row")],
    steps: [
      { uses: [0], about: ["a"], text: () => t("Anna ha una gemma in mano: è in {a}.") },
      { uses: [1], about: ["a"], text: () => t("È in Cucina, dove c'è una gemma sola: {a}.") },
      {
        uses: [2],
        about: ["b"],
        text: () => t("Nella riga di Bruno non ci sono gemme: è la riga 3. In R3 C3 c'è il tavolo e la colonna 2 è di Anna: è in {b}."),
      },
      {
        uses: [3],
        about: ["c"],
        text: () =>
          t(
            "Carla è accanto a una gemma, nella stessa stanza. Le righe 1 e 3 e la colonna 2 sono occupate: resta {c}, accanto alla gemma di R2 C4."
          ),
      },
      { uses: [4], about: [], text: () => t("Controllo: nella riga 2 c'è la gemma di R2 C4. L'indizio di Carla torna.") },
      {
        uses: ["rule"],
        about: ["b", "v"],
        text: () =>
          t(
            "Valerio, il derubato, è nella riga 4, nello Studio, e con lui c'è una sola persona: il ladro. Anna è in Cucina e Carla in Salotto, quindi è Bruno: è nello Studio anche lui, in {b}. La colonna 1 è sua: Valerio è in {v}."
          ),
      },
    ],
  },
};
