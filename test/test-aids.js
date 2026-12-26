// L'interruttore degli aiuti: predefinito acceso, si ricorda, avvisa la pagina, spegne le ombreggiature delle righe.
import { activeAids, aidsOn, setAids } from "../src/util/aids.js";
import { DEFAULT_SETTINGS, holdMs, readSettings, resetSettings, setSetting } from "../src/util/settings.js";
import { useBackendForTests } from "../src/storage/storage.js";
import { shadeTakenLines } from "../src/player/boardAids.js";
import { assert, assertEqual } from "./assert.js";

// Runs `fn` on a storage of its own.
function withStore(start, fn) {
  const data = new Map(Object.entries(start));
  useBackendForTests({
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  });
  try {
    fn(data);
  } finally {
    useBackendForTests(null);
  }
}

const fakeBoard = () => {
  const classes = new Set(["line-taken"]);
  const node = { classList: { remove: (c) => classes.delete(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } };
  return {
    classes,
    board: { grid: { size: { rows: 1, cols: 1 }, cells: [[{}]], zones: [], objects: [] }, cells: new Map([["0,0", node]]) },
  };
};

export const tests = [
  {
    name: "aiuti: acceso di partenza, la scelta si ricorda",
    fn: () => {
      assertEqual(aidsOn(), true);
      setAids(false);
      assertEqual(aidsOn(), false);
      setAids(true);
      assertEqual(aidsOn(), true);
    },
  },
  {
    name: "aiuti spenti: le righe già prese non si ombreggiano",
    fn: () => {
      const { classes, board } = fakeBoard();
      shadeTakenLines(board, { aids: { takenLines: false }, placements: new Map() });
      assert(!classes.has("line-taken"), "ombreggiatura tolta");
    },
  },
  {
    name: "opzioni: valori di partenza, scelte ricordate, valori senza senso ignorati, si rimette tutto com'era",
    fn: () =>
      withStore({}, (data) => {
        assertEqual(JSON.stringify(readSettings()), JSON.stringify(DEFAULT_SETTINGS));
        assertEqual(holdMs(), 500);
        setSetting("hold", "long");
        setSetting("timer", false);
        setSetting("hold", "eterna");
        setSetting("inventata", true);
        assertEqual(holdMs(), 900);
        assertEqual(readSettings().timer, false);
        assert(!("inventata" in readSettings()));
        data.set("murdoku:settings", JSON.stringify({ hold: "toString", timer: 3, rooms: false }));
        assertEqual(readSettings().hold, "normal");
        assertEqual(readSettings().timer, true);
        assertEqual(readSettings().rooms, false);
        resetSettings();
        assertEqual(JSON.stringify(readSettings()), JSON.stringify(DEFAULT_SETTINGS));
      }),
  },
  {
    name: "opzioni: ogni aiuto si spegne da solo, e il tasto generale li spegne tutti",
    fn: () =>
      withStore({}, () => {
        setSetting("lineSummary", false);
        assertEqual(activeAids().lineSummary, false);
        assertEqual(activeAids().freeCounts, true);
        setAids(false);
        assert(Object.values(activeAids()).every((on) => on === false));
        setAids(true);
        assertEqual(activeAids().lineSummary, false, "la scelta di prima resta");
      }),
  },
  {
    name: "opzioni: chi aveva spento il vecchio riepilogo lo ritrova spento, e può riaccenderlo",
    fn: () =>
      withStore({ "murdoku:line-summary": "false" }, () => {
        const { lineSummary, freeCounts, rooms, spotlight } = readSettings();
        assertEqual([lineSummary, freeCounts, rooms, spotlight].join(), "false,false,false,true");
        setSetting("rooms", true);
        assertEqual(readSettings().rooms, true);
        assertEqual(readSettings().lineSummary, false);
        resetSettings();
        assertEqual(readSettings().lineSummary, true);
      }),
  },
];
