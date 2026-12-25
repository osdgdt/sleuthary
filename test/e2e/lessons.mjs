// `npm run e2e:lessons`: the window that teaches a special rule (player/lessonView.js). In a campaign it comes up by itself the
// first time a case is opened, once, after the story; it can be skipped, turned with the arrows, opened again from its button,
// and the game under it works afterwards. The prologue opens its guide the same way, is numbered 0 and closes nothing.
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
const copy = (id, change = () => {}) => {
  const puzzle = { ...structuredClone(tutorial), id };
  change(puzzle);
  return puzzle;
};
const [first, ...others] = tutorial.solution.placements;
const pack = {
  format: "sleuthary-campaign-pack",
  version: 1,
  key: "lezioni-e2e",
  title: "Campagna con lezioni",
  cases: [
    {
      key: "prologo",
      label: "0. Prologo",
      prologue: true,
      intro: "Si impara.",
      puzzle: copy("e2e_zero", (p) => {
        p.walkthrough = {
          title: "Passo per passo",
          guide: true,
          steps: [
            { text: "Il primo passo.", place: [first.characterId], clues: [p.clues[0].id] },
            { text: "Tutti gli altri.", place: others.map((o) => o.characterId), clues: [] },
          ],
        };
      }),
    },
    { key: "uno", label: "1. A strati", intro: "Si comincia.", puzzle: copy("e2e_uno", (p) => (p.grid.rings = true)) },
    { key: "due", label: "2. Normale", puzzle: copy("e2e_due") },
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

const LESSON = "dialog.lesson[open]";
const open = async (page, id) => {
  await page.goto(`${base}/campaign.html?campaign=pack_lezioni-e2e&case=${id}`);
  await signIn(page);
};
const throughStory = async (page) => {
  await page.waitForSelector("#story-host button", { timeout: 20000 });
  await page.click("#story-host button");
};
// a tap on a free cell with somebody picked: does the game answer?
const canPlay = async (page) => {
  await page.waitForSelector("#board [role=gridcell]", { timeout: 20000 });
  await page.keyboard.press("1");
  const cell = page.locator('#board .board-cell[data-row="0"][data-col="0"]');
  const before = await cell.innerHTML();
  await cell.click();
  await page.waitForTimeout(150);
  return (await cell.innerHTML()) !== before;
};

try {
  const admin = await newPerson(ADMIN);
  await admin.page.goto(`${base}/campaign-editor.html`);
  await signIn(admin.page);
  await admin.page.waitForSelector("#pack-import-btn", { state: "visible" });
  await admin.page.setInputFiles("#pack-file", {
    name: "lezioni.campaign.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(pack)),
  });
  await admin.page.fill("#pack-email", "friend@example.com");
  await admin.page.click("#pack-import-btn");
  await admin.page.waitForSelector("#pack-status.ok-message, #pack-status.violation", { timeout: 30000 });
  const db = await admin.page.evaluate(() => localStorage.getItem("__fake_db"));
  await admin.context.close();

  const { context, page } = await newPerson("uid-friend", db);
  await page.goto(`${base}/campaign.html?campaign=pack_lezioni-e2e`);
  await signIn(page);
  await page.waitForSelector("#case-list .saved-row", { timeout: 20000 });
  const rows = await page
    .locator("#case-list .saved-row")
    .evaluateAll((list) => list.map((r) => [r.querySelector(".title").textContent.trim(), !!r.querySelector("a.play")]));
  check(
    "the prologue is number 0, and the first case is open without it",
    JSON.stringify(rows.map(([title, playable]) => [title.replace(/^🔒\s*/, ""), playable])) ===
      '[["0. Prologo",true],["1. A strati",true],["2. Normale",false]]',
    JSON.stringify(rows)
  );

  // ===== a case with a special rule, for the first time =====
  await open(page, "case_uno");
  await throughStory(page);
  await page.waitForSelector(LESSON, { timeout: 20000 });
  check("the lesson comes up by itself after the story", (await page.textContent(LESSON)).includes("La mappa è fatta di strati"));
  check("the case has not started under it", (await page.locator("#board [role=gridcell]").count()) === 0);
  const pages = await page.locator(".lesson-index option").count();
  await page.keyboard.press("ArrowRight");
  const second = await page.textContent(`${LESSON} h2`);
  await page.keyboard.press("ArrowLeft");
  check(
    "the arrows turn the pages",
    second === "Gli strati non sono le stanze" && (await page.inputValue(".lesson-index")) === "0",
    second
  );
  await page.selectOption(".lesson-index", "2");
  check(
    "a page about a clue marks right and wrong cells",
    (await page.locator(".lesson .lesson-ok").count()) === 8,
    "8 cells of the 2nd ring"
  );
  await page.selectOption(".lesson-index", String(pages - 1));
  check(
    "the little case ends with everybody in place",
    (await page.locator(".lesson .board-cell .char-token").count()) === 5,
    String(await page.locator(".lesson .board-cell .char-token").count())
  );
  await page.click(".lesson-foot .primary");
  await page.waitForSelector("dialog.lesson", { state: "detached" });
  check("the game works once the lesson is closed", await canPlay(page));

  await page.waitForSelector(".lesson-button");
  check("the button names the rule", (await page.textContent(".lesson-button")).includes("A strati, come una cipolla"));
  await page.click(".lesson-button");
  await page.waitForSelector(LESSON);
  await page.click(".lesson-skip");
  await page.waitForSelector("dialog.lesson", { state: "detached" });
  check("opened again from its button, and skipped, it leaves the game working", await canPlay(page));

  await page.waitForTimeout(700); // the debounced save
  await open(page, "case_uno");
  await page.waitForSelector("#board [role=gridcell]", { timeout: 20000 });
  await page.waitForTimeout(500);
  check("the second time the case opens at once", (await page.locator("dialog.lesson").count()) === 0);

  // ===== the solution, a step at a time =====
  const mine = await page.locator("#board .char-token").count();
  await page.click(".solution-button");
  await page.waitForSelector(LESSON, { timeout: 30000 });
  check("the solution opens on an empty map, with a word of warning", (await page.textContent(".lesson-words")).includes("suggerimento"));
  check("nothing is given away before the first step", (await page.locator(".lesson-board .char-token").count()) === 0);
  const filled = [];
  const pagesOfIt = await page.locator(".lesson-index option").count();
  for (let i = 1; i < pagesOfIt; i++) {
    await page.click(".lesson-foot .primary");
    filled.push(await page.locator(".lesson-board .board-cell .char-token").count());
  }
  const everybody = tutorial.characters.length;
  check(
    "the map fills up one person at a time, and the last page names the culprit",
    filled.join() === [...Array(everybody).keys()].map((n) => n + 1).join() + `,${everybody}` &&
      (await page.textContent(".lesson-words")).includes("L'assassino è"),
    filled.join()
  );
  await page.click(".lesson-foot .primary");
  await page.waitForSelector("dialog.lesson", { state: "detached" });
  check("the player's own map has not changed", (await page.locator("#board .char-token").count()) === mine);

  // ===== the prologue =====
  await open(page, "case_prologo");
  await throughStory(page);
  await page.waitForSelector(LESSON, { timeout: 20000 });
  check("the prologue starts from the rules of the game", (await page.textContent(".lesson-chapter")).includes("Le regole di Murdoku"));
  await page.selectOption(".lesson-index", String((await page.locator(".lesson-index option").count()) - 2));
  check(
    "the guide solves this very case, with the clue it uses",
    (await page.textContent(".lesson-words")).includes("Il primo passo.") && (await page.locator(".lesson-side .used").count()) === 1
  );
  await page.keyboard.press("ArrowRight");
  check("the last page hands the board over", (await page.textContent(".lesson-foot .primary")) === "Ora prova tu");
  await page.click(".lesson-foot .primary");
  await page.waitForSelector("#board [role=gridcell]", { timeout: 20000 });
  check("the board of the prologue is empty", (await page.locator("#board .board-cell .char-token").count()) === 0);
  await page.click(".walkthrough-button");
  await page.waitForSelector(LESSON);
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog.lesson", { state: "detached" });
  check("the guide opens again from its button, and Esc closes it", await canPlay(page));
  await context.close();

  // ===== on a phone, every page of every lesson fits =====
  const phone = await browser.newContext({
    locale: "it-IT",
    viewport: { width: 360, height: 640 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  const small = await phone.newPage();
  small.on("pageerror", (e) => errors.push(String(e)));
  await small.goto(`${base}/player.html`);
  const wide = await small.evaluate(async () => {
    const { LESSON_IDS } = await import("./src/lessons/index.js");
    const { openLessons } = await import("./src/player/lessonView.js");
    const out = [];
    for (const id of LESSON_IDS) {
      openLessons([{ id }]);
      while (!document.querySelector("dialog.lesson[open] h2")?.textContent) await new Promise((r) => setTimeout(r, 20));
      if (!out.ready) await new Promise((r) => setTimeout(r, 400)); // the stylesheets
      out.ready = true;
      const index = document.querySelector(".lesson-index");
      for (const option of index.options) {
        index.value = option.value;
        index.dispatchEvent(new Event("change"));
        const body = document.querySelector(".lesson-body");
        const board = document.querySelector(".lesson-board").firstElementChild.getBoundingClientRect();
        if (body.scrollWidth > body.clientWidth + 1 || board.right > innerWidth || board.left < 0) out.push(`${id} ${option.textContent}`);
      }
      document.querySelector("dialog.lesson").close();
      await new Promise((r) => setTimeout(r, 0));
    }
    return [...out];
  });
  check("on a phone no page is wider than the screen", wide.length === 0, wide.join(" | "));
  await phone.close();

  check("no uncaught errors", errors.length === 0, errors.join(" | "));
} catch (err) {
  failures++;
  console.log("✗ " + err.stack);
} finally {
  await browser.close();
  server.close();
}
process.exit(failures ? 1 : 0);
