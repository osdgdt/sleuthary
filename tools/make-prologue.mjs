// Puts a prologue («caso 0») in front of the cases of a campaign pack, and touches nothing else in it.
//   node tools/make-prologue.mjs <prologues.mjs> <pack.campaign.json>…
// The module exports, by the `key` of each pack, a function `(seed) => CaseSpec` (tools/lib/prologue.mjs). Running it again
// replaces the prologue; after a rebuild of the pack (tools/make-campaign.mjs) it has to be run again.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
globalThis.__SLEUTHARY_LANG__ = "it";
const { buildPrologue } = await import("./lib/prologue.mjs");
const { parsePack } = await import("../src/campaign/campaignPack.js");

const [source, ...packs] = process.argv.slice(2);
if (!source || packs.length === 0) {
  console.error("Uso: node tools/make-prologue.mjs <prologhi.mjs> <pacchetto.campaign.json>…");
  process.exit(1);
}
const prologues = (await import(pathToFileURL(path.resolve(source)).href)).default;
let failed = false;
for (const file of packs) {
  const text = readFileSync(file, "utf8");
  const pack = JSON.parse(text);
  const make = prologues[pack.key];
  if (!make) {
    console.error(`${pack.key}: nessun prologo in ${source}`);
    failed = true;
    continue;
  }
  const cases = pack.cases.filter((c) => !c.prologue);
  const { entry, seed, murderer } = buildPrologue(make, { key: pack.key, author: cases[0]?.puzzle.author });
  const next = { ...pack, cases: [entry, ...cases] };
  const { errors } = parsePack(structuredClone(next));
  if (errors.length > 0) throw new Error(`${pack.key}: ${errors.join(" ")}`);
  // (written the way the pack was: one line or indented)
  const indent = /^\{\n( +)/.exec(text)?.[1].length ?? 0;
  writeFileSync(file, `${JSON.stringify(next, null, indent)}${text.endsWith("\n") ? "\n" : ""}`);
  console.log(`${pack.key}: «${entry.label}» (mappa ${seed}), ${entry.puzzle.walkthrough.steps.length} passi, colpevole ${murderer}`);
}
process.exit(failed ? 1 : 0);
