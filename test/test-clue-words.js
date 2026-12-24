import { WORDS, keyWords } from "../src/player/clueEmphasis.js";
import { WORD_KEYS, wordEntry } from "../src/player/clueWords.js";
import { buildTutorialCase } from "../src/tutorial/tutorialCase.js";
import { describeClue } from "../src/model/clueTypes.js";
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
  {
    name: "indizi: «È seduto/a» segue il genere di chi parla",
    fn: () => {
      const { puzzle } = buildTutorialCase();
      const who = puzzle.characters[0];
      const say = (gender) => {
        who.gender = gender;
        return describeClue({ id: "x", type: "onObjectType", characterId: who.id, params: { objectTypeId: "anySeat" } }, puzzle);
      };
      assert(/sedut[ao]\.$/.test(say("female")) && say("female").includes("seduta"), say("female"));
      assert(say("male").includes("seduto."), say("male"));
    },
  },
  {
    name: "indizi: chi parla conta tra le persone della sua stanza, e la frase lo dice",
    fn: () => {
      const { puzzle } = buildTutorialCase();
      const who = puzzle.characters[0];
      const conditions = [
        { type: "hasProperty", params: { property: "female" } },
        { type: "hasProperty", params: { property: "sittingOn", objectTypeId: "carpet" } },
      ];
      const params = { who: "count", count: 1, property: "several", conditionJoiner: "and", conditions };
      const say = (gender, p) => {
        who.gender = gender;
        return describeClue({ id: "x", type: "inOwnRoom", characterId: who.id, params: p }, puzzle);
      };
      assert(say("female", params).endsWith(", contando anche lei."), say("female", params));
      assert(!say("male", params).includes("contando"), say("male", params));
      assert(say("male", { who: "count", count: 2, property: "male" }).endsWith(", contando anche lui."), "due uomini");
      assert(!say("male", { who: "count", count: 2, property: "female" }).includes("contando"), "due donne, detto da un uomo");
    },
  },
];
