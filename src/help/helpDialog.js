// The window of the «?» button: how this page works (the guided tour, and the whole list to read or search), the notes of the case
// on the board, and the remarks about the site to send to whoever looks after it. Loaded when it is opened.
import { el, clear } from "../util/dom.js";
import { announce } from "../util/announcer.js";
import { shareResult } from "../util/shareResult.js";
import {
  MAX_NOTE,
  REMARK_KINDS,
  addRemark,
  changeRemark,
  markSent,
  readCaseNote,
  readRemarks,
  removeRemark,
  writeCaseNote,
} from "../storage/notesStore.js";
import { currentCase, currentView, pageName } from "./context.js";
import { remarksText } from "./remarksText.js";
import { pieceOf, startTour } from "./tour.js";
import { topicsOf } from "./topics/index.js";
import { whereAmI, whereLine } from "./whereAmI.js";
import { w } from "./words.js";

const STYLE = "styles/help.css";
const SAVE_AFTER = 400; // ms after the last letter

const styleReady = () =>
  new Promise((resolve) => {
    if (document.querySelector(`link[href="${STYLE}"]`)) return resolve();
    const link = el("link", { rel: "stylesheet", href: STYLE });
    link.onload = link.onerror = () => resolve();
    document.head.appendChild(link);
  });

const plain = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// ---- how it works -----------------------------------------------------------------------------------------------------------
function howPanel(topics, tour) {
  const list = el("div", { class: "help-list" });
  const none = el(
    "p",
    { class: "muted hidden", role: "status" },
    w("Non ho trovato niente: prova un'altra parola.", "Nothing found: try another word.")
  );
  const rows = [];
  for (const group of new Set(topics.map((topic) => topic.group))) {
    const box = el("section", { class: "help-group" }, [el("h3", {}, group)]);
    for (const topic of topics.filter((other) => other.group === group)) {
      const row = el("div", { class: "help-topic" }, [
        el("h4", {}, topic.title),
        el("p", {}, topic.text),
        topic.target && pieceOf(topic)
          ? el(
              "button",
              {
                type: "button",
                class: "btn help-where",
                "aria-label": w(`Mostra dov'è: ${topic.title}`, `Show me where: ${topic.title}`),
                onClick: () => tour([topic]),
              },
              w("👁 Mostra dov'è", "👁 Show me where")
            )
          : null,
      ]);
      rows.push({ row, box, words: plain(`${topic.group} ${topic.title} ${topic.text}`) });
      box.appendChild(row);
    }
    list.appendChild(box);
  }
  const search = el("input", {
    type: "search",
    placeholder: w("Cerca: per esempio «note», «gomma»…", "Search: for example “notes”, “eraser”…"),
    onInput: () => {
      const wanted = plain(search.value).split(/\s+/).filter(Boolean);
      let found = 0;
      for (const { row, words } of rows) {
        const on = wanted.every((word) => words.includes(word));
        row.classList.toggle("hidden", !on);
        if (on) found++;
      }
      for (const box of new Set(rows.map((r) => r.box))) box.classList.toggle("hidden", !box.querySelector(".help-topic:not(.hidden)"));
      none.classList.toggle("hidden", found > 0);
    },
  });
  const stops = topics.filter((topic) => topic.tour);
  return [
    el(
      "button",
      { type: "button", class: "btn primary help-tour", onClick: () => tour(stops) },
      w("▶ Fammi vedere la pagina", "▶ Show me around")
    ),
    el(
      "p",
      { class: "muted" },
      w(
        "Un giro veloce, un pezzo alla volta. Oppure leggi tutto qui sotto.",
        "A quick tour, one piece at a time. Or read everything below."
      )
    ),
    search,
    none,
    list,
  ];
}

// ---- the notes of the case ---------------------------------------------------------------------------------------------------
function notesPanel({ key, title }) {
  const saved = el("p", { class: "muted help-saved", role: "status" });
  const area = el("textarea", {
    rows: "10",
    maxlength: String(MAX_NOTE),
    "aria-label": w(`I tuoi appunti su «${title}»`, `Your notes on “${title}”`),
    placeholder: w(
      "Scrivi quello che vuoi: ipotesi, cose già escluse, dubbi…",
      "Write whatever you like: guesses, things ruled out, doubts…"
    ),
  });
  area.value = readCaseNote(key);
  let timer = null;
  const save = () => {
    clearTimeout(timer);
    timer = null;
    try {
      writeCaseNote(key, area.value);
      saved.textContent = area.value.trim() ? w("✓ Salvato", "✓ Saved") : "";
      document.dispatchEvent(new CustomEvent("murdoku:notes"));
    } catch (err) {
      saved.textContent = err.message; // the storage of the browser is full
    }
  };
  area.addEventListener("input", () => {
    saved.textContent = "";
    clearTimeout(timer);
    timer = setTimeout(save, SAVE_AFTER);
  });
  return {
    nodes: [
      el("h3", {}, w(`Appunti su «${title}»`, `Notes on “${title}”`)),
      area,
      saved,
      el("p", { class: "muted" }, w("Restano su questo dispositivo: li vedi solo tu.", "They stay on this device: only you see them.")),
    ],
    flush: () => timer !== null && save(),
  };
}

// ---- the remarks about the site ----------------------------------------------------------------------------------------------
const kindNames = () => ({
  broken: w("🐞 Non funziona", "🐞 It does not work"),
  unclear: w("❓ Non capisco", "❓ I do not understand"),
  idea: w("💡 Idea", "💡 Idea"),
});

function remarksPanel() {
  const names = kindNames();
  let kind = REMARK_KINDS[0];
  let where = null;
  const line = el("p", { class: "muted help-where-line" });
  whereAmI().then((found) => {
    where = found;
    line.textContent = `${w("Si aggiunge da solo", "Added by itself")}: ${whereLine(found)}`;
  });
  const area = el("textarea", {
    rows: "4",
    maxlength: String(MAX_NOTE),
    "aria-label": w("La tua osservazione", "Your remark"),
    placeholder: w("Che cosa è successo, o che cosa non ti torna?", "What happened, or what is not clear?"),
  });
  const said = el("p", { class: "help-saved", role: "status" });
  const say = (text) => (said.textContent = text);
  const list = el("div", { class: "remarks" });
  const kinds = el(
    "div",
    { class: "remark-kinds", role: "group", "aria-label": w("Che cos'è", "What it is") },
    REMARK_KINDS.map((id) =>
      el(
        "button",
        {
          type: "button",
          class: "btn",
          "aria-pressed": String(id === kind),
          onClick: (e) => {
            kind = id;
            for (const button of kinds.children) button.setAttribute("aria-pressed", String(button === e.currentTarget));
          },
        },
        names[id]
      )
    )
  );
  const add = async () => {
    if (!area.value.trim()) return area.focus();
    try {
      addRemark({ kind, text: area.value, where: where ?? (await whereAmI()) });
    } catch (err) {
      return say(err.message);
    }
    area.value = "";
    say(w("✓ Aggiunta: ora puoi condividerla", "✓ Added: now you can share it"));
    draw();
  };
  const share = async (remarks) => {
    if (remarks.length === 0) return;
    try {
      const outcome = await shareResult(remarksText(remarks, names));
      if (outcome === "cancelled") return;
      markSent(remarks.map((r) => r.id));
      say(outcome === "copied" ? w("✓ Copiate: incollale dove vuoi", "✓ Copied: paste them where you like") : w("✓ Condivise", "✓ Shared"));
      draw();
    } catch {
      say(w("Non riesco a condividere: seleziona il testo e copialo a mano.", "I cannot share it: select the text and copy it by hand."));
    }
  };
  function draw() {
    const remarks = readRemarks();
    const fresh = remarks.filter((r) => !r.sentAt);
    clear(list);
    if (remarks.length === 0) return;
    list.append(
      el("h3", {}, w(`Le tue osservazioni (${remarks.length})`, `Your remarks (${remarks.length})`)),
      el(
        "button",
        { type: "button", class: "btn primary", disabled: fresh.length === 0, onClick: () => share(fresh) },
        fresh.length
          ? w(`📤 Condividi quelle nuove (${fresh.length})`, `📤 Share the new ones (${fresh.length})`)
          : w("📤 Tutte già condivise", "📤 All shared already")
      ),
      ...remarks.toReversed().map((remark) => {
        const text = el("textarea", {
          rows: "2",
          maxlength: String(MAX_NOTE),
          "aria-label": w("Osservazione scritta", "Remark written"),
          onChange: (e) => (changeRemark(remark.id, e.target.value), draw()),
        });
        text.value = remark.text;
        return el("div", { class: `remark${remark.sentAt ? " sent" : ""}` }, [
          el(
            "p",
            { class: "remark-head" },
            `${names[remark.kind] ?? ""} · ${remark.sentAt ? w("✓ condivisa", "✓ shared") : w("da condividere", "to share")}`
          ),
          text,
          el("p", { class: "muted" }, whereLine(remark.where)),
          el("div", { class: "remark-actions" }, [
            el("button", { type: "button", class: "btn", onClick: () => share([remark]) }, w("📤 Condividi", "📤 Share")),
            el("button", { type: "button", class: "btn", onClick: () => (removeRemark(remark.id), draw()) }, w("🗑 Togli", "🗑 Remove")),
          ]),
        ]);
      })
    );
  }
  draw();
  return [
    el("h3", {}, w("Qualcosa non va, o hai un'idea?", "Something wrong, or an idea?")),
    el(
      "p",
      { class: "muted" },
      w(
        "Scrivila qui, poi premi «Condividi» per mandarla a chi ti ha dato il sito. Da sola non parte.",
        "Write it here, then press “Share” to send it to whoever gave you the site. Nothing is sent by itself."
      )
    ),
    kinds,
    area,
    line,
    el("button", { type: "button", class: "btn", onClick: add }, w("+ Aggiungi", "+ Add")),
    said,
    list,
  ];
}

// ---- the window --------------------------------------------------------------------------------------------------------------
// `tab`: "how" | "notes" | "remarks"
export async function openHelpDialog(tab = "how") {
  if (document.querySelector("dialog.help, dialog.tour")) return;
  await styleReady();
  if (document.querySelector("dialog[open]")) return; // (another window came first)
  const playing = currentView() === "game" ? currentCase() : null;
  const topics = topicsOf(currentView(), { page: pageName(), lessons: playing?.lessons });
  const dialog = el("dialog", { class: "help", "aria-label": w("Come funziona e appunti", "How it works, and notes") });

  // the tour is a window of its own: this one makes room for it, and comes back when it ends, where it was
  const tour = (stops) => {
    const scroll = body.scrollTop;
    dialog.close();
    const shown = startTour(stops, {
      onEnd: () => {
        if (stops.length > 1) return finish();
        dialog.showModal();
        body.scrollTop = scroll;
      },
    });
    if (shown === 0) dialog.showModal();
  };
  const notes = playing ? notesPanel(playing) : null;
  const tabs = [
    { id: "how", label: w("Come funziona", "How it works"), nodes: () => howPanel(topics, tour) },
    notes && { id: "notes", label: w("Appunti del caso", "Case notes"), nodes: () => notes.nodes },
    { id: "remarks", label: w("Osservazioni", "Remarks"), nodes: remarksPanel },
  ].filter(Boolean);
  const body = el("div", { class: "help-body", role: "tabpanel", id: "help-body", tabindex: "-1" });
  const bar = el("div", { class: "help-tabs", role: "tablist" });
  const pick = (id, focus = false) => {
    const chosen = tabs.find((entry) => entry.id === id) ?? tabs[0];
    notes?.flush();
    for (const button of bar.children) {
      const on = button.dataset.tab === chosen.id;
      button.setAttribute("aria-selected", String(on));
      button.tabIndex = on ? 0 : -1;
      if (on && focus) button.focus();
    }
    body.setAttribute("aria-labelledby", `help-tab-${chosen.id}`);
    clear(body);
    body.append(...chosen.nodes().filter(Boolean));
    body.scrollTop = 0;
  };
  for (const { id, label } of tabs)
    bar.appendChild(
      el(
        "button",
        { type: "button", role: "tab", id: `help-tab-${id}`, "data-tab": id, "aria-controls": "help-body", onClick: () => pick(id) },
        label
      )
    );
  bar.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = tabs.findIndex((entry) => entry.id === e.target.dataset.tab);
    pick(tabs[(at + step + tabs.length) % tabs.length].id, true);
  });
  dialog.append(
    el("header", { class: "help-head" }, [
      el("h2", {}, w("Come funziona", "How it works")),
      el("button", { type: "button", class: "btn", onClick: () => dialog.close() }, w("Chiudi", "Close")),
    ]),
    bar,
    body
  );
  function finish() {
    dialog.remove();
    document.querySelector("[data-help-open]")?.focus();
  }
  dialog.addEventListener("click", (e) => e.target === dialog && dialog.close()); // outside the window
  dialog.addEventListener("close", () => {
    notes?.flush();
    if (!document.querySelector("dialog.tour")) queueMicrotask(() => !dialog.open && !document.querySelector("dialog.tour") && finish());
  });
  window.addEventListener("pagehide", () => notes?.flush(), { once: true });
  document.body.appendChild(dialog);
  dialog.showModal();
  pick(tab);
  if (tab === "how") announce(w("Come funziona questa pagina", "How this page works"));
  else body.querySelector("textarea")?.focus();
}
