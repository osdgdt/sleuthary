import { bookAllows, bookDraw, searchWeight } from "../tools/lib/book-style.mjs";
import { contrastFloors, floorGap, floorSpread, MIN_DELTA } from "../tools/lib/floor-contrast.mjs";
import { createGrid, addZone } from "../src/model/grid.js";
import { rng } from "../src/solver/composer.js";
import { assert, assertEqual } from "./assert.js";

const puzzle = { grid: { zones: [{ id: "z1" }], objects: [{ id: "o1", typeId: "table" }] }, characters: [{ id: "a" }, { id: "b" }] };
const clue = (type, params, negate = false) => ({ type, params, negate, characterId: "a" });

export const tests = [
  {
    name: "stile libro: accanto a oggetti (o a una stanza), direzioni solo rispetto a persone, niente «tra»",
    fn: () => {
      assert(bookAllows(clue("adjacent", { targetId: "objtype:table" }), puzzle), "accanto a un tavolo");
      assert(bookAllows(clue("adjacent", { targetId: "z1" }), puzzle), "accanto a una stanza");
      assert(bookAllows(clue("directionDistance", { direction: "south", targetId: "b" }), puzzle), "a sud di una persona");
      assert(!bookAllows(clue("directionDistance", { direction: "south", targetId: "z1" }), puzzle), "a sud di una stanza");
      assert(!bookAllows(clue("between", { targetAId: "a", targetBId: "z1" }), puzzle), "tra");
      assert(!bookAllows(clue("sharesWith", { relation: "notSame", targetId: "b" }), puzzle), "non nella stessa riga");
      assert(!bookAllows(clue("onlyOneWithProperty", { property: "adjacentTo", targetId: "z1" }), puzzle), "stanza dentro un altro");
      assert(bookAllows(clue("onObjectType", { objectTypeId: "table" }), puzzle), "su un oggetto della mappa");
      assert(!bookAllows(clue("onObjectType", { objectTypeId: "bus" }), puzzle), "su un oggetto che non c'è");
      assert(!bookAllows(clue("inOwnRoom", { propertyTarget: "objtype:bus" }), puzzle), "nella stanza di un oggetto che non c'è");
    },
  },
  {
    name: "stile libro: l'estrazione segue i pesi (prima il tipo, poi l'indizio)",
    fn: () => {
      const pool = [clue("adjacent", { targetId: "objtype:table" })];
      for (let i = 0; i < 50; i++) pool.push(clue("nextToWall", { i }));
      const draw = bookDraw(puzzle);
      const random = rng(1);
      let first = 0;
      for (let i = 0; i < 1000; i++) if (draw(pool, random)[0].type === "adjacent") first++;
      const share = searchWeight("adjacent") / (searchWeight("adjacent") + searchWeight("nextToWall"));
      assert(Math.abs(first / 1000 - share) < 0.05, `«accanto» ${first / 1000}, atteso circa ${share}`);
    },
  },
  {
    name: "pavimenti: due stanze confinanti hanno colori ben diversi, e nessun colore si ripete",
    fn: () => {
      const grid = createGrid(2, 4);
      const ids = ["linoleum", "tiles_white", "marble", "concrete"].map((t, i) => addZone(grid, `S${i}`, "#e8e8e8", t).id);
      grid.cells.forEach((row) => row.forEach((cell, c) => (cell.zoneId = ids[c])));
      assert(floorGap(grid) < MIN_DELTA, "uguali si confondono");
      contrastFloors(grid);
      assert(floorGap(grid) >= MIN_DELTA, `ancora troppo vicini: ${floorGap(grid)}`);
      assertEqual(new Set(grid.zones.map((z) => z.color)).size, 4);
      assert(floorSpread(grid) >= MIN_DELTA, `due stanze lontane si confondono: ${floorSpread(grid)}`);
    },
  },
];
