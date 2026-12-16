// «Nella riga subito a nord della sua c'è qualcuno che è un Nobile»: la condizione di un'altra frase si legge, non diventa «?».
import { createPuzzle, addCharacter } from "../src/model/puzzle.js";
import { resizeGrid } from "../src/model/grid.js";
import { describeClue } from "../src/model/clueTypes.js";
import { assert } from "./assert.js";

export const tests = [
  {
    name: "«qualcuno» con una condizione di ruolo dice il ruolo, non «?»",
    fn() {
      const puzzle = createPuzzle("Ruoli");
      puzzle.grid = resizeGrid(puzzle.grid, 4, 4);
      const a = addCharacter(puzzle, "Anna", "person1", false);
      puzzle.roles = { everyone: true, defs: [{ id: "role_0", name: "Nobile", rule: "none" }], counts: { role_0: 2 } };
      const params = {
        direction: "north",
        distance: 1,
        what: "someone",
        property: "custom",
        customClue: { type: "hasRole", params: { roleId: "role_0" } },
        where: "anywhere",
      };
      const text = describeClue({ id: "x", type: "lineAtOffset", characterId: a.id, params }, puzzle);
      assert(!text.includes("?"), text);
      assert(text.includes("che è un Nobile"), text);
    },
  },
];
