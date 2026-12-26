// Preistoria: chi ha una mansione sta solo sulle caselle di quella mansione; e gli oggetti del West e dell'era glaciale.
import { roleAllowsCell, roleColor, roleLabel, roleMarks, rolesSummary, ROLE_RULES } from "../src/model/roles.js";
import { setLanguageForSession } from "../src/i18n/i18n.js";
import { OBJECT_TYPES, isObjectTypeOccupiable } from "../src/model/icons.js";
import { assert, assertEqual } from "./assert.js";

const puzzle = {
  grid: { zones: [], cells: [[{ roleCell: "fisher" }, {}]] },
  roles: { everyone: false, defs: [{ id: "fisher", name: "Pescatore", rule: "onRoleCell" }], counts: {} },
};

export const tests = [
  {
    name: "ruoli: con «solo sulle sue caselle» la persona non sta altrove",
    fn() {
      assert(ROLE_RULES.includes("onRoleCell"), "la regola esiste");
      assertEqual(roleAllowsCell(puzzle, "fisher", 0, 0), true);
      assertEqual(roleAllowsCell(puzzle, "fisher", 0, 1), false);
      assertEqual(roleAllowsCell(puzzle, null, 0, 0), false);
      assertEqual(roleAllowsCell(puzzle, null, 0, 1), true);
    },
  },
  {
    name: "caselle dei ruoli: nome e iniziale nella lingua del sito, comunque li abbia scritti l'autore",
    async fn() {
      const roles = (...names) => ({ defs: names.map((name) => ({ id: name, name, rule: "onRoleCell" })), counts: {} });
      const marks = (r) => [...roleMarks(r).values()].join(" ");
      const names = (r) => r.defs.map(roleLabel).join(" ");
      const italian = roles("Cacciatore", "Pescatore", "Raccoglitore", "Artigiano", "Domatore");
      const english = roles("Hunter", "Fisher", "Gatherer", "Craftsman", "Tamer");
      for (const r of [italian, english]) {
        assertEqual(names(r), "Cacciatore Pescatore Raccoglitore Artigiano Domatore");
        assertEqual(marks(r), "C P R A D");
      }
      await setLanguageForSession("en");
      try {
        for (const r of [italian, english]) {
          assertEqual(names(r), "Hunter Fisher Gatherer Craftsman Tamer");
          assertEqual(marks(r), "H F G C T");
        }
        assert(rolesSummary({ ...puzzle, roles: italian })[0].includes("Hunter"));
      } finally {
        await setLanguageForSession("it");
      }
      assertEqual(marks(roles("Cacciatore", "Cuoco", "Pescatore")), "Ca Cu P", "stessa iniziale: due lettere");
      assertEqual(marks(roles("Yeti", "Wolves")), "Y W", "i nomi dell'autore restano i suoi");
    },
  },
  {
    name: "caselle dei ruoli: una mansione ha lo stesso colore in ogni caso, e due ruoli mai lo stesso",
    fn() {
      const roles = (...names) => ({ defs: names.map((name) => ({ id: name, name, rule: "onRoleCell" })), counts: {} });
      assertEqual(roleColor(roles("Domatore", "Raccoglitore"), "Raccoglitore"), roleColor(roles("Raccoglitore"), "Raccoglitore"));
      const all = roles("Cuoco", "Cacciatore", "Pescatore", "Sarto", "Raccoglitore", "Artigiano", "Domatore", "Fabbro");
      assertEqual(new Set(all.defs.map((d) => roleColor(all, d.id))).size, 8);
    },
  },
  {
    name: "oggetti di West ed era glaciale: ci sono e riempiono la casella",
    fn() {
      for (const id of [
        "sack",
        "dynamite",
        "cactus",
        "bush",
        "mammoth",
        "loom",
        "water_wheel",
        "hay_bale",
        "piano",
        "counter",
        "safe",
        "cash_register",
        "coal",
        "time_machine",
      ]) {
        assert(OBJECT_TYPES[id]?.icon, id);
        assert(!isObjectTypeOccupiable(id), `${id} non è occupabile`);
      }
    },
  },
];
