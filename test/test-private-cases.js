import { assert, assertEqual } from "./assert.js";
import { normalizeEmail, parseCaseFile, privatePuzzleId } from "../src/community/privateCasePolicy.js";
import { createPuzzle } from "../src/model/puzzle.js";

export const tests = [
  {
    name: "casi privati: l'email di un invito in minuscolo, e niente che non sia un indirizzo",
    fn() {
      assertEqual(normalizeEmail("  Nome.Cognome@Gmail.com "), "nome.cognome@gmail.com");
      for (const bad of ["", "nome", "nome@", "a b@c.it", "a/b@c.it", null]) assertEqual(normalizeEmail(bad), null);
    },
  },
  {
    name: "casi privati: il file di un caso si legge, il resto si rifiuta",
    fn() {
      const puzzle = createPuzzle("Prova");
      assertEqual(parseCaseFile(JSON.stringify(puzzle))?.title, "Prova");
      assertEqual(parseCaseFile(JSON.stringify({ puzzle }))?.title, "Prova");
      assert(parseCaseFile("non è json") === null);
      assert(parseCaseFile("{}") === null);
      assertEqual(privatePuzzleId("ABCD2345"), "private_ABCD2345");
    },
  },
];
