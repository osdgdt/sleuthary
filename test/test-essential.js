import { clumsy, distill, giveEveryoneAClue, notEssential, spareMechanic } from "../tools/lib/essential.mjs";
import { rng } from "../src/solver/composer.js";
import { assert, assertEqual } from "./assert.js";

// A toy case: the solutions are the numbers 0-63 and the answer is 63; a clue leaves the numbers its test accepts.
const bit = (n, mechanic, characterId = "a") => ({ characterId, mechanic, holds: (x) => (x >> n) & 1 });
const isMechanic = (k) => k.mechanic;
const count = (clues, max) => {
  let found = 0;
  for (let x = 0; x < 64 && found < max; x++) if (clues.every((k) => k.holds(x))) found++;
  return found;
};

export const tests = [
  {
    name: "meccanica indispensabile: gli indizi comuni cedono il posto, e ne restano solo di necessari",
    fn: () => {
      const mechanic = [0, 1, 2, 3, 4].map((n) => bit(n, true));
      const plain = [0, 1, 2, 5].map((n) => bit(n, false, "b"));
      const left = distill([...plain, ...mechanic], isMechanic, count, rng(3));
      assertEqual(count(left, 2), 1, "una soluzione sola");
      assertEqual(left.filter(isMechanic).length, 5, "la meccanica resta tutta");
      assertEqual(left.length, 6, "dei comuni resta solo quello che serve");
      assertEqual(spareMechanic(left, isMechanic, count), 0);
      assertEqual(notEssential(left, isMechanic, count), null);
    },
  },
  {
    name: "meccanica indispensabile: rifiuta un caso che si risolve anche senza, o con un indizio di troppo",
    fn: () => {
      const all = [0, 1, 2, 3, 4, 5];
      const few = [...[0, 1, 2].map((n) => bit(n, true)), ...[3, 4, 5].map((n) => bit(n, false))];
      assertEqual(notEssential(few, isMechanic, count), "pochi indizi della meccanica");
      const closed = [...[0, 1, 2, 3].map((n) => bit(n, true)), ...all.map((n) => bit(n, false))];
      assertEqual(notEssential(closed, isMechanic, count), "si risolve quasi senza la meccanica");
      const spare = [...all.map((n) => bit(n, true)), bit(0, true)];
      assertEqual(notEssential(spare, isMechanic, count), "un indizio della meccanica è di troppo");
    },
  },
  {
    name: "meccanica indispensabile: chi non ha indizi ne riceve uno che non toglie niente alla meccanica",
    fn: () => {
      const clues = [0, 1, 2, 3, 4, 5].map((n) => bit(n, true));
      const weak = { characterId: "b", mechanic: false, holds: (x) => x > 0 };
      const strong = bit(2, false, "b");
      const given = [...clues];
      assert(giveEveryoneAClue(given, [strong, weak], ["a", "b"], isMechanic, count, rng(1)), "uno va bene");
      assert(given.includes(weak) && !given.includes(strong), "quello debole");
      assert(!giveEveryoneAClue([...clues], [strong], ["b"], isMechanic, count, rng(1)), "nessuno va bene");
    },
  },
  {
    name: "meccanica indispensabile: niente caselle regalate, frasi doppie o «non esattamente 6»",
    fn: () => {
      const say = (characterId, type, params, negate = false) => ({ characterId, type, params, negate });
      const row = say("a", "inRowOrCol", { axis: "row", index: 1 });
      assert(clumsy([row, say("a", "inRowOrCol", { axis: "col", index: 2 })]), "la sua casella");
      assertEqual(clumsy([row, say("b", "inRowOrCol", { axis: "col", index: 2 })]), null, "di due persone va bene");
      const west = say("a", "directionDistance", { direction: "west", targetId: "b" });
      assert(clumsy([west, say("b", "directionDistance", { direction: "east", targetId: "a" })]), "detta due volte");
      assertEqual(clumsy([west, say("b", "directionDistance", { direction: "north", targetId: "a" })]), null, "l'altra direzione");
      assert(clumsy([say("a", "isletMates", { count: 6 }, true)]), "non esattamente 6");
      assertEqual(clumsy([say("a", "isletMates", { count: 1 }, true)]), null);
    },
  },
];
