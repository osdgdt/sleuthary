// Imports campaign packs (src/campaign/campaignPack.js) into Firestore from the command line, with a service-account key,
// doing exactly what "Importa un pacchetto di campagna" does in the campaign editor (the same importPackWith()): every case
// becomes a private case (the same code again when the same pack was imported before, so invitations and progress stay),
// the campaign is written as a private one, and with --email that address is invited to the cases and to the campaign.
//
//   node tools/import-campaign-pack.mjs --key <service-account.json> [--email nome@gmail.com] [--dry-run] <pack.campaign.json>…
//
// The key is the JSON file from Firebase console → Project settings → Service accounts → "Generate new private key". It
// gives full access to the project: keep it OUTSIDE this repository (the tool refuses one inside it), and never commit it.
// The packs stay outside too (they hold solutions and story). Nothing secret is printed.
// Needs firebase-admin, from the functions' dependencies: `npm ci --prefix functions` once.
// With FIRESTORE_EMULATOR_HOST set it writes to the emulator instead and needs no key (the tests do that).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { randomInt } from "node:crypto";
import path from "node:path";

// The messages of the shared modules in Italian, like the rest of this tool (the i18n module reads this before anything else).
globalThis.__SLEUTHARY_LANG__ ??= "it";
const { parsePack, importPackWith, packCampaignId } = await import("../src/campaign/campaignPack.js");
const { generateCode } = await import("../src/community/casePolicy.js");
const { normalizeEmail } = await import("../src/community/privateCasePolicy.js");

const root = path.resolve(import.meta.dirname, "..");
const SITE = "https://osdgdt.github.io/sleuthary";
const USAGE =
  "uso: node tools/import-campaign-pack.mjs --key <chiave-account-di-servizio.json> [--email nome@gmail.com] [--dry-run] <pacchetto.campaign.json>…";

const stop = (text) => {
  console.error(`✗ ${text}`);
  process.exit(1);
};
const inside = (file) => path.resolve(file).startsWith(root + path.sep);

// ---- arguments ------------------------------------------------------------------------------------------------------
const args = process.argv.slice(2);
const options = { key: process.env.GOOGLE_APPLICATION_CREDENTIALS || "", email: "", dryRun: false, project: "" };
const packFiles = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--key" || a === "--email" || a === "--project") {
    if (args[i + 1] === undefined) stop(`${a} vuole un valore.\n${USAGE}`);
    options[a.slice(2)] = args[++i];
  } else if (a === "--dry-run") options.dryRun = true;
  else if (a === "--help" || a === "-h") {
    console.log(USAGE);
    process.exit(0);
  } else if (a.startsWith("--")) stop(`opzione sconosciuta: ${a}\n${USAGE}`);
  else packFiles.push(a);
}
if (packFiles.length === 0) stop(USAGE);
if (options.email.trim() && !normalizeEmail(options.email)) stop(`email non valida: ${options.email}`);

// The project the site talks to: read from src/firebaseConfig.js, so the two cannot drift apart.
const siteProject = /projectId:\s*"([^"]+)"/.exec(readFileSync(path.join(root, "src/firebaseConfig.js"), "utf8"))?.[1];
const emulator = process.env.FIRESTORE_EMULATOR_HOST || "";

// ---- the packs, all read and checked before anything is written -----------------------------------------------------
const packs = packFiles.map((file) => {
  if (inside(file)) stop(`${file}: i pacchetti stanno fuori dal repository (è pubblico: soluzioni e storia non ci vanno).`);
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    stop(`${file}: non riesco a leggerlo.`);
  }
  const { pack, errors } = parsePack(text);
  if (!pack) stop(`${file}: pacchetto rifiutato.\n  ${errors.join("\n  ")}`);
  console.log(`✓ ${path.basename(file)}: «${pack.title}», ${pack.cases.length} casi → campagna ${packCampaignId(pack.key)}`);
  return pack;
});
if (options.dryRun) {
  console.log("Prova a secco: nessuna scrittura.");
  process.exit(0);
}

// ---- Firestore (firebase-admin) -------------------------------------------------------------------------------------
let admin;
try {
  const requireFromFunctions = createRequire(path.join(root, "functions", "package.json"));
  admin = { app: requireFromFunctions("firebase-admin/app"), firestore: requireFromFunctions("firebase-admin/firestore") };
} catch {
  stop("manca firebase-admin: lancia una volta `npm ci --prefix functions` dalla cartella del repository.");
}

let projectId = options.project || siteProject;
let credential;
if (!emulator) {
  if (!options.key) stop(`manca la chiave dell'account di servizio (--key).\n${USAGE}`);
  if (inside(options.key)) stop("la chiave sta dentro il repository: spostala fuori (dà accesso completo al progetto).");
  let key;
  try {
    key = JSON.parse(readFileSync(options.key, "utf8"));
  } catch {
    stop(`${options.key}: non è il file JSON di una chiave.`);
  }
  if (key.type !== "service_account" || !key.private_key || !key.client_email)
    stop(`${options.key}: non è la chiave di un account di servizio (Impostazioni progetto → Account di servizio).`);
  if (key.project_id !== projectId) stop(`la chiave è del progetto «${key.project_id}», il sito usa «${projectId}».`);
  credential = admin.app.cert(key);
  console.log(`Progetto ${projectId}, account ${key.client_email}.`);
} else console.log(`Emulatore Firestore su ${emulator}, progetto ${projectId}.`);

const app = admin.app.initializeApp(credential ? { credential, projectId } : { projectId });
const db = admin.firestore.getFirestore(app);
const { FieldValue } = admin.firestore;

// The same documents campaignStore.js and privateCases.js write from the page.
const store = {
  async getCampaign(id) {
    const snap = await db.doc(`campaigns/${id}`).get();
    return snap.exists ? snap.data() : null;
  },
  async savePrivateCase(puzzle, existing = null) {
    let code = existing;
    // a new code that is not taken yet (the page relies on 23^8 being large; here a read costs nothing)
    while (!code) {
      const candidate = generateCode(randomInt);
      if (!(await db.doc(`privateCases/${candidate}`).get()).exists) code = candidate;
    }
    const ref = db.doc(`privateCases/${code}`);
    const before = existing ? await ref.get() : null;
    await ref.set({
      title: String(puzzle.title ?? "").slice(0, 200),
      json: JSON.stringify(puzzle),
      createdAt: before?.data()?.createdAt ?? FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return code;
  },
  grantAccess: (code, email) => db.doc(`privateCases/${code}/access/${email}`).set({ addedAt: FieldValue.serverTimestamp() }),
  saveCampaign: (campaign) => db.doc(`campaigns/${campaign.id}`).set(campaign),
  inviteToCampaign: (id, email) => db.doc(`campaigns/${id}/access/${email}`).set({ addedAt: FieldValue.serverTimestamp() }),
};

for (const pack of packs) {
  const { campaign, invited } = await importPackWith(store, pack, options.email, { onStep: (text) => console.log(`  ${text}`) });
  console.log(`✓ «${campaign.title}»: ${campaign.cases.length} casi${invited ? `, invitato ${invited}` : ", nessun invito"}`);
  console.log(`  ${SITE}/campaign.html?campaign=${encodeURIComponent(campaign.id)}`);
}
await admin.app.deleteApp(app);
