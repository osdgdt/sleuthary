// `npm run e2e:options`: the ⚙️ options (each one works at once and is remembered), the kinds of cell lit from the legend, the
// roles and the seals used like the rooms, and the cross on a cell reserved for two people.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { addCharacter, createPuzzle, validatePuzzleShape } from "../../src/model/puzzle.js";
import { addZone, paintCellZone, placeObject, resizeGrid, setSeal } from "../../src/model/grid.js";

const root = path.resolve(import.meta.dirname, "../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" }; // prettier-ignore

// 5x5, two rooms; hunters' cells on (0,0) (1,1) (2,2), a seal on (0,4), a tree on (4,4), a chair on (3,0).
function makePuzzle() {
  const puzzle = createPuzzle("Options");
  puzzle.grid = resizeGrid(puzzle.grid, 5, 5);
  const north = addZone(puzzle.grid, "North", "#ccddee");
  const south = addZone(puzzle.grid, "South", "#ffeecc");
  for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) paintCellZone(puzzle.grid, row, col, (row < 3 ? north : south).id);
  ["V", "Anna", "Bruno", "Carla", "Dario"].forEach((name, i) => addCharacter(puzzle, name, `person${(i % 2) + 1}`, i === 0));
  puzzle.roles = { defs: [{ id: "h", name: "Hunter", rule: "onRoleCell" }], counts: { h: 1 }, everyone: false };
  for (const i of [0, 1, 2]) puzzle.grid.cells[i][i].roleCell = "h";
  setSeal(puzzle.grid, 0, 4, "ra");
  placeObject(puzzle.grid, "tree", 4, 4);
  placeObject(puzzle.grid, "chair", 3, 0);
  return puzzle;
}
const puzzle = makePuzzle();
const valid = validatePuzzleShape(puzzle);
if (!valid.valid) throw new Error("the test case is not valid: " + valid.errors.join(", "));

const server = createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (pathname === "/__case.murdoku.json") {
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(puzzle));
    return;
  }
  const file = path.join(root, pathname);
  if (!file.startsWith(root)) {
    res.writeHead(403).end();
    return;
  }
  try {
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" }).end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${ok || !detail ? "" : ` — ${detail}`}`);
  if (!ok) failures++;
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
  await context.route(/googleapis|gstatic|google\.com/, (route) => route.abort());
  await context.addInitScript(() => localStorage.setItem("murdoku:lang", "en"));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const open = async () => {
    await page.goto(`${base}/player.html?import=__case.murdoku.json`);
    await page.waitForSelector("#board .board-cell");
    await page.waitForSelector(".solution-button", { state: "attached" });
  };
  await open();
  const cell = (row, col) => page.locator(`#board .board-cell[data-row="${row}"][data-col="${col}"]`);
  const lit = () =>
    page.locator("#board .board-cell.clue-pin").evaluateAll((nodes) => nodes.map((n) => `${n.dataset.row},${n.dataset.col}`).join(" "));

  // ---- the legend
  await page.click(".role-legend-item");
  check("legend: a tap on a role lights all its cells", (await lit()) === "0,0 1,1 2,2", await lit());
  await page.click(".role-legend-item");
  check("legend: a second tap puts them out", (await lit()) === "");
  await page.click('.kind-strip [data-kind="seal:ra"]');
  check("legend: a seal", (await lit()) === "0,4", await lit());
  await page.keyboard.press("Escape");
  check("legend: Esc puts them out", (await lit()) === "");
  await page.click(".kind-more");
  await page.click('.kind-menu [data-kind="obj:tree"]');
  check("legend: an object nobody can stand on is lit all the same", (await lit()) === "4,4", await lit());
  check("legend: the list of the objects closes", await page.locator(".kind-menu").isHidden());
  await page.keyboard.press("Escape");
  await page.keyboard.press("x");
  await cell(1, 1).click();
  await page.keyboard.press("2");
  await page.click(".role-legend-item");
  await page.waitForFunction(() => document.querySelectorAll("#board .clue-pin").length === 2);
  check("legend: with somebody selected only where they can still be", (await lit()) === "0,0 2,2", await lit());
  await page.keyboard.press("u");

  // ---- the roles and the seals, like the rooms
  const card = page.locator('.room-row[data-area="role:h"]');
  check("roles: a card in the panel, with the name in the language of the site", /Hunter/.test(await card.innerText()));
  check("seals: a card in the panel", (await page.locator('.room-row[data-area="seal:ra"]').count()) === 1);
  await card.press("Enter");
  check("roles: Enter puts a note of the selected person", (await card.locator(".candidate-mark.manual").count()) === 1);
  await card.press("Shift+Enter");
  check("roles: Shift+Enter reserves the cells for a group", /Anna/.test(await card.locator(".room-group").innerText()));
  await page.keyboard.press("Escape");
  const light = page.locator('.room-row[data-area="role:h"] + .room-light');
  await light.press("Enter");
  check("panel: the light works from the keyboard too", (await lit()) === "0,0 1,1 2,2", await lit());
  await light.press("Enter");
  await page.keyboard.press("3");
  await cell(2, 2).click();
  check("roles: somebody outside the group gets no note there", (await cell(2, 2).locator(".candidate-mark").count()) === 1);
  await page.keyboard.press("u");
  await page.keyboard.press("u");

  // ---- a cell reserved for two people
  const crossed = (row, col) => cell(row, col).evaluate((n) => n.classList.contains("x-mark"));
  const reserved = (row, col) => cell(row, col).evaluate((n) => n.classList.contains("reserved"));
  await page.keyboard.press("2");
  await page.keyboard.press("r");
  await cell(3, 3).click();
  await page.keyboard.press("3");
  await cell(3, 3).click();
  check("reservations: a cell reserved for two people gets a cross", (await crossed(3, 3)) && !(await reserved(3, 3)));
  await cell(3, 3).click();
  check("reservations: the second one gives it up, the first has it back", !(await crossed(3, 3)) && (await reserved(3, 3)));

  // ---- the options
  const seen = () =>
    page.evaluate(() => {
      const shown = (s) => [...document.querySelectorAll(s)].some((n) => n.getClientRects().length > 0);
      return {
        freeCounts: shown(".line-free"),
        lineSummary: shown(".line-notes"),
        rooms: shown(".rooms-panel"),
        kinds: shown(".kind-more"),
        fillNotes: shown(".fill-notes-button"),
        spotlight: !!document.querySelector(".char-target"),
        timer: shown("#timer"),
        hints: shown("#hint-btn") && shown(".solution-button"),
      };
    });
  const all = Object.keys(await seen());
  await page.click("[data-settings-open]");
  await page.waitForSelector("dialog.settings[open]");
  let now = await seen();
  check("options: everything is on at first", Object.values(now).every(Boolean), JSON.stringify(now));
  for (const name of all) {
    const box = page.locator(`[data-setting="${name}"]`);
    await box.click();
    now = await seen();
    const off = Object.keys(now).filter((key) => !now[key]);
    check(`options: «${name}» turns off that and nothing else`, off.join() === name, off.join());
    await box.click();
  }
  await page.locator('[data-setting="crossConflicts"]').click();
  await page.locator('[data-setting="autoCross"]').click();
  await page.locator('[data-setting="clueSize"]').selectOption("huge");
  await page.keyboard.press("Escape");
  check("options: Esc closes the window", (await page.locator("dialog.settings").count()) === 0);
  await cell(3, 3).click();
  check("options: without the crosses the second reservation is refused", !(await crossed(3, 3)) && (await reserved(3, 3)));
  check("options: ... and it says why", /Anna/.test(await page.locator(".board-notice").innerText()));
  await cell(4, 0).focus();
  await page.keyboard.press("Shift+Enter");
  check("options: placing somebody crosses nothing out", (await page.locator("#board .x-mark").count()) === 0);
  await open();
  const scale = () => page.evaluate(() => getComputedStyle(document.querySelector(".clue-card ul")).zoom);
  check("options: remembered after a reload", (await scale()) === "1.4", await scale());
  await page.click("[data-aids-toggle]");
  await page.click("[data-settings-open]");
  check("options: with the aids off their choices are greyed", await page.locator('[data-setting="rooms"]').isDisabled());
  check("options: ... and the others are not", await page.locator('[data-setting="timer"]').isEnabled());
  await page.click(".settings-reset");
  check("options: back to the initial choices", (await scale()) === "1", await scale());
  check("no error on the page", errors.length === 0, errors.join(" | "));
} finally {
  await browser.close();
  server.close();
}
if (failures) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
