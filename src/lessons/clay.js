// The footprints on the wet ground (model/clay.js), taught with little maps.
import { t } from "../i18n/i18n.js";
import { FOUR, NOT } from "./shared.js";

const map = ["AAABB", "AAABB", "AAABB", "AAABB", "AAABB"];
const rooms = () => ({ A: t("Campo"), B: t("Tribuna") });
const steps = (...cells) => cells.map(([row, col]) => [row, col]);
const clay = {
  wet: [
    [0, 3],
    [0, 4],
    [1, 3],
    [1, 4],
    [2, 3],
  ],
  trails: [
    { from: "east", path: steps([4, 4], [4, 3], [4, 2]) },
    { from: "north", path: steps([0, 0], [1, 0], [2, 0], [3, 0]) },
    { from: "south", path: steps([4, 1], [3, 1], [2, 1], [1, 1], [1, 2]), wet: true },
    { from: "west", path: steps([0, 0], [0, 1], [0, 2]), wet: true },
  ],
};
const world = { map, rooms, labels: true, clay, cast: {} };
// a lane from the north and one from the west, crossing in a puddle on the wet ground
const puddle = {
  map,
  rooms,
  labels: true,
  clay: {
    wet: steps([1, 2], [1, 3], [1, 4], [2, 3], [3, 3]),
    trails: [
      { from: "west", path: steps([1, 0], [1, 1]), wet: true },
      { from: "north", path: steps([0, 3]), wet: true },
    ],
  },
  cast: {},
};
const trail = (type, params) => (of, more) => ({ of, type, params, ...more });
const meets = (of, who, more) => ({ of, type: "trailMeets", params: { targetId: `@c:${who}`, count: 1 }, ...more });

export default {
  id: "clay",
  title: () => t("Le orme"),
  pages: [
    {
      title: () => t("Ognuno sta in fondo alla sua scia"),
      text: () => [
        t("Ogni sospettato è entrato da un bordo della mappa, ha camminato e si è fermato. Restano le orme: una scia a testa."),
        t("Il numero segna l'ingresso, il cerchio segna dove la scia finisce: lì c'è una persona. Quale persona, lo devi scoprire tu."),
        t("La scia 1 entra da est e finisce in R5 C3. La scia 2 entra da nord e finisce in R4 C1."),
        t("I pulsanti sotto la mappa mostrano una scia alla volta."),
      ],
      world,
    },
    {
      title: () => t("Sul bagnato le orme spariscono"),
      text: () => [
        t(
          "Le caselle bagnate hanno cancellato le orme. Chi ci è entrato ha tirato dritto, senza svoltare, e si è fermato da qualche parte lì dentro."
        ),
        t("La scia 3 va verso est ed entra nel bagnato dalla riga 2: chi l'ha lasciata è in R2 C4 oppure in R2 C5."),
        t("La scia 4 entra nel bagnato dalla riga 1: R1 C4 oppure R1 C5."),
      ],
      world,
      show: {
        cells: [
          {
            at: [
              [0, 3],
              [0, 4],
              [1, 3],
              [1, 4],
            ],
            as: "ok",
          },
        ],
      },
    },
    {
      title: () => t("La pozzanghera"),
      text: () => [
        t("Se due corsie bagnate si incrociano, all'incrocio c'è una pozzanghera: lì non si ferma nessuno."),
        t(
          "Qui una scia arriva da ovest sulla riga 2 e l'altra scende da nord sulla colonna 4. Si incrociano in R2 C4, che è esclusa per tutti."
        ),
      ],
      world: puddle,
      show: {
        cells: [
          { at: steps([1, 2], [1, 4], [2, 3], [3, 3]), as: "ok" },
          { at: steps([1, 3]), as: "no" },
        ],
      },
    },
    {
      title: () => t("La vittima e l'assassino"),
      text: () => [
        t("La vittima non ha una scia: è già lì quando gli altri arrivano, su una casella attraversata da qualcuno."),
        t("Chi è passato sopra la sua casella è l'assassino, ed è uno solo. Chi è nella sua stanza qui non conta."),
        t(
          "Con la vittima in R3 C2 l'assassino è la persona della scia 3, l'unica che passa di lì. In R1 C1 la vittima non può stare: ci passano due scie."
        ),
      ],
      world: { ...world, cast: { v: { at: [2, 1], victim: true } } },
      show: { cells: [{ at: steps([0, 0]), as: "no" }] },
    },
    {
      title: () => t("Da che parte è entrato"),
      text: () => [
        t("Conta il bordo dell'ingresso, dove c'è il numero, non la direzione in cui va dopo. Da sud è entrata solo la scia 3."),
      ],
      world,
      clue: trail("trailSide", { direction: "south" })("a"),
    },
    {
      title: () => t("Quante svolte"),
      text: () => [
        t("Una svolta è un cambio di direzione. Sul bagnato si va sempre dritti, quindi lì non ce ne sono."),
        t("Le scie 1, 2 e 4 sono dritte. La scia 3 svolta una volta, in R2 C2."),
      ],
      world,
      clue: trail("trailTurns", { count: 0 })("a"),
    },
    {
      title: () => t("Le scie che si incrociano"),
      text: () => [
        t("Due scie si incrociano in ogni casella che hanno in comune, anche all'ingresso e anche sul bagnato."),
        t("Bruno è in fondo alla scia 2. La scia 4 ha in comune con la sua la casella R1 C1: Anna può essere solo in fondo alla scia 4."),
      ],
      world: { ...world, cast: { b: { at: [3, 0] } } },
      clue: meets("a", "b"),
    },
    {
      title: () => t("Con quante persone si incrocia"),
      text: () => [
        t(
          "Qui si contano le persone, non le caselle. «Nessun'altra scia» vuol dire che la sua strada non ha nessuna casella in comune con le altre."
        ),
        t("La scia 3 e la scia 1 non toccano nessuno. La 2 e la 4 si toccano fra loro in R1 C1."),
      ],
      world: { ...world, cast: { b: { at: [3, 0] }, d: { at: [0, 4] } } },
      clue: trail("trailMeetsCount", { count: 0 })("a"),
    },
    {
      title: () => t("La scia più lunga"),
      text: () => [
        t("La lunghezza si conta in caselle, dall'ingresso alla casella dove si è fermato, comprese quelle bagnate."),
        t(
          "La scia 2 di Bruno è lunga 4. Chi è in R1 C4 ha camminato 4 caselle, chi è in R1 C5 ne ha camminate 5. Va bene solo la seconda: con la stessa lunghezza l'indizio è falso."
        ),
        t("Vanno bene anche R2 C4 e R2 C5, in fondo alla scia 3: fin lì sono 6 e 7 caselle."),
      ],
      world: { ...world, cast: { b: { at: [3, 0] } } },
      clue: trail("trailLonger", { targetId: "@c:b" })("a"),
    },
    {
      title: () => t("All'asciutto o sul bagnato"),
      text: () => [
        t(
          "Chi finisce sul bagnato è in una delle caselle bagnate davanti alla sua scia. Le scie 1 e 2 finiscono all'asciutto, sul cerchio."
        ),
      ],
      world,
      clue: trail("trailWet", {})("a"),
    },
  ],
  example: {
    world: { ...world, cast: FOUR },
    solution: { a: [1, 3], b: [0, 4], c: [4, 2], d: [3, 0], v: [2, 1] },
    clues: [
      trail("trailTurns", { count: 1 })("a"),
      trail("trailLonger", { targetId: "@c:d" })("b"),
      trail("trailWet", {})("c", NOT),
      trail("trailSide", { direction: "north" })("d"),
      meets("b", "d"),
    ],
    steps: [
      {
        uses: ["trails"],
        about: ["a", "b", "c", "d"],
        text: () =>
          t(
            "Prima gli arrivi: le scie 1 e 2 finiscono in R5 C3 e R4 C1, le scie 3 e 4 sul bagnato, in R2 C4 o C5 e in R1 C4 o C5. Una persona per ogni scia."
          ),
      },
      { uses: [3], about: ["d"], text: () => t("Dario è entrato da nord: solo la scia 2 parte da lì. È in {d}.") },
      { uses: [2], about: ["c"], text: () => t("Carla è all'asciutto. La scia 2 è di Dario, quindi la sua è la scia 1: è in {c}.") },
      {
        uses: [0],
        about: ["a"],
        text: () => t("Anna ha svoltato una volta: è la scia 3, che sale verso nord, piega verso est e sparisce nel bagnato. È in {a}."),
      },
      {
        uses: [1],
        about: ["b", "a"],
        text: () =>
          t(
            "A Bruno resta la scia 4. Quella di Dario è lunga 4 caselle e la sua è più lunga: non può fermarsi in R1 C4 (4 caselle), è in {b} (5 caselle). La colonna 5 è occupata, quindi Anna è in {a}."
          ),
      },
      {
        uses: [4],
        about: [],
        text: () =>
          t("Controllo: le scie di Bruno e di Dario hanno in comune solo R1 C1. Si incrociano una volta sola, come dice l'indizio."),
      },
      {
        uses: ["rule"],
        about: ["v"],
        text: () =>
          t(
            "Alla vittima restano la riga 3 e la colonna 2: {v}. Sopra quella casella passa solo la scia 3, quella di Anna: è lei l'assassina, anche se è nell'altra stanza."
          ),
      },
    ],
  },
};
