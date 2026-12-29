// `npm run e2e:book-steps`: the steps of a book copied by hand (steps.html), from an empty case to the solution shown in the game,
// saved on a fake GitHub and read again by another device. The case is made up.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { addCharacter, addClue, createPuzzle, setSolutionPlacement, validatePuzzleShape } from "../../src/model/puzzle.js";
import { addZone, paintCellZone, resizeGrid } from "../../src/model/grid.js";

const root = path.resolve(import.meta.dirname, "../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" }; // prettier-ignore

// 4x4, two rooms; Anna (0,0), Bruno (1,1), Carla (2,2), the victim (3,3) with Carla.
function makeCase(number) {
  const puzzle = createPuzzle(`${number}. Made up`);
  puzzle.id = `coll_00${number}`;
  puzzle.grid = resizeGrid(puzzle.grid, 4, 4);
  const [north, south] = ["North", "South"].map((name) => addZone(puzzle.grid, name, "#ccddee"));
  for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) paintCellZone(puzzle.grid, row, col, (row < 2 ? north : south).id);
  ["Anna", "Bruno", "Carla", "Vera"].forEach((name, i) => {
    const { id } = addCharacter(puzzle, name, `person${(i % 2) + 1}`, i === 3);
    setSolutionPlacement(puzzle, id, i, i);
    if (i < 3) for (const axis of ["row", "col"]) addClue(puzzle, id, "inRowOrCol", { axis, index: i + 1 });
  });
  const { valid, errors } = validatePuzzleShape(puzzle);
  if (!valid) throw new Error("the test case is not valid: " + errors.join(", "));
  return puzzle;
}
const collection = JSON.stringify({ format: "murdoku-collection", version: 1, title: "Made up", cases: [makeCase(1), makeCase(2)] });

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

// GitHub, as far as this page needs it.
const files = new Map();
const keysSeen = new Set();
let version = 0;
async function github(route) {
  const request = route.request();
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  const answer = (status, body) => route.fulfill({ status, headers, contentType: "application/json", body: JSON.stringify(body) });
  if (request.method() === "OPTIONS") return answer(200, {});
  keysSeen.add(request.headers().authorization);
  const name = decodeURIComponent(new URL(request.url()).pathname.split("/contents/")[1]);
  if (request.method() === "PUT") {
    const sent = request.postDataJSON();
    if (files.has(name) && files.get(name).sha !== sent.sha) return answer(409, {});
    files.set(name, { sha: `v${++version}`, content: sent.content });
    return answer(200, { content: { sha: files.get(name).sha } });
  }
  if (name === "") return answer(200, []); // the repository itself: the key is being tried
  if (files.has(name)) return answer(200, files.get(name));
  const inside = [...files].filter(([n]) => n.startsWith(`${name}/`)).map(([n, { sha }]) => ({ name: n.slice(name.length + 1), sha }));
  return inside.length ? answer(200, inside) : answer(404, {});
}

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${ok || !detail ? "" : ` — ${detail}`}`);
  if (!ok) failures++;
};

const ID = "coll_made-up_001";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const errors = [];
async function device(viewport, touch = false) {
  const context = await browser.newContext({ viewport, isMobile: touch, hasTouch: touch, serviceWorkers: "block" });
  await context.route(/googleapis|gstatic|google\.com/, (route) => route.abort());
  await context.route(/api\.github\.com/, github);
  await context.addInitScript(() => localStorage.setItem("murdoku:lang", "en"));
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (dialog) => dialog.accept());
  const bring = () => page.evaluate(async (text) => (await import("/src/storage/collectionStore.js")).importCollection(text), collection);
  await page.goto(`${base}/player.html`);
  await page.waitForSelector(".code-entry");
  await bring();
  return { page, bring };
}

try {
  const { page, bring } = await device({ width: 1280, height: 900 });
  await page.goto(`${base}/player.html?raccolta=made-up`);
  check("list: every case has its «Steps» button", (await page.locator(".steps-link").count()) === 2);
  await page.click(".steps-link");
  await page.waitForSelector(".steps-person");
  const cell = (row, col) => page.locator(`#board .board-cell[data-row="${row}"][data-col="${col}"]`);
  const marks = () => page.locator(".steps-status").allInnerTexts();
  const settled = (count) =>
    page.waitForFunction(
      (n) => {
        const all = [...document.querySelectorAll(".steps-status")].map((s) => s.textContent);
        return all.length === n && all.every((m) => !"·…".includes(m));
      },
      count,
      { timeout: 30_000 }
    );
  const pick = (name) => page.click(`.steps-person:has-text("${name}")`);

  // ---- the first step: Anna in two cells, nobody somewhere, with the author's words
  await cell(0, 0).click();
  check("a tap with nobody picked asks for a person", /person/.test(await page.locator(".steps-notice").innerText()));
  const mapTop = async () => (await page.locator("#board").boundingBox()).y;
  const top = await mapTop();
  await pick("Anna");
  check("the clues of the person are shown", (await page.locator(".steps-cite").count()) === 2);
  // (Anna's clue says row 1: its cells at a tap, and it is the clue cited)
  await page.locator(".steps-own-row button:not(.steps-cite)").first().click();
  check("the cells of a clue are chosen at a tap", (await page.locator(".steps-keep").count()) === 4);
  check("... and the clue is cited", (await page.locator(".steps-cite.on").count()) === 1);
  check("the map stays where it is", (await mapTop()) === top, `${top} → ${await mapTop()}`);
  await page.keyboard.press("Escape");
  await page.locator(".steps-cite.on").click();
  await page.keyboard.press("s");
  await cell(0, 0).click();
  await cell(0, 1).click();
  check("the cells tapped are marked", (await page.locator(".steps-keep").count()) === 2);
  await page.click("[data-key=put]");
  await page.click("[data-mode=empty]");
  await cell(0, 2).click();
  await cell(0, 3).click();
  await page.fill(".steps-writer textarea", "Anna is up there.");
  await page.click("[data-key=close-step]");
  await settled(2);
  check("both facts follow", (await marks()).join("") === "✓✓", (await marks()).join(""));
  check("the author's words are kept", (await page.locator(".steps-text").innerText()) === "Anna is up there.");

  // ---- what is false in the solution is refused
  await pick("Bruno");
  await page.click("[data-mode=at]");
  await cell(3, 3).click();
  check("a false fact is refused", /contradicts/.test(await page.locator(".steps-notice").innerText()));
  check("... and not written", (await page.locator(".steps-fact").count()) === 2);

  // ---- a fact that does not follow from the clues the book is said to cite
  await page.click(".steps-clues summary");
  await page.locator(".steps-clue-list input").first().check();
  await cell(1, 1).click();
  await settled(3);
  // (which ones are missing comes with the second round of checks)
  const told = page.locator(".steps-why", { hasText: "also needs" });
  check("cited clues that are not enough are told", await told.waitFor({ timeout: 20_000 }).then(() => true, () => false)); // prettier-ignore

  // ---- a fact said as a clue
  // ---- what a fact says, on the map; many cells at once by dragging, and by the name of the room
  await page.locator(".steps-say").first().click();
  check("a fact tapped shows its cells", (await page.locator(".steps-keep, .steps-out").count()) > 0);
  await page.locator(".steps-say[aria-pressed=true]").click();
  await pick("Carla");
  await page.click("[data-mode=not]");
  const [from, to] = [await cell(3, 0).boundingBox(), await cell(3, 3).boundingBox()];
  await page.mouse.move(from.x + 9, from.y + 9);
  await page.mouse.down();
  await page.mouse.move(to.x + 9, to.y + 9, { steps: 20 });
  await page.mouse.up();
  check("dragging chooses the cells it crosses", (await page.locator(".steps-out").count()) === 4);
  await page.keyboard.press("Escape");
  await page.click("[data-mode=only]");
  await page.click('.steps-rooms button:has-text("South")');
  check("a room is chosen whole", (await page.locator(".steps-keep").count()) === 8);
  await page.keyboard.press("Escape");
  await page.click("[data-mode=at]");
  await page.click("[data-key=other-fact]");
  check("the window of the clues speaks of a fact", /fact about Carla/.test(await page.locator("#clue-wizard-title").innerText()));
  await page.fill("#clue-wizard input[type=search], #clue-wizard input[type=text]", "corner");
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.activeElement?.blur());

  // ---- the end, the undo, the keyboard
  await page.keyboard.press("3");
  await cell(2, 2).click();
  await page.keyboard.press("4");
  await cell(3, 3).click();
  await page.keyboard.press("Control+z");
  check("undo takes the last fact off", (await page.locator(".steps-writer .steps-fact").count()) === 2);
  await cell(3, 3).click();
  await page.click("[data-key=close-step]");
  await pick("Anna");
  await cell(0, 0).click();
  await page.click("[data-key=close-step]");
  await settled(6);
  check("everybody has a place", (await page.locator(".ok-message").count()) === 1);

  await page.waitForFunction(() => document.querySelectorAll(".steps-reach").length >= 4);
  check("beside a fact, the reasoning that gets the solver there", /The solver gets there: \w+/.test(await page.locator(".steps-reach").first().innerText())); // prettier-ignore

  // ---- a step that was forgotten, before another
  await page.click("[data-key=before-1]");
  check("a new step can go before another", /before step 2/.test(await page.locator(".steps-writer h2").innerText()));
  await page.click("[data-mode=empty]");
  await cell(3, 0).click();
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  check("... and it is there, with Enter", /Nobody is in R4 C1/.test(await page.locator(".steps-done").nth(1).innerText()));
  await page.click(".steps-done:nth-child(2) button:last-of-type");
  await page.waitForFunction(() => document.querySelectorAll(".steps-done").length === 3);
  check("the next case to write is offered", (await page.locator("[data-key=next-to-write]").count()) === 1);
  await settled(6);

  // ---- the photo of the page: beside the map, and it opens and closes
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.click("[data-key=photo]")]);
  await chooser.setFiles(process.env.PHOTO || path.join(root, "icons/icon-512.png"));
  await page.waitForFunction(() => document.querySelector("#steps-photo img")?.naturalWidth > 0);
  check("the photo is shown", await page.locator("#steps-photo").isVisible());
  await page.click("[aria-label='Turn the photo']");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/photo.png` });
  await page.click("[data-key=photo-close]");
  check("the photo is put away", !(await page.locator("#steps-photo").isVisible()));

  // ---- readable by everybody, in the three looks
  for (const theme of ["light", "dark", "contrast"]) {
    await page.evaluate((name) => localStorage.setItem("murdoku:theme", name), theme);
    await page.reload();
    await page.waitForSelector(".steps-person");
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/en-${theme}.png` });
    await page.evaluate(axeSource);
    const { violations } = await page.evaluate(() => globalThis.axe.run(document, { resultTypes: ["violations"] }));
    check(
      `no axe violations [${theme}]`,
      !violations.length,
      violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target).join(", ")}`).join("; ")
    );
  }

  // ---- saving
  check("without a key it is only on this device", /this device only/.test(await page.locator(".steps-cloud").innerText()));
  await page.click(".steps-bar button:has-text('Save on GitHub')");
  await page.fill("dialog.steps-key input[type=password]", "test-key");
  await page.click("dialog.steps-key button.primary");
  await page.waitForFunction(() => /Saved on GitHub/.test(document.querySelector(".steps-cloud")?.textContent));
  check("saved in a file of its own", files.has("passaggi/made-up/001.json"), [...files.keys()].join());
  check("the key goes to GitHub only as a header", keysSeen.size === 1 && keysSeen.has("Bearer test-key"));

  // ---- bringing the collection in again loses nothing, and the game shows the steps
  await bring();
  await page.goto(`${base}/player.html?raccolta=made-up`);
  check("list: the case is marked as written", (await page.locator(".steps-mark.done").count()) === 1);
  await page.locator(".steps-only input").check();
  await page.waitForFunction(() => document.querySelectorAll(".saved-row").length === 1);
  check("list: only the cases still to write", /^2\./.test(await page.locator(".saved-row .title").innerText()));
  await page.reload();
  check(
    "list: the choice stays in the address",
    (await page.locator(".saved-row").count()) === 1 && page.url().includes("passaggi=mancanti")
  );
  await page.locator(".steps-only input").uncheck();
  await page.waitForFunction(() => document.querySelectorAll(".saved-row").length === 2);
  await page.goto(`${base}/player.html?id=${ID}`);
  await page.click(".walkthrough-button");
  await page.waitForSelector("dialog.walkthrough");
  await page.locator("dialog.walkthrough .btn.primary").click();
  check("game: the first step is in the author's words", (await page.locator(".walkthrough-text").innerText()) === "Anna is up there.");
  await page.locator("dialog.walkthrough .btn.primary").click();
  check("game: the next one in the site's", /Bruno is in R2 C2/.test(await page.locator(".walkthrough-text").innerText()));
  check("game: with the people on the board", (await page.locator("dialog.walkthrough .char-token").count()) === 3);

  // ---- another device, a phone
  const other = await device({ width: 390, height: 844 }, true);
  await other.page.goto(`${base}/steps.html?id=${ID}`);
  await other.page.waitForSelector(".steps-person");
  await other.page.click(".steps-bar button:has-text('Save on GitHub')");
  await other.page.fill("dialog.steps-key input[type=password]", "test-key");
  await other.page.click("dialog.steps-key button.primary");
  await other.page.waitForSelector(".steps-text");
  check("another device finds the steps", (await other.page.locator(".steps-text").innerText()) === "Anna is up there.");
  const wide = await other.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check("phone: the page does not scroll sideways", wide <= 0, String(wide));
  await other.page.goto(`${base}/steps.html?id=qualcosa`);
  check(
    "a case that is not of a collection is refused with words",
    /not in a collection/.test(await other.page.locator("#steps-layout").innerText())
  );
  check("no error on the pages", errors.length === 0, errors.join(" | "));
} finally {
  await browser.close();
  server.close();
}
if (failures) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
