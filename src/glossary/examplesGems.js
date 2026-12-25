// Glossary entries of the gem rush (see examples.js for the format of an entry).
import { t } from "../i18n/i18n.js";

const world = {
  map: ["AAABB", "AAABB", "AAABB", "AAABB", "AAABB"],
  rooms: () => ({ A: t("Cucina"), B: t("Salotto") }),
  gems: true,
};
const gem = (row, col) => ({ type: "gem", at: [row, col] });

export const GEM_ENTRIES = [
  {
    id: "gemsTaken",
    type: "gemsTaken",
    family: "gems",
    owner: "a",
    params: { count: 1 },
    explain: () =>
      t(
        "Ogni gemma se la contendono la persona della sua riga e quella della sua colonna: la arraffa chi è a meno passi. Qui si contano le gemme arraffate dal personaggio."
      ),
    world: { ...world, objects: [gem(1, 1), gem(3, 3)], cast: { b: { at: [4, 1] }, c: { at: [0, 3] } } },
  },
  {
    id: "gemsMore",
    type: "gemsMore",
    family: "gems",
    owner: "a",
    params: { targetId: "@c:b" },
    explain: () => t("Si contano le gemme arraffate da tutti e due: il personaggio ne ha di più, anche di una sola."),
    world: { ...world, objects: [gem(1, 1), gem(3, 3)], cast: { b: { at: [4, 1] }, c: { at: [0, 3] } } },
  },
  {
    id: "gemsFrom",
    type: "gemsFrom",
    family: "gems",
    owner: "a",
    params: { targetId: "@c:b" },
    explain: () => t("Una gemma era contesa fra loro due, uno nella riga e l'altro nella colonna, e il personaggio era a meno passi."),
    world: { ...world, objects: [gem(1, 1)], cast: { b: { at: [4, 1] }, c: { at: [0, 3] } } },
  },
  {
    id: "gemsLeft",
    type: "gemsLeft",
    family: "gems",
    owner: null,
    params: { count: 1 },
    explain: () => t("Una gemma resta a terra quando le due persone che se la contendono sono a pari passi. Non dice quale gemma è."),
    world: { ...world, objects: [gem(1, 1)], cast: { a: { at: [1, 3] }, b: { at: [3, 1] }, c: { at: [0, 4] } } },
    falseCast: { b: [4, 1] },
  },
];
