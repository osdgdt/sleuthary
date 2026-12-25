// The lessons a case needs: one for each special rule of its map, in the order they are told. Only the names are here (the
// button above the clues shows them); the pages are loaded when the window opens (player/lessonView.js).
import { caseMechanics } from "../player/caseMechanics.js";
import { hasForged } from "../model/notebook.js";
import { t } from "../i18n/i18n.js";

const LOADERS = {
  basics: () => import("./basics.js").then((m) => m.default),
  rings: () => import("./rings.js").then((m) => m.default),
  idol: () => import("./idol.js").then((m) => m.default),
  clay: () => import("./clay.js").then((m) => m.default),
  lights: () => import("./lights.js").then((m) => m.default),
  notebook: () => import("./notebook.js").then((m) => m.notebook),
  forged: () => import("./notebook.js").then((m) => m.forged),
  mate: () => import("./mate.js").then((m) => m.default),
  floors: () => import("./floors.js").then((m) => m.default),
  train: () => import("./floors.js").then((m) => m.train),
  tides: () => import("./tides.js").then((m) => m.default),
  seals: () => import("./rooms.js").then((m) => m.seals),
  theft: () => import("./rooms.js").then((m) => m.theft),
  gems: () => import("./rooms.js").then((m) => m.gems),
};
export const LESSON_IDS = Object.keys(LOADERS);
export const loadLesson = (id) => LOADERS[id]();

// -> [{ id, title }]. A theft is an ordinary case with another word for the crime: it is told only next to a real new rule.
export function lessonsFor(puzzle) {
  const found = caseMechanics(puzzle)
    .map(({ id, title }) => (id === "notebook" && hasForged(puzzle.grid) ? { id: "forged", title } : { id, title }))
    .filter(({ id }) => id in LOADERS);
  if (puzzle.grid.objects.some((o) => o.typeId === "gem")) found.push({ id: "gems", title: t("Le gemme") });
  const theft = found.filter((l) => l.id === "theft");
  const rules = found.filter((l) => l.id !== "theft");
  return rules.length ? [...rules, ...theft] : [];
}
