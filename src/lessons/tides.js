// The maps where the sea rises (model/tides.js), taught with little maps.
import { t } from "../i18n/i18n.js";
import { FOUR, NOT, compass, onA } from "./shared.js";

const world = {
  map: ["AABCC", "AABCC", "DBBBC", "DDBEE", "DDBEE"],
  rooms: () => ({ A: t("Bosco"), B: t("Spiaggia"), C: t("Faro"), D: t("Porto"), E: t("Orto") }),
  sinks: { B: 1, A: 2 },
  labels: true,
  cast: {},
};
const under = (of, tide, more) => ({ of, type: "underAt", params: { tide }, ...more });
const same = (of, who, tide, more) => ({ of, type: "sameIslet", params: { tide, targetId: `@c:${who}` }, ...more });
const mates = (of, count, tide, more) => ({ of, type: "isletMates", params: { tide, count }, ...more });

export default {
  id: "tides",
  title: () => t("Le maree"),
  pages: [
    {
      title: () => t("Il mare sale due volte"),
      text: () => [
        t("Questa è la mappa con la bassa marea: tutto è all'asciutto."),
        t("Il mare salirà due volte e coprirà alcune zone. Le persone NON si muovono: chi era lì si ritrova in acqua."),
        t("Una persona per riga e per colonna, stanze, vittima: tutto il resto funziona come sempre."),
      ],
      world,
      show: { tide: 0 },
    },
    {
      title: () => t("La prima marea"),
      text: () => [
        t(
          "Con la prima marea va sott'acqua la Spiaggia. I pulsanti sotto la mappa fanno salire e scendere il mare: usali anche durante il gioco."
        ),
        t("Quello che resta all'asciutto si divide in isolotti."),
      ],
      world,
      show: { tide: 1 },
    },
    {
      title: () => t("Che cos'è un isolotto"),
      text: () => [
        t("Un isolotto è un gruppo di caselle asciutte che si toccano di lato, anche se sono di zone diverse. In diagonale non basta."),
        t(
          "Con la prima marea gli isolotti sono due. A sinistra il Bosco e il Porto stanno insieme, perché R2 C1 e R3 C1 si toccano. A destra il Faro e l'Orto stanno insieme, perché R3 C5 e R4 C5 si toccano."
        ),
        t("La Spiaggia, sott'acqua, li separa."),
      ],
      world,
      show: { tide: 1 },
    },
    {
      title: () => t("La seconda marea"),
      text: () => [
        t(
          "Con la seconda marea va sotto anche il Bosco, mentre la Spiaggia resta sotto. Gli isolotti ora sono due: il Porto da solo, e il Faro con l'Orto."
        ),
        t("Gli indizi dicono sempre di quale marea parlano: controlla la mappa con quella marea."),
      ],
      world,
      show: { tide: 2 },
    },
    {
      title: () => t("È in acqua"),
      text: () => [t("Con la prima marea è in acqua solo chi si trova in Spiaggia. Con la seconda lo sarebbe anche chi è nel Bosco.")],
      world,
      show: { tide: 1 },
      clue: under("a", 1),
    },
    {
      title: () => t("Sullo stesso isolotto"),
      text: () => [
        t("Bruno è al Faro. Con la prima marea il suo isolotto comprende anche l'Orto: Anna può stare in tutte e due le zone."),
        t("Chi è in acqua non è su nessun isolotto."),
      ],
      world: { ...world, cast: { b: { at: [1, 4] } } },
      show: { tide: 1 },
      clue: same("a", "b", 1),
    },
    {
      title: () => t("Non sullo stesso isolotto"),
      text: () => [
        t(
          "Attenzione: l'indizio è vero in due modi. Anna può essere su un altro isolotto, oppure in acqua, e allora non è su nessun isolotto."
        ),
      ],
      world: { ...world, cast: { b: { at: [1, 4] } } },
      show: { tide: 1 },
      clue: same("a", "b", 1, NOT),
    },
    {
      title: () => t("Quante persone sul suo isolotto"),
      text: () => [
        t("Si contano gli altri sul suo isolotto, lei esclusa. Conta anche la vittima."),
        t("Con la seconda marea Bruno è solo nel Porto: lì Anna avrebbe un'altra persona. Al Faro e nell'Orto ne avrebbe un'altra: Carla."),
      ],
      world: { ...world, cast: { b: { at: [4, 0] }, c: { at: [0, 3] } } },
      show: { tide: 2 },
      clue: mates("a", 1, 2),
    },
    {
      title: () => t("All'asciutto e da sola"),
      text: () => [
        t("Qui l'indizio dice due cose: è all'asciutto, e sul suo isolotto non c'è nessun altro. In acqua non vale."),
        t("Con la seconda marea Bruno è al Faro: Anna può essere solo nel Porto."),
      ],
      world: { ...world, cast: { b: { at: [0, 3] } } },
      show: { tide: 2 },
      clue: mates("a", 0, 2),
    },
  ],
  example: {
    world: {
      ...world,
      cast: FOUR,
      objects: [
        { type: "tree", at: [0, 0] },
        { type: "barrel", at: [3, 0] },
        { type: "crate", at: [3, 1] },
        { type: "lamp", at: [0, 4] },
        { type: "chair", at: [4, 3] },
      ],
    },
    solution: { a: [4, 3], b: [0, 1], c: [1, 2], d: [2, 0], v: [3, 4] },
    clues: [onA("a", "chair"), compass("b", "north", "c"), under("c", 1), mates("d", 0, 2), same("d", "c", 1, NOT)],
    steps: [
      { uses: [0], about: ["a"], text: () => t("Anna è sull'unica sedia, nell'Orto: {a}.") },
      {
        uses: [3],
        about: ["d"],
        text: () =>
          t(
            "Con la seconda marea restano due isolotti. Dario è all'asciutto e da solo: non può essere su quello del Faro e dell'Orto, dove c'è Anna. È nel Porto. La riga 5 è di Anna, e la riga 4 del Porto ha un barile e una cassa: è in {d}."
          ),
      },
      {
        uses: [2],
        about: ["c"],
        text: () => t("Carla è in acqua con la prima marea, quindi è in Spiaggia. La riga 5 è di Anna e la riga 3 è di Dario: {c}."),
      },
      { uses: [1], about: ["c"], text: () => t("Bruno è a nord di Carla, quindi lei non è nella prima riga: {c}.") },
      {
        uses: ["rule"],
        about: ["c", "b"],
        text: () =>
          t(
            "Se Carla fosse in R4 C3, Bruno e la vittima sarebbero in R1 C2 e in R2 C5: due zone diverse, e la vittima sarebbe da sola. Quindi Carla è in {c}. Nella riga 1 resta solo R1 C2, perché in R1 C5 c'è la lampada: Bruno è in {b}."
          ),
      },
      { uses: [], about: ["v"], text: () => t("Alla vittima resta {v}, nell'Orto, da sola con Anna: è lei l'assassina.") },
      { uses: [4], about: [], text: () => t("Controllo: con la prima marea Carla è in acqua, quindi Dario non è sul suo isolotto. Vero.") },
    ],
  },
};
