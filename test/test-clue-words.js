import { WORDS, keyWords } from "../src/player/clueEmphasis.js";
import { WORD_KEYS, wordEntry } from "../src/player/clueWords.js";
import { buildTutorialCase } from "../src/tutorial/tutorialCase.js";
import { assert, assertEqual } from "./assert.js";

export const tests = [
  {
    name: "parole in grassetto: ognuna ha una spiegazione, in italiano e in inglese",
    fn: () => {
      for (const list of Object.values(WORDS))
        for (const word of list) {
          const entry = wordEntry(WORD_KEYS[word]);
          assert(entry?.title && entry.text, `manca la spiegazione di «${word}»`);
        }
    },
  },
  {
    name: "parole in grassetto: ognuna dice che cosa è (idea, stanza della mappa, oggetto)",
    fn: () => {
      const { puzzle } = buildTutorialCase();
      const zone = puzzle.grid.zones[0];
      const keys = keyWords(`Era accanto a ${zone.name}, nella riga di Anna.`, puzzle).map((w) => w.key);
      assertEqual(JSON.stringify(keys), JSON.stringify(["next", `zone:${zone.id}`, "row"]));
    },
  },
];
