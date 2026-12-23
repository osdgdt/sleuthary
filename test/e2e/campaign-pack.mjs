// `npm run e2e:campaign-pack`: a private campaign from a pack (src/campaign/campaignPack.js), from both sides, with the
// fake Firebase (test/e2e/lib/fakeFirebase.mjs). The administrator imports a pack in the campaign editor with a friend's
// address: the cases become private cases with an invitation, the campaign is private and invited too. Then the friend
// opens the link, sees the cases and plays the first one (it is read as a private case). The players' list does not show
// it. The RULES (who may read what) are in test/rules, not here.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { installFakeFirebase } from "./lib/fakeFirebase.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
const server = createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = path.join(root, pathname === "/" ? "index.html" : pathname);
  if (!file.startsWith(root)) return res.writeHead(403).end();
  try {
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const base = `http://localhost:${server.address().port}`;

let failures = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` — ${detail}`}`);
};

const ADMIN = "say3jOf6WkaXDmjyn3kmAKNYbCh1"; // the bootstrap owner of firestore.rules and campaignStore.js
const tutorial = JSON.parse(await readFile(path.join(root, "test/fixtures/tutorial.it.murdoku.json"), "utf8"));
const pack = {
  format: "sleuthary-campaign-pack",
  version: 1,
  key: "prova-e2e",
  title: "Campagna di prova",
  description: "Due casi privati",
  cases: [
    { key: "uno", label: "Primo caso", intro: "Si comincia.", puzzle: { ...structuredClone(tutorial), id: "e2e_uno" } },
    {
      key: "due",
      label: "Secondo caso",
      puzzle: { ...structuredClone(tutorial), id: "e2e_due" },
      unlocks: { [tutorial.clues[0].id]: "uno" },
    },
  ],
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const errors = [];
async function newPerson(uid, db = null) {
  const context = await browser.newContext({ locale: "it-IT", viewport: { width: 1100, height: 900 }, serviceWorkers: "block" });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("dialog", (d) => d.accept());
  await installFakeFirebase(page);
  await context.addInitScript((id) => localStorage.setItem("__fake_uid", id), uid);
  if (db) await context.addInitScript((value) => !localStorage.getItem("__fake_db") && localStorage.setItem("__fake_db", value), db);
  return { context, page };
}
const signIn = async (page) => {
  const button = page.locator("#gate button.primary");
  if (await button.isVisible().catch(() => false)) await button.click();
};

try {
  // ===== the administrator imports the pack =====
  const admin = await newPerson(ADMIN);
  await admin.page.goto(`${base}/campaign-editor.html`);
  await signIn(admin.page);
  await admin.page.waitForSelector("#pack-import-btn", { state: "visible" });
  await admin.page.setInputFiles("#pack-file", {
    name: "prova.campaign.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(pack)),
  });
  await admin.page.fill("#pack-email", "Friend@Example.com");
  await admin.page.click("#pack-import-btn");
  await admin.page.waitForSelector("#pack-status.ok-message, #pack-status.violation", { timeout: 30000 });
  const status = await admin.page.textContent("#pack-status");
  check("the pack is imported and the link to send is shown", /campaign\.html\?campaign=pack_prova-e2e/.test(status), status);
  const db = JSON.parse(await admin.page.evaluate(() => localStorage.getItem("__fake_db")));
  const campaign = db["campaigns/pack_prova-e2e"];
  check(
    "the campaign is private, with two cases that point at private cases",
    campaign?.private === true && campaign.cases.every((c) => /^private:/.test(c.puzzleUrl)),
    JSON.stringify(campaign)
  );
  const codes = campaign.cases.map((c) => c.puzzleUrl.slice("private:".length));
  check(
    "every case is a private case",
    codes.every((code) => db[`privateCases/${code}`]?.json)
  );
  check(
    "the friend (lower case) is invited to the cases and to the campaign",
    codes.every((code) => db[`privateCases/${code}/access/friend@example.com`]) && db["campaigns/pack_prova-e2e/access/friend@example.com"]
  );
  check(
    "the story and the hidden clue came along",
    campaign.cases[0].intro === "Si comincia." && Object.values(campaign.cases[1].clueUnlocks ?? {})[0] === campaign.cases[0].id
  );
  await admin.page.waitForSelector("#campaign-list .saved-row");
  check("the editor lists it as private", (await admin.page.textContent("#campaign-list")).includes("🔒 Campagna di prova"));

  // importing again updates the same campaign and the same private cases
  await admin.page.setInputFiles("#pack-file", {
    name: "prova.campaign.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...pack, title: "Campagna rinominata" })),
  });
  await admin.page.fill("#pack-email", "");
  await admin.page.click("#pack-import-btn");
  await admin.page.waitForFunction(() => /rinominata/.test(document.querySelector("#pack-status").textContent), null, { timeout: 30000 });
  const db2 = JSON.parse(await admin.page.evaluate(() => localStorage.getItem("__fake_db")));
  const again = db2["campaigns/pack_prova-e2e"];
  check(
    "a second import keeps the codes and the case ids",
    JSON.stringify(again.cases.map((c) => [c.id, c.puzzleUrl])) === JSON.stringify(campaign.cases.map((c) => [c.id, c.puzzleUrl]))
  );
  check("…and makes no new private case", Object.keys(db2).filter((k) => /^privateCases\/[^/]+$/.test(k)).length === 2);
  const shared = await admin.page.evaluate(() => localStorage.getItem("__fake_db"));
  await admin.context.close();

  // ===== the friend opens the link =====
  const friend = await newPerson("uid-friend", shared);
  await friend.page.goto(`${base}/campaign.html?campaign=pack_prova-e2e`);
  await signIn(friend.page);
  await friend.page.waitForSelector("#case-list .saved-row", { timeout: 20000 });
  const list = await friend.page.textContent("#case-list");
  check(
    "the friend sees the campaign and its cases",
    (await friend.page.textContent("#case-list-title")).includes("rinominata") && list.includes("Primo caso"),
    list
  );
  await friend.page.click("#case-list .saved-row a, #case-list .saved-row button");
  await friend.page.waitForSelector("#story-host button, #board [role=gridcell]", { timeout: 20000 });
  if (
    await friend.page
      .locator("#story-host button")
      .isVisible()
      .catch(() => false)
  )
    await friend.page.click("#story-host button");
  await friend.page.waitForSelector("#board [role=gridcell]", { timeout: 20000 });
  check("the first case (a private case) opens on the board", (await friend.page.locator("#board [role=gridcell]").count()) > 0);
  check("no case error", (await friend.page.textContent("#case-error-panel")).trim() === "");

  // the players' list (a query for public campaigns) does not show it
  await friend.page.goto(`${base}/campaign.html`);
  await friend.page.waitForSelector("#campaign-list p, #campaign-list .saved-row", { timeout: 20000 });
  check("the players' list does not show the private campaign", !(await friend.page.textContent("#campaign-list")).includes("rinominata"));
  await friend.context.close();

  // the administrator sees it in the players' list too, marked as private, and can open it to play
  const adminPlayer = await newPerson(ADMIN, shared);
  await adminPlayer.page.goto(`${base}/campaign.html`);
  await signIn(adminPlayer.page);
  await adminPlayer.page.waitForSelector("#campaign-list .saved-row", { timeout: 20000 });
  check(
    "an administrator's players' list shows the private campaign",
    (await adminPlayer.page.textContent("#campaign-list")).includes("Campagna rinominata · privata")
  );
  await adminPlayer.context.close();

  check("no uncaught errors", errors.length === 0, errors.join(" | "));
} catch (err) {
  failures++;
  console.log("✗ " + err.stack);
} finally {
  await browser.close();
  server.close();
}
process.exit(failures ? 1 : 0);
