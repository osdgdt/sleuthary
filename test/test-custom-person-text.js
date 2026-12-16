// «Nella riga subito a nord della sua c'è qualcuno che è un Nobile»: la condizione di un'altra frase si legge, non diventa «?».
import { createPuzzle, addCharacter } from "../src/model/puzzle.js";
import { resizeGrid } from "../src/model/grid.js";
import { describeClue } from "../src/model/clueTypes.js";
import { assert, assertEqual } from "./assert.js";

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
  {
    name: "una catena di «oppure» è un elenco numerato, e una persona sola non è «uno fra»",
    fn() {
      const puzzle = createPuzzle("Catena");
      puzzle.grid = resizeGrid(puzzle.grid, 4, 4);
      const a = addCharacter(puzzle, "Damien", "person1", false);
      const one = (row) => ({ type: "someoneOfSet", params: { personIds: [a.id], customClue: { type: "inRow", params: { row } } } });
      const or = (x, y) => ({ type: "orGeneral", params: { joiner: "or", a: x, b: y } });
      const text = describeClue({ id: "x", type: "orGeneral", characterId: null, params: or(one(1), or(one(2), one(3))).params }, puzzle);
      assert(text.startsWith("Almeno una di queste cose"), text);
      assert(text.includes("(1) Damien") && text.includes("(3) Damien") && !text.includes("Uno fra"), text);
    },
  },
  {
    name: "«ha un ruolo» (anche in elenco), «l'unico del suo ruolo che…» con un'altra condizione e «più condizioni» senza «era era»",
    fn() {
      const puzzle = createPuzzle("Varie");
      puzzle.grid = resizeGrid(puzzle.grid, 4, 4);
      const a = addCharacter(puzzle, "Anna", "person1", false);
      puzzle.roles = { everyone: false, defs: [{ id: "role_0", name: "Acrobata", rule: "none" }], counts: { role_0: 1 } };
      const say = (type, params) => describeClue({ id: "x", type, characterId: a.id, params }, puzzle);
      assertEqual(say("hasRole", { roleId: ["*"] }), "Ha un ruolo.");
      const role = { type: "hasRole", params: { roleId: "role_0" } };
      const only = say("onlyOfOwnRole", { property: "custom", customClue: role });
      assert(!only.includes("?") && only.includes("Acrobata"), only);
      const mixed = describeClue(
        {
          id: "y",
          type: "lineAtOffset",
          characterId: a.id,
          params: {
            direction: "south",
            distance: 1,
            what: "someone",
            property: "several",
            conditions: [
              { type: "hasProperty", params: { property: "custom", customClue: role } },
              {
                type: "hasProperty",
                params: { property: "custom", customClue: { type: "adjacent", params: { targetId: "objtype:table" } } },
              },
            ],
            where: "anywhere",
          },
        },
        puzzle
      );
      assert(mixed.includes("che è un Acrobata e accanto a un tavolo") && !mixed.includes("era era") && !mixed.includes("è è"), mixed);
    },
  },
];
