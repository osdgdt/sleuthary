// Gli strumenti che contano i casi: il caso d'esempio, la forma di un caso, le premesse più piccole.
import { exampleCase } from "../tools/example-case.mjs";
import { shapeOf } from "../tools/library-stats.mjs";
import { fewestPremises } from "../tools/lib/book-premises.mjs";
import { buildTutorialCase } from "../src/tutorial/tutorialCase.js";
import { assert, assertEqual } from "./assert.js";

export const tests = [
  {
    name: "caso d'esempio: mappa, indizi e passi pronti da disegnare, senza richiami a cose della pagina",
    fn: () => {
      const data = exampleCase();
      assertEqual(data.people.length, 4);
      assertEqual(data.steps.at(-1).kind, "killer");
      assert(
        data.clues.every((c) => c.cells.length > 0 && c.text),
        "ogni indizio ha testo e caselle"
      );
      assert(data.solver.length > 5 && data.solver.every((s) => s.name && s.text), "i passi del solver hanno nome e frase");
      assert(!JSON.stringify([data.objects, data.people]).includes("url("), "nessun filtro della pagina nei disegni");
    },
  },
  {
    name: "forma di un caso: solo numeri e tipi, niente nomi",
    fn: async () => {
      const { puzzle } = buildTutorialCase();
      const shape = await shapeOf(puzzle);
      assertEqual(shape.people, 4);
      assertEqual(shape.clues.length, 3);
      assertEqual(shape.furniture.carpet, 2);
      assertEqual(shape.edges.window, 1);
      assertEqual(shape.mentions.shelf, 1);
      const text = JSON.stringify(shape);
      assert(!puzzle.characters.some((c) => text.includes(c.name)), "nessun nome");
    },
  },
  {
    name: "premesse: quelle che bastano, e non di più",
    fn: () => {
      const { puzzle, characters } = buildTutorialCase();
      const { anna, bruno, carla } = characters;
      const at = (who, row, col) => ({ type: "at", characterId: who.id, cell: { row, col } });
      const first = fewestPremises(puzzle, at(carla, 3, 3), []);
      assertEqual(first.clues.length, 1, "Carla: basta il suo indizio");
      const scope = [
        { id: 1, fact: at(carla, 3, 3) },
        { id: 2, fact: at(bruno, 1, 0) },
      ];
      const third = fewestPremises(puzzle, at(anna, 0, 1), scope);
      assertEqual(third.clues.length, 1, "Anna: il suo indizio");
      assertEqual(third.steps.length, 2, "e i posti degli altri due");
      assertEqual(fewestPremises(puzzle, at(anna, 2, 2), scope), null, "quello che è falso non segue da niente");
    },
  },
];
