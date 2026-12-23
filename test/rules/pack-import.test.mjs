// tools/import-campaign-pack.mjs against the Firestore emulator (`npm run test:rules`): the command-line import writes what
// the campaign editor writes (the same importPackWith()), and firestore.rules then let exactly the invited address read the
// private campaign and its cases. Reimporting the same pack keeps the codes and the case ids (so progress stays).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, collection } from "firebase/firestore";

const PROJECT = "demo-murdoku";
const root = path.resolve(import.meta.dirname, "../..");
const tool = path.join(root, "tools", "import-campaign-pack.mjs");
const FRIEND = "amico@example.com";
let env;
let dir;

const tutorial = JSON.parse(readFileSync(path.join(root, "test/fixtures/tutorial.it.murdoku.json"), "utf8"));
const pack = {
  format: "sleuthary-campaign-pack",
  version: 1,
  key: "prova-cli",
  title: "Campagna da riga di comando",
  description: "Due casi privati",
  finale: {
    prompt: "E ora?",
    endings: [
      { label: "A", text: "Finale A" },
      { label: "B", text: "Finale B" },
    ],
  },
  cases: [
    { key: "uno", label: "Primo caso", intro: "Si comincia.", outro: "Fatto.", puzzle: { ...structuredClone(tutorial), id: "cli_uno" } },
    {
      key: "due",
      label: "Secondo caso",
      puzzle: { ...structuredClone(tutorial), id: "cli_due" },
      unlocks: { [tutorial.clues[0].id]: "uno" },
    },
  ],
};

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync(path.join(root, "firestore.rules"), "utf8"), host: "127.0.0.1", port: 8089 },
  });
  dir = mkdtempSync(path.join(tmpdir(), "pack-import-")); // outside the repository, as the tool wants
  writeFileSync(path.join(dir, "prova.campaign.json"), JSON.stringify(pack));
});
after(async () => {
  await env?.cleanup();
  if (dir) rmSync(dir, { recursive: true, force: true });
});
beforeEach(async () => env.clearFirestore());

const run = (...args) =>
  spawnSync(process.execPath, [tool, "--project", PROJECT, ...args], {
    encoding: "utf8",
    env: { ...process.env, FIRESTORE_EMULATOR_HOST: "127.0.0.1:8089" },
  });
// withSecurityRulesDisabled() resolves to nothing: the value is kept from inside
const read = async (fn) => {
  let value;
  await env.withSecurityRulesDisabled(async (ctx) => {
    value = await fn(ctx.firestore());
  });
  return value;
};
const friend = () => env.authenticatedContext("friend", { email: FRIEND, email_verified: true }).firestore();
const stranger = () => env.authenticatedContext("other", { email: "altro@example.com", email_verified: true }).firestore();
const codeOf = (url) => url.replace(/^private:/, "");

test("import da riga di comando: campagna privata, casi privati, storia, finale e indizi nascosti", async () => {
  const out = run(path.join(dir, "prova.campaign.json"));
  assert.equal(out.status, 0, out.stderr + out.stdout);
  assert.match(out.stdout, /campaign\.html\?campaign=pack_prova-cli/);

  const campaign = await read(async (db) => (await getDoc(doc(db, "campaigns", "pack_prova-cli"))).data());
  assert.equal(campaign.private, true);
  assert.equal(campaign.title, pack.title);
  assert.deepEqual(campaign.finale, pack.finale);
  assert.deepEqual(
    campaign.cases.map((c) => [c.id, c.packKey, c.label]),
    [
      ["case_uno", "uno", "Primo caso"],
      ["case_due", "due", "Secondo caso"],
    ]
  );
  assert.equal(campaign.cases[0].intro, "Si comincia.");
  assert.deepEqual(campaign.cases[1].clueUnlocks, { [tutorial.clues[0].id]: "case_uno" });
  for (const c of campaign.cases) {
    assert.match(c.puzzleUrl, /^private:[A-Z0-9]{8}$/);
    assert.equal(c.puzzleId, `private_${codeOf(c.puzzleUrl)}`);
    const stored = await read(async (db) => (await getDoc(doc(db, "privateCases", codeOf(c.puzzleUrl)))).data());
    assert.equal(JSON.parse(stored.json).title, tutorial.title);
    assert.ok(stored.createdAt && stored.updatedAt);
  }
  // no email: nobody is invited, so a signed-in friend cannot read it yet
  await assertFails(getDoc(doc(friend(), "campaigns", "pack_prova-cli")));
  await assertFails(getDoc(doc(friend(), "privateCases", codeOf(campaign.cases[0].puzzleUrl))));
});

test("import da riga di comando: reimportare con --email tiene codici e id e invita solo quell'indirizzo", async () => {
  assert.equal(run(path.join(dir, "prova.campaign.json")).status, 0);
  const first = await read(async (db) => (await getDoc(doc(db, "campaigns", "pack_prova-cli"))).data());
  const out = run("--email", " Amico@Example.com ", path.join(dir, "prova.campaign.json"));
  assert.equal(out.status, 0, out.stderr + out.stdout);
  assert.match(out.stdout, /invitato amico@example\.com/);

  const second = await read(async (db) => (await getDoc(doc(db, "campaigns", "pack_prova-cli"))).data());
  assert.deepEqual(
    second.cases.map((c) => [c.id, c.puzzleUrl]),
    first.cases.map((c) => [c.id, c.puzzleUrl])
  );
  assert.equal(second.createdAt, first.createdAt);
  const cases = await read(async (db) => (await getDocs(collection(db, "privateCases"))).size);
  assert.equal(cases, 2, "no new private case on a reimport");

  await assertSucceeds(getDoc(doc(friend(), "campaigns", "pack_prova-cli")));
  for (const c of second.cases) await assertSucceeds(getDoc(doc(friend(), "privateCases", codeOf(c.puzzleUrl))));
  await assertFails(getDoc(doc(stranger(), "campaigns", "pack_prova-cli")));
  await assertFails(getDoc(doc(stranger(), "privateCases", codeOf(second.cases[0].puzzleUrl))));
});

test("import da riga di comando: rifiuta pacchetti e chiavi dentro il repository, email sbagliate e pacchetti non validi", () => {
  const inRepo = run(path.join(root, "test/fixtures/tutorial.it.murdoku.json"));
  assert.notEqual(inRepo.status, 0);
  assert.match(inRepo.stderr, /fuori dal repository/);

  writeFileSync(path.join(dir, "rotto.campaign.json"), JSON.stringify({ ...pack, cases: [] }));
  const broken = run(path.join(dir, "rotto.campaign.json"));
  assert.notEqual(broken.status, 0);
  assert.match(broken.stderr, /pacchetto rifiutato/);

  const badEmail = run("--email", "non-una-email", path.join(dir, "prova.campaign.json"));
  assert.notEqual(badEmail.status, 0);

  const dry = run("--dry-run", path.join(dir, "prova.campaign.json"));
  assert.equal(dry.status, 0);
  assert.match(dry.stdout, /nessuna scrittura/);

  // without the emulator a key is needed, and one inside the repository is refused
  const keyInRepo = spawnSync(process.execPath, [tool, "--key", path.join(root, "package.json"), path.join(dir, "prova.campaign.json")], {
    encoding: "utf8",
    env: { ...process.env, FIRESTORE_EMULATOR_HOST: "" },
  });
  assert.notEqual(keyInRepo.status, 0);
  assert.match(keyInRepo.stderr, /dentro il repository/);
});
