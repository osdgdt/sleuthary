// The ⚙️ window: the options of the game (util/settings.js), each one working at once. Loaded when it is opened.
import { el } from "../util/dom.js";
import { getLanguage, setLanguage, t } from "../i18n/i18n.js";
import { AIDS_CHANGED, aidsOn } from "../util/aids.js";
import { AID_SETTINGS, SETTINGS_CHANGED, readSettings, resetSettings, setSetting } from "../util/settings.js";

const groups = () => [
  {
    title: t("Aiuti"),
    options: [
      ["spotlight", t("Caselle illuminate"), t("Dove può stare la persona o portare l'indizio che scegli")],
      ["kinds", t("Illuminare un tipo di casella"), t("Toccando un ruolo, un sigillo, una stanza o un oggetto nella legenda")],
      ["freeCounts", t("Quante caselle libere"), t("Il numero accanto a ogni riga e colonna")],
      ["lineSummary", t("Chi può stare in ogni riga e colonna"), t("Le iniziali accanto alla mappa, prese dalle tue note")],
      ["rooms", t("Pannello di stanze, ruoli e sigilli")],
      ["takenLines", t("Righe e colonne già prese in ombra")],
      ["hoverLines", t("Riga e colonna sotto il mouse in evidenza")],
      ["fillNotes", t("Tasto «Metti tutte le note»")],
    ],
  },
  {
    title: t("Mosse automatiche"),
    options: [
      ["crossConflicts", t("X sulle riserve in conflitto"), t("Se riservi a una persona una casella già riservata a un'altra")],
      ["autoCross", t("X su riga e colonna"), t("Quando piazzi qualcuno")],
    ],
  },
  {
    title: t("Gioco"),
    options: [
      ["timer", t("Mostra il cronometro"), t("Il tempo si conta anche se è nascosto")],
      ["hints", t("Mostra i tasti Suggerimento e Soluzione")],
      ["hold", t("Pressione lunga"), t("Per piazzare e per riservare"), { short: t("Breve"), normal: t("Normale"), long: t("Lunga") }],
      ["clueSize", t("Grandezza degli indizi"), "", { normal: t("Normale"), large: t("Grande"), huge: t("Molto grande") }],
    ],
  },
];

function row([name, title, note, choices]) {
  const id = `setting-${name}`;
  const control = choices
    ? el(
        "select",
        { id, onChange: (e) => setSetting(name, e.target.value) },
        Object.entries(choices).map(([value, label]) => el("option", { value }, label))
      )
    : el("input", { id, type: "checkbox", role: "switch", onChange: (e) => setSetting(name, e.target.checked) });
  control.dataset.setting = name;
  return el("div", { class: "setting" }, [
    el("label", { for: id }, [el("span", { class: "setting-title" }, title), note ? el("span", { class: "setting-note" }, note) : null]),
    control,
  ]);
}

export function openSettings() {
  if (document.querySelector("dialog.settings")) return;
  const dialog = el("dialog", { class: "settings", "aria-label": t("Opzioni") });
  const off = el("p", { class: "settings-off", role: "status" });
  const paint = () => {
    const settings = readSettings();
    const aids = aidsOn();
    off.textContent = aids ? "" : t("Gli aiuti sono tutti spenti dal tasto 💡: riaccendilo per usare queste scelte.");
    for (const control of dialog.querySelectorAll("[data-setting]")) {
      const { setting } = control.dataset;
      if (control.type === "checkbox") control.checked = settings[setting];
      else control.value = settings[setting];
      control.disabled = !aids && AID_SETTINGS.includes(setting);
    }
  };
  dialog.append(
    el("header", { class: "settings-head" }, [
      el("h2", {}, t("Opzioni")),
      el("button", { type: "button", class: "btn", onClick: () => dialog.close() }, t("Chiudi")),
    ]),
    ...groups().map(({ title, options }, index) => el("section", {}, [el("h3", {}, title), index === 0 ? off : null, ...options.map(row)])),
    // (on a phone the button of the header makes room for the title of the case: styles/play.css)
    el("div", { class: "setting setting-language" }, [
      el("span", { class: "setting-title" }, t("Lingua")),
      el(
        "button",
        {
          type: "button",
          class: "btn",
          lang: getLanguage() === "it" ? "en" : "it",
          onClick: () => {
            setLanguage(getLanguage() === "it" ? "en" : "it");
            location.reload();
          },
        },
        getLanguage() === "it" ? "English" : "Italiano"
      ),
    ]),
    el("button", { type: "button", class: "btn settings-reset", onClick: resetSettings }, t("Rimetti com'era all'inizio"))
  );
  document.addEventListener(SETTINGS_CHANGED, paint);
  document.addEventListener(AIDS_CHANGED, paint);
  dialog.addEventListener("click", (e) => e.target === dialog && dialog.close()); // outside the window
  dialog.addEventListener("close", () => {
    document.removeEventListener(SETTINGS_CHANGED, paint);
    document.removeEventListener(AIDS_CHANGED, paint);
    dialog.remove();
  });
  document.body.appendChild(dialog);
  paint();
  dialog.showModal();
}
