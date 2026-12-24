// `npm run e2e:popover`: the explanation of a clue (player/cluePopover.js): right click on the sentence shows the glossary
// cards, on a word in bold its meaning, Esc closes it, a left click still pins the clue, and a finger held on the clue opens it
// on a phone.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { touchOn } from "./lib/touch.mjs";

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
  try {
    res
      .writeHead(200, { "content-type": TYPES[path.extname(pathname)] || "application/octet-stream" })
      .end(await readFile(path.join(root, pathname)));
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const url = `http://localhost:${server.address().port}/player.html?import=test/fixtures/tutorial.it.murdoku.json`;

let failures = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` — ${detail}`}`);
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const errors = [];
async function open(options) {
  const context = await browser.newContext({ locale: "it-IT", serviceWorkers: "block", ...options });
  await context.addInitScript(() => localStorage.setItem("murdoku:lang", "it"));
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url);
  await page.waitForSelector("#clues-panel .clue-line");
  return { context, page };
}
// One column: the words as wide as the window, the little map under them, nothing to scroll sideways.
async function readable(page, where) {
  const seen = await page.evaluate(() => {
    const dialog = document.querySelector("dialog.clue-pop");
    const box = (selector) => dialog.querySelector(selector)?.getBoundingClientRect();
    const [text, board] = [box(".clue-pop-short"), box(".gl-board")];
    return {
      share: text.width / dialog.clientWidth,
      under: !board || board.top >= text.bottom,
      fits: dialog.scrollWidth <= dialog.clientWidth,
    };
  });
  check(`the explanation is readable ${where}`, seen.share >= 0.8 && seen.under && seen.fits, JSON.stringify(seen));
}
// The game goes on after a window with a little map in it: that map must not take the taps away from the real one.
const notesOn = (cell) => cell.locator(".candidate-grid").count();
async function plays(page, after, tap = (locator) => locator.click()) {
  const cell = page.locator("#board .board-cell").nth(1);
  await tap(page.locator(".play-dock .char-chip").first());
  const before = await notesOn(cell);
  await tap(cell);
  await page.waitForTimeout(150);
  const marked = (await notesOn(cell)) !== before;
  await tap(cell); // as it was, for the next check
  await page.waitForTimeout(150);
  check(`a note can be written after ${after}`, marked, `${before} notes before and after`);
}
async function drags(page, after) {
  const [from, to] = [page.locator("#board .board-cell").nth(4), page.locator("#board .board-cell").nth(5)];
  await page.locator(".play-dock .char-chip").first().click();
  const was = (await notesOn(from)) + (await notesOn(to));
  await from.hover();
  await page.mouse.down();
  await to.hover();
  await page.mouse.up();
  await page.waitForTimeout(150);
  check(`a drag marks the cells after ${after}`, (await notesOn(from)) + (await notesOn(to)) === was + 2, `${was} notes`);
}
try {
  const pc = await open({ viewport: { width: 1280, height: 800 } });
  const line = pc.page
    .locator("#clues-panel .clue-line")
    .filter({ has: pc.page.locator(".clue-key") })
    .first();
  await line.click({ button: "right", position: { x: 3, y: 3 } });
  await pc.page.waitForSelector("dialog.clue-pop .gl-board", { timeout: 10000 });
  const sentence = (await line.textContent()).trim();
  check(
    "a right click on a clue shows that very clue",
    (await pc.page.locator(".clue-pop-head h3").textContent()).trim() === sentence,
    sentence
  );
  await readable(pc.page, "on a computer");
  await pc.page.keyboard.press("Escape");
  // (the «close» event, which takes the window away, comes a moment after the key)
  const closed = pc.page.locator("dialog.clue-pop").waitFor({ state: "detached", timeout: 3000 });
  check(
    "Esc closes it",
    await closed.then(
      () => true,
      () => false
    )
  );
  const word = (await line.locator(".clue-key").first().textContent()).toLowerCase();
  await line.locator(".clue-key").first().click({ button: "right" });
  await pc.page.waitForSelector("dialog.clue-pop", { timeout: 10000 });
  check("a right click on a word in bold explains the word", (await pc.page.locator("dialog.clue-pop .gl-board").count()) === 0, word);
  await pc.page.locator(".clue-pop-close").click();
  await line.click();
  check("a left click still pins the clue", (await pc.page.locator("#clues-panel .clue-line.pinned").count()) === 1);
  await pc.context.close();

  const game = await open({ viewport: { width: 1280, height: 800 } });
  await plays(game.page, "nothing");
  const clue = game.page.locator("#clues-panel .clue-line").first();
  const ways = {
    "×": () => game.page.locator(".clue-pop-close").click(),
    Esc: () => game.page.keyboard.press("Escape"),
    "a click outside": () => game.page.mouse.click(1270, 790),
  };
  for (const [how, shut] of Object.entries(ways)) {
    await clue.click({ button: "right", position: { x: 3, y: 3 } });
    await game.page.waitForSelector("dialog.clue-pop .gl-board", { timeout: 10000 });
    await shut();
    await game.page.locator("dialog.clue-pop").waitFor({ state: "detached", timeout: 3000 });
    await plays(game.page, `the window is closed with ${how}`);
  }
  await drags(game.page, "the window is closed");
  await game.page.reload();
  await game.page.waitForSelector("#clues-panel .clue-line");
  await game.page.locator("button:has-text('Glossario di questo caso')").first().click();
  await game.page.waitForSelector("dialog.case-glossary .gl-board", { timeout: 10000 });
  await game.page.locator("dialog.case-glossary .case-glossary-head button").click();
  await game.page.locator("dialog.case-glossary").waitFor({ state: "detached", timeout: 3000 });
  await plays(game.page, "the glossary of the case is closed");
  await game.context.close();

  const phone = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const finger = await touchOn(phone.page);
  const touchLine = phone.page.locator("#clues-panel .clue-line").first();
  await touchLine.scrollIntoViewIfNeeded();
  await finger.hold(touchLine, 700);
  await phone.page.waitForSelector("dialog.clue-pop", { timeout: 10000 });
  check("a finger held on a clue opens it", true);
  await readable(phone.page, "on a phone");
  check("…and does not pin the clue", (await phone.page.locator("#clues-panel .clue-line.pinned").count()) === 0);
  await finger.tap(phone.page.locator(".clue-pop-close"));
  await phone.page.locator("dialog.clue-pop").waitFor({ state: "detached", timeout: 3000 });
  await plays(phone.page, "the window is closed, with a finger", (locator) => finger.tap(locator));
  await phone.context.close();
  check("no uncaught errors", errors.length === 0, errors.join(" | "));
} catch (err) {
  failures++;
  console.log(`✗ ${err.message}`);
}
await browser.close();
server.close();
process.exit(failures ? 1 : 0);
