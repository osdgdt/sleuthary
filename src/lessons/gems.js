// The gem rush (model/gems.js), taught with little maps.
import { t } from "../i18n/i18n.js";
import { CORNER_ROOMS, THREE, beside, inRoom, threeRooms } from "./shared.js";

const gem = (row, col) => ({ type: "gem", at: [row, col] });
const world = { map: CORNER_ROOMS, rooms: threeRooms, labels: true, gems: true, cast: {}, objects: [gem(1, 1)] };
const taken = (of, count) => ({ of, type: "gemsTaken", params: { count } });
const against = (type, of, who) => ({ of, type, params: { targetId: `@c:${who}` } });

export default {
  id: "gems",
  title: () => t("Corsa alle gemme"),
  pages: [
    {
      title: () => t("Ogni gemma ha due rivali"),
      text: () => [
        t(
          "In ogni riga e in ogni colonna c'è una persona sola. Quindi ogni gemma se la contendono in due: chi è nella sua riga e chi è nella sua colonna."
        ),
        t("La arraffa chi è a meno passi. Qui Anna è a un passo dalla gemma, Bruno a due: la gemma è di Anna."),
        t("Quando ci sono tutti e due, la mappa colora la gemma e la strada di chi l'ha presa."),
      ],
      world: { ...world, cast: { a: { at: [1, 0] }, b: { at: [3, 1] } } },
    },
    {
      title: () => t("I muri e i mobili non contano"),
      text: () => [
        t(
          "Si contano solo i passi, in linea retta. Anna è in un'altra stanza e c'è un tavolo in mezzo: a due passi vince lei, perché Bruno è a tre."
        ),
        t("Chi sta proprio sulla gemma è a zero passi: è sua di sicuro."),
      ],
      world: { ...world, objects: [gem(0, 1), { type: "table", at: [0, 2] }], cast: { a: { at: [0, 3] }, b: { at: [3, 1] } } },
    },
    {
      title: () => t("A pari passi resta a terra"),
      text: () => [
        t("Anna e Bruno sono tutti e due a un passo: nessuno la prende, e la gemma resta lì."),
        t("Gioca anche la vittima: può arraffare una gemma come gli altri."),
      ],
      world: { ...world, cast: { a: { at: [1, 0] }, b: { at: [2, 1] } } },
    },
    {
      title: () => t("Quante gemme ha arraffato"),
      text: () => [
        t("Bruno è a due passi dalla gemma, nella sua colonna. Per prenderla, Anna dev'essere nella riga 2, a un passo solo."),
        t("In R2 C4 sarebbe a due passi anche lei: la gemma resterebbe a terra."),
      ],
      world: { ...world, cast: { b: { at: [3, 1] } } },
      clue: taken("a", 1),
    },
    {
      title: () => t("A mani vuote"),
      text: () => [
        t("È il contrario: basta che di ogni gemma lei non sia la più vicina. Anche a pari passi resta senza."),
        t("Bruno è a due passi. Le uniche caselle da escludere sono R2 C1 e R2 C3: lì sarebbe a un passo, e la prenderebbe lei."),
      ],
      world: { ...world, cast: { b: { at: [3, 1] } } },
      clue: taken("a", 0),
    },
    {
      title: () => t("Ha soffiato una gemma a qualcuno"),
      text: () => [
        t("Dice due cose insieme: la gemma se la contendevano proprio loro due, e Anna era a meno passi."),
        t("Bruno è nella riga della gemma, a due passi. Anna dev'essere nella sua colonna, a un passo."),
      ],
      world: { ...world, cast: { b: { at: [1, 3] } } },
      clue: against("gemsFrom", "a", "b"),
    },
    {
      title: () => t("Ha più gemme di un altro"),
      text: () => [
        t("Si contano le gemme di tutti e due. Bruno ne ha già una: è proprio lì sopra."),
        t("Per averne di più, Anna deve arraffare le altre due. In R3 C3 e in R4 C2 sono tutte e due a un passo da lei."),
      ],
      world: { ...world, objects: [gem(0, 0), gem(2, 1), gem(3, 2)], cast: { b: { at: [0, 0] } } },
      clue: against("gemsMore", "a", "b"),
    },
  ],
  example: {
    story: "theft",
    world: {
      ...world,
      cast: THREE,
      objects: [gem(1, 3), gem(1, 0), gem(2, 1), { type: "table", at: [1, 2] }, { type: "plant", at: [3, 0] }],
    },
    solution: { a: [3, 1], b: [2, 3], c: [1, 0], v: [0, 2] },
    clues: [
      beside("a", "plant"),
      taken("a", 1),
      { of: null, type: "gemsLeft", params: { count: 0 } },
      inRoom("b", "B"),
      against("gemsFrom", "a", "b"),
    ],
    steps: [
      { uses: [0], about: ["a"], text: () => t("Anna è accanto alla pianta, nello Studio: {a}.") },
      {
        uses: [1, 2],
        about: ["a"],
        text: () =>
          t(
            "In R3 C1 avrebbe due gemme a un passo, e nessuno può essere più vicino. A terra non ne è rimasta nessuna, quindi le avrebbe prese tutte e due. Ma ne ha una sola: è in {a}."
          ),
      },
      {
        uses: [3, 4],
        about: ["b"],
        text: () =>
          t(
            "Nella colonna di Anna c'è la gemma di R3 C2, a un passo da lei. L'ha soffiata a Bruno: lui è nella riga 3, in Salotto, a più di un passo. In R3 C3 sarebbero pari: è in {b}."
          ),
      },
      {
        uses: ["rule"],
        about: ["c", "v"],
        text: () =>
          t(
            "Restano le righe 1 e 2 e le colonne 1 e 3. In R2 C3 c'è il tavolo: uno è in R1 C3, l'altro in R2 C1. Il derubato dev'essere con una persona: è in {v}, in Salotto con Bruno. Carla è in {c}, e il ladro è Bruno."
          ),
      },
    ],
  },
};
