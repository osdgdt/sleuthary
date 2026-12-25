// I ritratti su misura: capelli, teste e accessori si scelgono per nome, i colori si controllano, niente del caso finisce nel disegno.
import { portraitOf } from "../src/skin/paper/looks.js";
import { HEADS, MORE_ACCESSORIES, MORE_HAIR } from "../src/skin/paper/looksParts.js";
import { assert, assertEqual } from "./assert.js";

const draw = (look) => portraitOf({ look });

export const tests = [
  {
    name: "ritratti: ogni pezzo si disegna, ed è un SVG ben formato",
    fn: () => {
      const pieces = [
        ...Object.keys(MORE_HAIR).map((hair) => ({ hair, hairColor: "#aa3311" })),
        ...Object.keys(HEADS).map((head) => ({ head, skin: "#5aa84f" })),
        ...Object.keys(MORE_ACCESSORIES).map((name) => ({ accessories: [[name, "#123456"]] })),
      ];
      const plain = draw({});
      for (const look of pieces) {
        const svg = draw(look);
        assert(svg !== plain, `${JSON.stringify(look)} non cambia niente`);
        assert(!/undefined|NaN|\[object/.test(svg), JSON.stringify(look));
        const open = [...svg.matchAll(/<([a-zA-Z]+)[^>]*?(\/?)>/g)].filter((m) => m[2] !== "/").length;
        assertEqual(open, [...svg.matchAll(/<\/[a-zA-Z]+>/g)].length, `${JSON.stringify(look)}: tag aperti e chiusi`);
      }
    },
  },
  {
    name: "ritratti: un accessorio ha il suo colore, o quello di tutti",
    fn: () => {
      const svg = draw({
        accessories: [
          ["topHat", "#111222"],
          ["bow", "#333444"],
        ],
      });
      assert(svg.includes("#111222") && svg.includes("#333444"));
      assert(draw({ accessories: ["bow"], accessoryColor: "#555666" }).includes("#555666"));
    },
  },
  {
    name: "ritratti: nomi sconosciuti e colori che non sono colori non entrano nel disegno",
    fn: () => {
      const bad = `"/><script>x</script>`;
      const svg = draw({
        hair: bad,
        hairColor: bad,
        skin: bad,
        head: bad,
        outfit: bad,
        accessories: [bad, [bad, bad], ["bow", bad], null, 3, ["constructor", "#111111"]],
      });
      assert(!svg.includes("script"), svg);
    },
  },
];
