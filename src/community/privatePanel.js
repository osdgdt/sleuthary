// The "Private cases" part of the administrators' page: load case files, invite people by email, copy the link to send.
import { el, clear } from "../util/dom.js";
import { t } from "../i18n/i18n.js";
import { describeReason } from "./messages.js";
import { normalizeEmail, parseCaseFile } from "./privateCasePolicy.js";
import * as api from "./privateCases.js";

export function createPrivatePanel(root, say) {
  const status = el("p", { class: "community-status", role: "status", "aria-live": "polite", "data-key": "private-status" });
  const list = el("ul", { class: "case-grid mod-list", "data-key": "private-list" });
  const files = el("input", {
    type: "file",
    accept: ".json,application/json",
    multiple: "",
    "data-key": "private-files",
    id: "private-files",
  });
  const removeAll = el("button", { type: "button", class: "danger", "data-key": "private-delete-all" }, t("Cancella tutti i casi"));
  removeAll.hidden = true;
  const section = el("section", { class: "private-cases", "data-key": "private-cases" }, [
    el("h2", {}, t("Casi privati")),
    el("p", { class: "muted" }, t("Non compaiono nella community. Li apri tu e chi inviti con la sua email di Google.")),
    el("p", {}, [el("label", { for: "private-files" }, t("Carica i file dei casi (.json):")), " ", files]),
    status,
    el("p", {}, [removeAll]),
    list,
  ]);
  section.hidden = true;
  root.append(section);
  let cases = [];

  const fail = (error) => say(describeReason(error?.reason ?? "network", error?.details), true);
  const linkOf = (code) => new URL(`player.html?p=${code}`, location.href).href;

  function renderCase(item) {
    const email = el("input", {
      type: "email",
      autocomplete: "off",
      "aria-label": t("Email di chi invitare"),
      placeholder: "nome@gmail.com",
      "data-key": "private-email",
    });
    const invite = async () => {
      const address = normalizeEmail(email.value);
      if (!address) return say(t("L'indirizzo email non è valido."), true);
      try {
        await api.grantAccess(item.code, address);
        say(t("{email} ora può aprire «{title}».", { email: address, title: item.title }));
        await load();
      } catch (error) {
        fail(error);
      }
    };
    const revoke = async (address) => {
      try {
        await api.revokeAccess(item.code, address);
        say(t("Accesso tolto a {email}.", { email: address }));
        await load();
      } catch (error) {
        fail(error);
      }
    };
    const remove = async () => {
      if (!confirm(t("Eliminare il caso privato «{title}»? Il link smette di funzionare.", { title: item.title }))) return;
      try {
        await api.deletePrivateCase(item.code, item.emails);
        await load();
      } catch (error) {
        fail(error);
      }
    };
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(linkOf(item.code));
        say(t("Link copiato."));
      } catch {
        say(linkOf(item.code));
      }
    };
    return el("li", { class: "case-card", "data-code": item.code }, [
      el("div", { class: "case-card-body" }, [
        el("h3", { class: "case-title" }, item.title || t("(senza titolo)")),
        el("div", { class: "case-actions" }, [
          el("a", { class: "button-link", href: `player.html?p=${item.code}`, "data-key": "private-open" }, t("Apri il caso")),
          el("button", { type: "button", "data-key": "private-copy", onClick: copy }, t("Copia il link")),
          el("button", { type: "button", class: "danger", "data-key": "private-delete", onClick: remove }, t("Elimina")),
        ]),
        el("p", { class: "muted" }, item.emails.length ? t("Può aprirlo:") : t("Per ora solo tu.")),
        el(
          "ul",
          { "data-key": "private-emails" },
          item.emails.map((address) =>
            el("li", {}, [
              `${address} `,
              el("button", { type: "button", "data-key": "private-revoke", onClick: () => revoke(address) }, t("Togli")),
            ])
          )
        ),
        el("div", { class: "case-actions" }, [
          email,
          el("button", { type: "button", "data-key": "private-invite", onClick: invite }, t("Dai accesso")),
        ]),
      ]),
    ]);
  }

  async function load() {
    status.textContent = t("Sto caricando…");
    try {
      cases = await api.listPrivateCases();
      clear(list);
      for (const item of cases) list.appendChild(renderCase(item));
      removeAll.hidden = cases.length === 0;
      status.textContent = cases.length === 0 ? t("Nessun caso privato.") : "";
    } catch (error) {
      status.textContent = "";
      fail(error);
    }
  }

  // One by one, so that a failure in the middle leaves the list telling what is still there.
  removeAll.addEventListener("click", async () => {
    if (!confirm(t("Cancellare tutti i {n} casi privati? I link smettono di funzionare e gli inviti si perdono.", { n: cases.length })))
      return;
    removeAll.disabled = true;
    let done = 0;
    try {
      for (const item of cases) {
        await api.deletePrivateCase(item.code, item.emails);
        done++;
      }
      say(t("Casi cancellati: {n}", { n: done }));
    } catch (error) {
      fail(error);
    }
    removeAll.disabled = false;
    await load();
  });

  // A file whose title is already there is a new version of that case (the link and the invitations stay).
  files.addEventListener("change", async () => {
    const bad = [];
    let done = 0;
    for (const file of files.files) {
      const puzzle = parseCaseFile(await file.text());
      if (!puzzle) {
        bad.push(file.name);
        continue;
      }
      try {
        const known = cases.find((c) => c.title === puzzle.title);
        const code = await api.savePrivateCase(puzzle, known?.code);
        if (!known) cases.push({ code, title: puzzle.title, emails: [] });
        done++;
      } catch (error) {
        fail(error);
        break;
      }
    }
    files.value = "";
    if (bad.length) say(t("Non sono casi validi: {files}", { files: bad.join(", ") }), true);
    else say(t("Casi caricati: {n}", { n: done }));
    await load();
  });

  return {
    show() {
      section.hidden = false;
      load();
    },
    hide() {
      section.hidden = true;
      removeAll.hidden = true;
      clear(list);
    },
  };
}
