// The window where the player gives the key that can write to their private repository (storage/bookStepsSync.js): what it is for,
// how to make one, and the choice of keeping their own times there too.
import { el } from "../util/dom.js";
import { t } from "../i18n/i18n.js";
import { checkKey } from "../storage/bookStepsSync.js";
import { DEFAULT_REPO, getSource, saveWriteToken } from "../storage/privateSource.js";

const NEW_KEY_URL = "https://github.com/settings/personal-access-tokens/new";

export function openKeyDialog(onChange) {
  const source = getSource();
  const repo = source?.repo ?? DEFAULT_REPO;
  const key = el("input", {
    type: "password",
    autocomplete: "off",
    spellcheck: "false",
    "aria-label": t("Chiave che può scrivere"),
    placeholder: source?.writeToken ? t("(salvata: lascia vuoto per tenerla)") : "github_pat_…",
  });
  const times = el("input", { type: "checkbox", checked: !!source?.shareTimes });
  const dialog = el("dialog", { class: "steps-key", "aria-label": t("Salvare i passaggi su GitHub") });
  const wrong = el("p", { class: "steps-key-wrong", role: "alert" });
  const done = () => (dialog.close(), onChange());
  dialog.append(
    el("h2", {}, t("Salvare i passaggi su GitHub")),
    el("p", {}, t("Serve una chiave che possa scrivere, solo per il repository {repo}. Si fa una volta sola:", { repo })),
    el("ol", {}, [
      el("li", {}, [
        el("a", { href: NEW_KEY_URL, target: "_blank", rel: "noopener noreferrer" }, t("Apri la pagina delle chiavi di GitHub")),
        t(" e dalle un nome e una scadenza."),
      ]),
      el("li", {}, t("In «Repository access» scegli «Only select repositories» e poi solo {repo}.", { repo })),
      el("li", {}, t("In «Permissions» aggiungi «Contents» e mettilo su «Read and write». Nient'altro.")),
      el("li", {}, t("Premi «Generate token», copia la chiave e incollala qui.")),
    ]),
    el("label", { class: "steps-key-field" }, [t("Chiave"), key]),
    el("label", { class: "steps-key-times" }, [times, t("Salva lì anche i miei tempi, gli aiuti e le verifiche dei casi delle raccolte")]),
    el(
      "p",
      { class: "muted" },
      t("La chiave resta in questo browser e va solo a GitHub. Chi usa questo browser può modificare quel repository.")
    ),
    wrong,
    el("div", { class: "field-row" }, [
      el(
        "button",
        {
          type: "button",
          class: "primary",
          onClick: async (e) => {
            const token = key.value.trim() || getSource()?.writeToken;
            if (!token) return key.focus();
            const save = e.currentTarget;
            save.disabled = true;
            wrong.textContent = t("Controllo la chiave…");
            try {
              await checkKey(repo, token);
            } catch (err) {
              wrong.textContent = err.message;
              save.disabled = false;
              return key.focus();
            }
            if (!dialog.isConnected) return; // closed in the meantime
            saveWriteToken(token, { shareTimes: times.checked });
            done();
          },
        },
        t("Salva")
      ),
      source?.writeToken
        ? el("button", { type: "button", class: "danger", onClick: () => (saveWriteToken(""), done()) }, t("Togli la chiave"))
        : null,
      el("button", { type: "button", onClick: () => dialog.close() }, t("Annulla")),
    ])
  );
  dialog.addEventListener("close", () => dialog.remove());
  document.body.appendChild(dialog);
  dialog.showModal();
}
