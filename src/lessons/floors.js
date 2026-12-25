// The skyscrapers and the trains (model/sectors.js), taught with little maps.
import { t } from "../i18n/i18n.js";
import { NOT, THREE, compass, inCol, inRow } from "./shared.js";

const world = {
  map: ["AAB", "AAB", "CDD", "CDD", "EEF", "EEF"],
  rooms: () => ({ A: t("Terrazza"), B: t("Serra"), C: t("Studio"), D: t("Salotto"), E: t("Atrio"), F: t("Portineria") }),
  floors: { sizes: [2, 2, 2], names: () => [t("Attico"), t("Primo piano"), t("Pianterreno")] },
  labels: true,
};
const order = (of, relation, who, more) => ({ of, type: "floorOrder", params: { relation, targetId: `@c:${who}` }, ...more });
const together = (of, who, more) => ({
  of,
  type: "sharesWith",
  params: { relation: "same", axis: "floor", targetId: `@c:${who}` },
  ...more,
});

const floors = {
  id: "floors",
  title: () => t("Grattacielo: più piani"),
  pages: [
    {
      title: () => t("Un palazzo a più piani"),
      text: () => [
        t("La mappa è un palazzo: ogni riquadro è un piano. Il primo in alto è il piano più alto."),
        t(
          "Ogni piano ha le sue righe e le sue colonne, che ricominciano da 1. Per questo le caselle si chiamano col piano: «Attico R1 C1», «Pianterreno R1 C1»."
        ),
      ],
      world: { ...world, cast: {} },
    },
    {
      title: () => t("Una persona per riga e per colonna, in ogni piano"),
      text: () => [
        t("In ogni piano c'è al massimo una persona per riga e una per colonna. Righe e colonne di piani diversi non si disturbano."),
        t("Anna e Bruno sono tutti e due in una riga 1, ma di piani diversi: va bene."),
      ],
      world: { ...world, cast: { a: { at: [0, 0] }, b: { at: [2, 2] } } },
    },
    {
      title: () => t("Il pilastro: mai uno sopra l'altro"),
      text: () => [
        t(
          "C'è una regola in più: la stessa posizione, cioè la stessa riga e la stessa colonna del piano, può averla una sola persona in tutto il palazzo."
        ),
        t("Anna è in Attico R1 C1. Nessuno può stare in R1 C1 del Primo piano o del Pianterreno: sono sotto di lei."),
      ],
      world: { ...world, cast: { a: { at: [0, 0] } } },
      show: {
        cells: [
          {
            at: [
              [2, 0],
              [4, 0],
            ],
            as: "no",
          },
        ],
      },
    },
    {
      title: () => t("Nord, sud, est, ovest: solo sullo stesso piano"),
      text: () => [
        t(
          "«È a est di Bruno» vuol dire: sullo stesso piano di Bruno e più a est. Chi è su un altro piano non è né a est né a ovest di lui."
        ),
        t("Lo stesso vale per «a nord» e «a sud», e per «accanto»."),
      ],
      world: { ...world, cast: { b: { at: [2, 0] } } },
      clue: compass("a", "east", "b"),
    },
    {
      title: () => t("Più in alto, più in basso"),
      text: () => [
        t("Conta solo il piano, non la casella. Bruno è al Pianterreno: Anna può essere al Primo piano o in Attico."),
        t("Le caselle grigie sono sullo stesso pilastro di Bruno."),
      ],
      world: { ...world, cast: { b: { at: [4, 1] } } },
      clue: order("a", "higher", "b"),
    },
    {
      title: () => t("Subito sopra, subito sotto"),
      text: () => [t("«Subito sopra» è il piano vicino, uno solo. Bruno è al Pianterreno: Anna è al Primo piano, non in Attico.")],
      world: { ...world, cast: { b: { at: [4, 1] } } },
      clue: order("a", "justAbove", "b"),
    },
    {
      title: () => t("Allo stesso piano"),
      text: () => [
        t("Basta essere sullo stesso piano, anche in stanze diverse. Le righe e le colonne di Bruno in quel piano restano escluse."),
      ],
      world: { ...world, cast: { b: { at: [2, 1] } } },
      clue: together("a", "b"),
    },
    {
      title: () => t("Non più in alto"),
      text: () => [
        t(
          "Se Anna NON è a un piano più alto di Bruno, può essere sul suo stesso piano oppure più in basso. Non dimenticare lo stesso piano!"
        ),
      ],
      world: { ...world, cast: { b: { at: [2, 1] } } },
      clue: order("a", "higher", "b", NOT),
    },
    {
      title: () => t("Riga e colonna in un palazzo"),
      text: () => [
        t(
          "«Riga 2» vuol dire la seconda riga di un piano qualsiasi, e lo stesso vale per le colonne: qui le righe buone sono tre, una per piano."
        ),
      ],
      world: { ...world, cast: {} },
      clue: inRow("a", 2),
    },
  ],
  example: {
    world: {
      ...world,
      cast: THREE,
      objects: [
        { type: "plant", at: [0, 2] },
        { type: "table", at: [2, 1] },
        { type: "chair", at: [3, 0] },
        { type: "lamp", at: [5, 1] },
      ],
    },
    solution: { a: [1, 2], b: [5, 0], c: [0, 0], v: [4, 1] },
    clues: [
      inCol("a", 3),
      together("a", "c"),
      inCol("b", 1),
      order("b", "lower", "c"),
      { of: "c", type: "onFloor", params: { floorId: "@f:0" } },
    ],
    steps: [
      { uses: [4], about: ["c"], text: () => t("Carla è al piano «Attico»: {c}. In R1 C3 c'è la pianta.") },
      { uses: [0], about: ["a"], text: () => t("Anna è nella colonna 3 di uno dei tre piani: {a}.") },
      {
        uses: [1],
        about: ["a", "c"],
        text: () =>
          t("Anna è allo stesso piano di Carla, quindi in Attico: {a}. La riga 2 dell'Attico è occupata, e Carla è nella riga 1: {c}."),
      },
      { uses: [3], about: [], text: () => t("Bruno è a un piano più basso di Carla: Primo piano o Pianterreno.") },
      { uses: [2], about: ["b"], text: () => t("Bruno è nella colonna 1: {b}.") },
      {
        uses: ["rule"],
        about: ["b", "v"],
        text: () =>
          t(
            "In Attico le due righe sono occupate, quindi la vittima è più in basso, e nella sua stanza può esserci solo Bruno. Al Primo piano Bruno sarebbe nello Studio, che ha solo la colonna 1: la vittima non ci sta. Sono al Pianterreno, nell'Atrio. In R2 C2 c'è la lampada: la vittima è in {v} e Bruno in {b}."
          ),
      },
      {
        uses: [],
        about: ["c"],
        text: () =>
          t(
            "Manca Carla: Attico R1 C1 o R1 C2? La vittima è in R1 C2 al Pianterreno, e la stessa posizione non si può ripetere sugli altri piani: Carla è in {c}. L'assassino è Bruno, solo con la vittima nell'Atrio."
          ),
      },
    ],
  },
};
export default floors;

const cars = {
  map: ["AABB", "AABB", "AABB"],
  rooms: () => ({ A: t("Merci"), B: t("Passeggeri") }),
  wagons: { sizes: [2, 2], names: () => [t("Merci"), t("Passeggeri")] },
  labels: true,
};
export const train = {
  id: "train",
  title: () => t("Treno: più vagoni"),
  pages: [
    {
      title: () => t("I vagoni sono uno accanto all'altro"),
      text: () => [
        t(
          "La mappa è un treno. Le colonne continuano da un vagone all'altro: C1 e C2 nel primo, C3 e C4 nel secondo. In tutto il treno c'è una sola persona per colonna."
        ),
        t("Le righe invece si ripetono in ogni vagone, e ogni vagone ha le sue: una persona per riga in ciascun vagone."),
        t("Anna e Bruno sono tutti e due nella riga 1, ma in vagoni diversi: va bene."),
      ],
      world: { ...cars, cast: { a: { at: [0, 0] }, b: { at: [0, 2] } } },
    },
    {
      title: () => t("Che cosa resta libero"),
      text: () => [
        t("Bruno è in R2 C1. Esclude la colonna 1, e la riga 2 solo del suo vagone: le caselle con la croce."),
        t("R2 C3 e R2 C4, nell'altro vagone, restano libere."),
      ],
      world: { ...cars, cast: { b: { at: [1, 0] } } },
      show: {
        cells: [
          {
            at: [
              [0, 0],
              [2, 0],
              [1, 1],
            ],
            as: "no",
          },
          {
            at: [
              [1, 2],
              [1, 3],
            ],
            as: "ok",
          },
        ],
      },
    },
    {
      title: () => t("Le direzioni valgono in tutto il treno"),
      text: () => [
        t("I vagoni sono in fila, quindi nord, sud, est e ovest si confrontano anche fra vagoni diversi."),
        t("«A sud di Bruno» vuol dire in una riga più in basso, in qualunque vagone."),
      ],
      world: { ...cars, cast: { b: { at: [0, 0] } } },
      clue: compass("a", "south", "b"),
    },
    {
      title: () => t("Riga: una per vagone"),
      text: () => [t("«Riga 1» è la prima riga di un vagone qualsiasi. «Colonna 3», invece, è una sola in tutto il treno.")],
      world: { ...cars, cast: {} },
      clue: inRow("a", 1),
    },
  ],
  example: {
    world: {
      ...cars,
      cast: THREE,
      objects: [
        { type: "crate", at: [0, 0] },
        { type: "chair", at: [1, 2] },
        { type: "barrel", at: [2, 1] },
        { type: "lamp", at: [0, 3] },
      ],
    },
    solution: { a: [2, 3], b: [1, 0], c: [0, 2], v: [0, 1] },
    clues: [compass("a", "south", "b"), inCol("b", 1), inRow("c", 1), inCol("c", 3)],
    steps: [
      {
        uses: [2],
        about: ["c"],
        text: () => t("Carla è nella riga 1 di uno dei due vagoni: {c}. Nelle altre due caselle ci sono una cassa e una lampada."),
      },
      { uses: [3], about: ["c"], text: () => t("È nella colonna 3, quindi nel vagone Passeggeri: {c}.") },
      { uses: [1], about: ["b"], text: () => t("Bruno è nella colonna 1, nel vagone Merci: {b}.") },
      {
        uses: [0],
        about: ["b", "a"],
        text: () =>
          t(
            "Anna è a sud di Bruno, anche se in un altro vagone. Se Bruno fosse nella riga 3, sotto non ci sarebbe niente: è in {b}. Anna è nella riga 3. In R3 C2 c'è il barile e la colonna 3 è di Carla: è in {a}."
          ),
      },
      {
        uses: ["rule"],
        about: ["v"],
        text: () =>
          t(
            "Alla vittima resta la colonna 2. La riga 2 del vagone Merci è di Bruno e in R3 C2 c'è il barile: è in {v}. Anche Carla è in una riga 1, ma dell'altro vagone: va bene. Con la vittima c'è solo Bruno: è lui l'assassino."
          ),
      },
    ],
  },
};
