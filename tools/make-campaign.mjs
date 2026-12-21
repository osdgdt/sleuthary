// Builds a campaign pack (src/campaign/campaignPack.js) from a spec, to import in the campaign editor:
//   node tools/make-campaign.mjs <spec.mjs> <output.campaign.json> [case keys to search again…]
// The spec, the pack and the seeds file (<output>.seeds.json) stay OUTSIDE this repository: it is public, and a pack holds
// the solutions and the story. See tools/lib/campaign-build.mjs for the spec format and the checks every case passes.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildCampaign } from "./lib/campaign-build.mjs";

const [specFile, output, ...only] = process.argv.slice(2);
if (!specFile || !output)
  throw new Error("uso: node tools/make-campaign.mjs <spec.mjs> <uscita.campaign.json> [chiavi dei casi da rifare…]");
const repository = resolve(fileURLToPath(new URL("..", import.meta.url)));
for (const file of [specFile, output])
  if (resolve(file).startsWith(repository + sep))
    throw new Error(`${file}: va fuori dal repository (è pubblico: soluzioni e storia non ci vanno)`);

const spec = (await import(pathToFileURL(resolve(specFile)).href)).default;
const seedsFile = output.replace(/\.json$/, "") + ".seeds.json";
const { pack, report } = await buildCampaign(spec, {
  only,
  io: {
    readSeeds: () => (existsSync(seedsFile) ? JSON.parse(readFileSync(seedsFile, "utf8")) : {}),
    writeSeeds: (seeds) => writeFileSync(seedsFile, JSON.stringify(seeds, null, 2) + "\n"),
  },
});
writeFileSync(output, JSON.stringify(pack, null, 2) + "\n");
writeFileSync(output.replace(/\.json$/, "") + ".report.json", JSON.stringify(report, null, 2) + "\n");
console.log(`${pack.title}: ${pack.cases.length} casi → ${output}`);
