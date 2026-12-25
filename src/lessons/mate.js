// The cases that end in checkmate (model/mate.js), taught with little maps.
import { t } from "../i18n/i18n.js";
import { THREE, beside, inRow } from "./shared.js";

const world = {
  map: ["AAAAA", "AAAAA", "AAAAA", "AAAAA", "AAAAA"],
  rooms: () => ({ A: t("Salotto") }),
  mate: true,
  labels: true,
};
const alone = (piece, at, more = {}) => ({ ...world, pieces: { a: piece }, cast: { a: { at } }, ...more });
const attacks = (of, who, more) => ({ of, type: "attacks", params: { targetId: `@c:${who}` }, ...more });
const furniture = [
  { type: "table", at: [0, 1] },
  { type: "plant", at: [3, 4] },
  { type: "shelf", at: [1, 3] },
  { type: "lamp", at: [4, 1] },
];

export default {
  id: "mate",
  title: () => t("Scacco matto"),
  pages: [
    {
      title: () => t("Le persone sono pezzi degli scacchi"),
      text: () => [
        t("La vittima è il re. Ogni sospettato è un pezzo: il simbolo è accanto al suo nome."),
        t(
          "Ogni pezzo tiene sotto tiro delle caselle, cioè quelle dove potrebbe muovere. Nelle pagine che seguono c'è un pezzo alla volta."
        ),
        t(
          "Non serve saper giocare a scacchi: basta sapere dove arriva ogni pezzo. Le caselle sotto tiro sono segnate sulla mappa quando piazzi le persone."
        ),
      ],
      world: {
        ...world,
        pieces: { a: "rook", b: "bishop" },
        cast: { a: { at: [4, 2] }, b: { at: [3, 1] }, v: { at: [0, 4], victim: true } },
      },
    },
    {
      title: () => t("La torre"),
      text: () => [
        t("La torre va dritta: tutta la riga e tutta la colonna, quanto vuole."),
        t(
          "Si ferma al primo ostacolo, un mobile o una persona. Qui la pianta in R3 C5 la ferma verso est, e il tavolo in R1 C3 verso nord."
        ),
      ],
      world: alone("rook", [2, 2], {
        objects: [
          { type: "table", at: [0, 2] },
          { type: "plant", at: [2, 4] },
        ],
      }),
    },
    {
      title: () => t("L'alfiere"),
      text: () => [
        t("L'alfiere va solo in diagonale, quanto vuole, e si ferma anche lui al primo ostacolo."),
        t("La pianta in R2 C4 gli chiude la strada: R1 C5, dietro la pianta, è al sicuro."),
      ],
      world: alone("bishop", [2, 2], { objects: [{ type: "plant", at: [1, 3] }] }),
    },
    {
      title: () => t("La regina"),
      text: () => [t("La regina è torre e alfiere insieme: riga, colonna e diagonali, fino al primo ostacolo.")],
      world: alone("queen", [2, 2], { objects: [{ type: "plant", at: [1, 3] }] }),
    },
    {
      title: () => t("Il cavallo"),
      text: () => [
        t("Il cavallo salta a L: due caselle in una direzione e una di lato."),
        t("È l'unico che non si ferma davanti agli ostacoli: li salta."),
      ],
      world: alone("knight", [2, 2], {
        objects: [
          { type: "table", at: [1, 2] },
          { type: "plant", at: [2, 3] },
        ],
      }),
    },
    {
      title: () => t("Il pedone"),
      text: () => [t("Il pedone tiene sotto tiro solo le due caselle in diagonale sopra di lui, verso nord.")],
      world: alone("pawn", [2, 2]),
    },
    {
      title: () => t("Lo scacco e il matto"),
      text: () => [
        t("L'assassino è chi dà scacco: l'unico pezzo che tiene sotto tiro il re. Non conta chi è nella stanza."),
        t(
          "Dev'essere anche matto: il re non ha dove scappare. Ogni casella attorno a lui, anche in diagonale, è occupata da un mobile o è sotto il tiro di qualcuno."
        ),
        t(
          "Qui il cavallo di Carla dà scacco al re in R1 C1. Attorno: in R1 C2 c'è il tavolo, mentre R2 C1 e R2 C2 sono sotto il tiro della regina. È matto."
        ),
        t(
          "Se un pezzo sta accanto al re, qualcun altro deve difenderlo, cioè tenere sotto tiro la sua casella: se no il re lo mangerebbe."
        ),
      ],
      world: {
        ...world,
        objects: furniture,
        pieces: { a: "rook", b: "queen", c: "knight" },
        cast: { a: { at: [4, 3] }, b: { at: [2, 1] }, c: { at: [1, 2] }, v: { at: [0, 0], victim: true } },
      },
    },
    {
      title: () => t("Tiene sotto tiro qualcuno"),
      text: () => [
        t("Anna è l'alfiere e deve arrivare a Bruno in diagonale, senza ostacoli in mezzo."),
        t(
          "Due persone non sono mai nella stessa riga o colonna. Quindi una torre non tiene mai sotto tiro nessuno, e una regina lo fa solo in diagonale. Vale anche per lo scacco al re."
        ),
      ],
      world: { ...world, pieces: { a: "bishop", b: "rook" }, cast: { b: { at: [2, 2] } }, objects: [{ type: "plant", at: [1, 3] }] },
      show: { plain: true },
      clue: attacks("a", "b"),
    },
    {
      title: () => t("Quante persone tiene sotto tiro"),
      text: () => [
        t(
          "Si contano le persone che il suo pezzo può raggiungere. La vittima non conta. Il cavallo di Anna deve arrivare a una sola fra Bruno e Carla."
        ),
      ],
      world: { ...world, pieces: { a: "knight", b: "rook", c: "bishop" }, cast: { b: { at: [2, 2] }, c: { at: [4, 3] } } },
      show: { plain: true },
      clue: { of: "a", type: "attacksCount", params: { count: 1 } },
    },
    {
      title: () => t("Da quanti pezzi è sotto tiro"),
      text: () => [
        t("Qui si guarda al contrario: quanti pezzi arrivano sulla sua casella."),
        t("Bruno è un alfiere e Carla un cavallo. Anna deve stare dove arriva uno solo dei due."),
      ],
      world: { ...world, pieces: { a: "rook", b: "bishop", c: "knight" }, cast: { b: { at: [2, 2] }, c: { at: [4, 3] } } },
      clue: { of: "a", type: "attackedBy", params: { count: 1 } },
    },
  ],
  example: {
    world: { ...world, objects: furniture, pieces: { a: "rook", b: "queen", c: "knight" }, cast: THREE },
    solution: { a: [4, 3], b: [2, 1], c: [1, 2], v: [0, 0] },
    clues: [
      inRow("a", 5),
      { of: "a", type: "attackedBy", params: { count: 1 } },
      attacks("b", "c"),
      inRow("b", 3),
      beside("c", "shelf"),
      inRow("c", 2),
    ],
    steps: [
      { uses: [4, 5], about: ["c"], text: () => t("Carla è nella riga 2 e accanto allo scaffale: {c}.") },
      { uses: [3], about: ["b"], text: () => t("Bruno è nella riga 3. Per ora può essere in tutta la riga.") },
      {
        uses: [2],
        about: ["b", "c"],
        text: () =>
          t(
            "Bruno è la regina e tiene sotto tiro Carla: non sono nella stessa colonna, quindi la prende in diagonale. Dalla riga 3 alla riga 2 è un passo solo: Bruno è in {b}."
          ),
      },
      { uses: [0], about: ["a"], text: () => t("Anna è nella riga 5: {a}. In R5 C2 c'è la lampada.") },
      {
        uses: [1],
        about: ["a", "b", "c"],
        text: () =>
          t(
            "Un pezzo tiene sotto tiro Anna. Il cavallo di Carla dalla riga 2 non arriva alla riga 5: è la regina, in diagonale. Da R3 C4 toccherebbe R5 C2, dove c'è la lampada; da R3 C2 tocca R5 C4. Bruno è in {b}, Anna in {a}, e Carla, in diagonale con Bruno, in {c}."
          ),
      },
      { uses: [], about: ["v"], text: () => t("Al re restano le righe 1 e 4 e le colonne 1 e 5: {v}. In R4 C5 c'è la pianta.") },
      {
        uses: ["rule"],
        about: ["v"],
        text: () =>
          t(
            "In R1 C5 il cavallo gli dà scacco, ma può scappare in R1 C4. In R4 C1 lo scacco è della regina, ma può scappare in R5 C1. In {v} lo tiene sotto tiro solo il cavallo; il tavolo occupa R1 C2, e la regina tiene R2 C1 e R2 C2: è matto. L'assassina è Carla."
          ),
      },
    ],
  },
};
