// `npm run e2e:help`: the «?» of every page: it opens (by its button and by its key), the guided tour goes through the page being
// played without touching the game, the notes of a case are found again, the remarks about the site are shared.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { installFakeFirebase } from "./lib/fakeFirebase.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" }; // prettier-ignore
const server = createServer(async (req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(root)) return void res.writeHead(403).end();
  try {
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const axeSource = await readFile(path.join(root, "node_modules/axe-core/axe.min.js"), "utf8");

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${ok || !detail ? "" : ` — ${detail}`}`);
  if (!ok) failures++;
};

const GAME = "player.html?import=test/fixtures/tutorial.en.murdoku.json";
const PAGES = ["index", "player", "campaign", "daily", "community", "editor", "steps", "glossary", "achievements", "tutorial", "privacy", "moderation", "campaign-editor"]; // prettier-ignore
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const errors = [];

async function device(viewport, lang) {
  const context = await browser.newContext({
    viewport,
    isMobile: viewport.width < 900,
    hasTouch: viewport.width < 900,
    serviceWorkers: "block",
  });
  await installFakeFirebase(context);
  await context.addInitScript((value) => {
    localStorage.setItem("murdoku:lang", value);
    navigator.share = async ({ text }) => void (globalThis.__shared = text);
  }, lang);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  return page;
}
const violations = async (page) => {
  await page.evaluate(axeSource);
  const found = await page.evaluate(() => globalThis.axe.run(document.querySelector("dialog[open]"), { resultTypes: ["violations"] }));
  return found.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target).join(", ")}`).join("; ");
};
const saved = (page) =>
  page.evaluate(() =>
    JSON.stringify(
      Object.entries(localStorage)
        .filter(([k]) => /progress/.test(k))
        .map(([k, v]) => [k, v.replace(/"activeSeconds":\d+/, "")])
    )
  );

try {
  for (const [name, viewport, lang] of [
    ["phone", { width: 360, height: 740 }, "en"],
    ["computer", { width: 1366, height: 768 }, "it"],
  ]) {
    const page = await device(viewport, lang);

    // ---- the page one plays on
    await page.goto(`${base}/${GAME}`);
    await page.waitForSelector(".board-cell");
    await page.locator("#player-toolbar .char-chip").first().click();
    await page.locator('.board-cell[data-row="0"][data-col="0"]').click();
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(`${name}: the header holds all its buttons`, wide <= 0, String(wide));
    const before = await saved(page);
    await page.click("[data-help-open]");
    await page.waitForSelector("dialog.help[open]");
    check(`${name}: everything about the game is told`, (await page.locator(".help-topic").count()) >= 38);
    await page.click(".help-tour");
    let stops = 0;
    const outside = [];
    while (await page.locator("dialog.tour").count()) {
      stops++;
      await page.waitForTimeout(250);
      const [box, title] = await page.evaluate(() => {
        const { x, y, right, bottom } = document.querySelector(".tour-bubble").getBoundingClientRect();
        return [[x, y, innerWidth - right, innerHeight - bottom], document.querySelector(".tour h2").textContent];
      });
      if (box.some((edge) => edge < 0)) outside.push(title);
      if (stops === 5) check(`${name}: the tour has no axe violations`, !(await violations(page)), await violations(page));
      await page.click(".tour-moves .primary");
      await page.waitForTimeout(60);
      if (stops > 40) break;
    }
    check(`${name}: the tour goes through the page`, stops >= 15 && stops <= 40, `${stops} stops`);
    check(`${name}: its words are always inside the screen`, outside.length === 0, outside.join(", "));
    check(`${name}: the game has not changed`, (await saved(page)) === before);

    // ---- the notes of the case
    await page.click(".notes-button");
    await page.waitForSelector("dialog.help textarea");
    await page.fill("dialog.help textarea", "Anna: R1?");
    await page.click(".help-head button"); // (at once: what was just typed is not lost)
    await page.waitForSelector("dialog.help", { state: "detached" });
    await page.reload();
    await page.waitForSelector(".notes-button");
    check(`${name}: the button tells there are notes`, /✓/.test(await page.locator(".notes-button").innerText()));
    await page.keyboard.press("?");
    await page.waitForSelector("dialog.help[open]");
    await page.click("[data-tab=notes]");
    check(`${name}: the notes are found again`, (await page.inputValue("dialog.help textarea")) === "Anna: R1?");

    // ---- the remarks
    await page.click("[data-tab=remarks]");
    await page.waitForFunction(() => /player \/ game/.test(document.querySelector(".help-where-line")?.textContent));
    await page.locator(".remark-kinds button").nth(1).click();
    await page.locator(".help-body textarea").first().fill("What is this?");
    await page.locator(".help-body > .btn").first().click();
    await page.locator(".remarks > .btn.primary").click();
    await page.waitForSelector(".remark.sent");
    const shared = await page.evaluate(() => globalThis.__shared);
    check(`${name}: the remark is shared with where it was`, /What is this\?\n\(player \/ game · «/.test(shared), shared);
    check(`${name}: and nothing is left to send`, await page.locator(".remarks > .btn.primary").isDisabled());

    // ---- search, and one piece shown
    await page.click("[data-tab=how]");
    await page.fill(".help-body input[type=search]", lang === "it" ? "gomma" : "eraser");
    await page.locator(".help-where:visible").first().click();
    await page.waitForSelector("dialog.tour");
    await page.click(".tour-end");
    await page.waitForSelector("dialog.help[open]");
    await page.keyboard.press("Escape");
    await page.waitForSelector("dialog.help", { state: "detached" });
    check(`${name}: the focus goes back to «?»`, await page.evaluate(() => document.activeElement?.hasAttribute("data-help-open")));

    // ---- in the three looks
    for (const theme of ["light", "dark", "contrast"]) {
      await page.evaluate((value) => localStorage.setItem("murdoku:theme", value), theme);
      await page.reload();
      await page.waitForSelector(".notes-button");
      await page.click("[data-help-open]");
      await page.waitForSelector("dialog.help[open]");
      for (const tab of ["how", "notes", "remarks"]) {
        await page.click(`[data-tab=${tab}]`);
        await page.waitForTimeout(100);
        const found = await violations(page);
        check(`${name}: no axe violations [${theme}, ${tab}]`, !found, found);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${theme}-${tab}.png` });
      }
    }

    // ---- every other page
    for (const file of PAGES) {
      await page.goto(`${base}/${file}.html`);
      await page.waitForSelector("[data-help-open]", { timeout: 8000 }).catch(() => console.log(`  (${file}: no «?»)`));
      await page.keyboard.press("?");
      const opened = await page.waitForSelector("dialog.help[open]", { timeout: 5000 }).catch(() => null);
      const pieces = opened ? await page.locator(".help-where").count() : 0;
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll(".topbar :is(button, a)")]
          .filter((node) => node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 0.5)
          .map((node) => node.textContent.trim())
      );
      check(`${name}: ${file}: nothing of the header is out of the screen`, cut.length === 0, cut.join(", "));
      check(`${name}: ${file} explains itself`, pieces >= 4 && over <= 0, `${pieces} pieces, ${over}px over`);
    }
    await page.context().close();
  }
  check("no error on the pages", errors.length === 0, errors.join(" | "));
} finally {
  await browser.close();
  server.close();
}
console.log(failures ? `\n${failures} checks failed` : "\nAll good");
process.exit(failures ? 1 : 0);
