// The «?» window (src/help/): every control of the pages has its words, in both languages; and what the player writes there, their
// notes on a case and the remarks about the site (src/storage/notesStore.js).
import { VIEWS, topicsOf } from "../src/help/topics/index.js";
import { browserName, whereLine } from "../src/help/whereAmI.js";
import { remarksText } from "../src/help/remarksText.js";
import { setLanguageForSession } from "../src/i18n/i18n.js";
import { addRemark, changeRemark, markSent, readCaseNote, readRemarks, removeRemark, writeCaseNote } from "../src/storage/notesStore.js";
import { clearLocalData, localDataKeys } from "../src/storage/dataControl.js";
import { readRepoFile } from "./helpers/read-file.js";
import { assert, assertEqual } from "./assert.js";

const lessons = [{ id: "mate", title: "Scacco matto" }];
const topicsFor = (view, page = view) => topicsOf(view, { page, lessons });
const covered = (topics) => new Set(topics.flatMap((topic) => topic.covers ?? []));
const idsIn = (html, tag) => [...html.matchAll(new RegExp(`<${tag}\\b[^>]*\\bid="([^"]+)"`, "g"))].map((m) => m[1]);

export const tests = [
  {
    name: "aiuto «?»: ogni pagina ha le sue voci, complete, e almeno una tappa del giro",
    fn: () => {
      for (const view of Object.keys(VIEWS)) {
        const topics = topicsFor(view);
        assert(topics.length > 4, view);
        assert(
          topics.some((topic) => topic.tour && topic.group !== topics.at(-1).group),
          `${view}: nessuna tappa`
        );
        for (const topic of topics)
          for (const field of ["group", "title", "text"])
            assert(typeof topic[field] === "string" && topic[field].length > 2, `${view}: ${field} di «${topic.title}»`);
        assertEqual(new Set(topics.map((topic) => topic.title)).size, topics.length, `${view}: titoli ripetuti`);
      }
    },
  },
  {
    name: "aiuto «?»: ogni tasto delle pagine è spiegato (un tasto nuovo senza parole fallisce qui)",
    fn: async () => {
      const pages = {
        "player.html": ["game", "cases"],
        "campaign.html": ["game", "campaign"],
        "daily.html": ["game", "daily"],
        "editor.html": ["editor"],
        "campaign-editor.html": ["campaign-editor"],
        "steps.html": ["steps"],
        "privacy.html": ["privacy"],
        "index.html": ["index"],
      };
      for (const [file, views] of Object.entries(pages)) {
        const page = file.replace(".html", "");
        const known = new Set(views.flatMap((view) => [...covered(topicsFor(view, page))]));
        const html = await readRepoFile(file);
        for (const id of [...idsIn(html, "button"), ...idsIn(html, "select").filter((id) => !id.startsWith("puzzle-"))])
          assert(known.has(id), `${file}: il tasto #${id} non è spiegato in src/help/topics/`);
      }
    },
  },
  {
    name: "aiuto «?»: strumenti, opzioni, modi e scorciatoie della partita sono tutti spiegati",
    fn: async () => {
      const known = covered(topicsFor("game", "player"));
      const all = async (file, pattern) => [...(await readRepoFile(file)).matchAll(pattern)].map((m) => m[1]);
      const tools = await all("src/player/toolbar.js", /"data-tool": "(\w+)"/g);
      const modes = await all("src/player/toolbar.js", /"data-mode": "(\w+)"/g);
      const settings = await all("src/player/settingsDialog.js", /^\s+\["(\w+)", t\(/gm);
      const keys = await all("src/player/gameScreen.js", /key === "(\w+)"/g);
      const buttons = await all("src/player/gameScreen.js", /class: "btn ([\w-]+-button)"/g);
      assert(
        tools.length >= 5 && modes.length === 3 && settings.length >= 12 && keys.length >= 8 && buttons.length >= 5,
        "elenchi letti male"
      );
      for (const [kind, names] of Object.entries({ tool: tools, pen: modes, setting: settings }))
        for (const name of names) assert(known.has(`${kind}:${name}`), `${kind}:${name} non è spiegato`);
      for (const key of keys) assert(known.has(`key:${key}`) || key === "z", `il tasto ${key} non è spiegato`);
      const said = topicsFor("game", "player").flatMap((topic) => [topic.target].flat());
      for (const name of buttons) assert(known.has(name) || said.includes(`.${name}`), `il tasto .${name} non è spiegato`);
    },
  },
  {
    name: "aiuto «?»: l'inglese ha le stesse voci, e tutte in inglese",
    fn: async () => {
      const italian = Object.keys(VIEWS).map((view) => topicsFor(view));
      await setLanguageForSession("en");
      try {
        Object.keys(VIEWS).forEach((view, i) => {
          const english = topicsFor(view);
          assertEqual(english.length, italian[i].length, view);
          english.forEach((topic, n) => assert(topic.text !== italian[i][n].text, `${view}: «${topic.title}» è rimasto in italiano`));
        });
      } finally {
        await setLanguageForSession("it");
      }
    },
  },
  {
    name: "appunti: uno per caso, vuoti si tolgono, e «Cancella i dati» li porta via",
    fn: () => {
      localStorage.clear();
      writeCaseNote("puzzle:a", "Anna in R1?");
      writeCaseNote("puzzle:b", "niente");
      assertEqual(readCaseNote("puzzle:a"), "Anna in R1?");
      writeCaseNote("puzzle:b", "   ");
      assertEqual(readCaseNote("puzzle:b"), "");
      assertEqual(localDataKeys().length, 1);
      addRemark({ kind: "idea", text: "x", where: {} });
      clearLocalData();
      assertEqual(readCaseNote("puzzle:a") + readRemarks().length, "0");
    },
  },
  {
    name: "osservazioni: si aggiungono, si segnano come mandate, cambiate tornano da mandare, vuote si tolgono",
    fn: () => {
      localStorage.clear();
      const one = addRemark({ kind: "broken", text: " La gomma non va ", where: { page: "player / game" } }, 5);
      const two = addRemark({ kind: "boh", text: "Bello", where: {} }, 5);
      assert(one.id !== two.id && one.text === "La gomma non va" && two.kind === "broken");
      assertEqual(addRemark({ kind: "idea", text: "  ", where: {} }), null);
      markSent([one.id], 9);
      assertEqual(
        readRemarks()
          .map((r) => r.sentAt ?? 0)
          .join(),
        "9,0"
      );
      changeRemark(one.id, "La gomma non va su R");
      assertEqual(readRemarks()[0].sentAt, undefined);
      changeRemark(one.id, " ");
      removeRemark(two.id);
      assertEqual(readRemarks().length, 0);
    },
  },
  {
    name: "osservazioni: il messaggio ha le parole della persona e una riga tecnica, senza dati personali",
    fn: () => {
      const phone = "Mozilla/5.0 (Linux; Android 15; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
      assertEqual(browserName(phone), "Chrome 140 · Android");
      assertEqual(browserName(`${phone.replace("Mobile", "")} Edg/139.0`), "Edge 139 · Android");
      const iphone =
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605 (KHTML, like Gecko) Version/18.0 Mobile/15E Safari/604";
      assertEqual(browserName(iphone), "Safari 18 · iOS");
      const where = {
        page: "player / game",
        title: "Il caso",
        screen: "412×860 touch",
        browser: "Chrome 140",
        language: "it",
        version: "abc",
      };
      const text = remarksText([{ kind: "idea", text: "Più grande", where }], { idea: "Idea" });
      assert(text.includes("Idea\nPiù grande\n(player / game · «Il caso» · 412×860 touch · Chrome 140 · it · v. abc)"), text);
      assertEqual(whereLine(undefined), "");
      assert(!/@|http/.test(text));
    },
  },
];
