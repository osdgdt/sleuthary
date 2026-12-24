import { pieceWord } from "../src/player/pieceMark.js";
import { caseMechanics } from "../src/player/caseMechanics.js";
import { ENTRIES, buildExample } from "../src/glossary/examples.js";
import { assert, assertEqual } from "./assert.js";

export const tests = [
  {
    name: "scacco matto: accanto al nome si legge il pezzo di ognuno, e la vittima è il re",
    fn: () => {
      const { puzzle } = buildExample(ENTRIES.find((e) => e.type === "attacks"));
      const suspects = puzzle.characters.filter((c) => !c.isVictim);
      suspects[0].piece = "knight";
      assertEqual(pieceWord(suspects[0], puzzle), "Cavallo", "senza «(scacchi)»");
      assertEqual(pieceWord({ ...suspects[0], isVictim: true }, puzzle), "Re");
      const rules = caseMechanics(puzzle)
        .find((m) => m.id === "mate")
        .lines.join(" ");
      for (const piece of ["Torre", "alfiere", "regina", "cavallo", "pedone"])
        assert(rules.includes(piece), `la regola non dice come si muove: ${piece}`);
      assertEqual(pieceWord(suspects[0], { ...puzzle, grid: { ...puzzle.grid, mate: undefined } }), null, "solo nei casi di scacco matto");
    },
  },
];
