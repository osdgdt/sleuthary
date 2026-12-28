import "../i18n/i18n.js";
import { el, qs, clear } from "../util/dom.js";
import { wireThemeToggle } from "../util/theme.js";
import { onAuthChange, signIn, signOutUser } from "../auth/googleAuth.js";
import { loadCampaignCase } from "./caseSource.js";
import { validateSolution } from "../solver/validator.js";
import { deriveSolutionAsync } from "../solver/solverClient.js";
import { limitsFor, searchBudget } from "../solver/limits.js";
import { createCampaign, addCase, removeCase, reorderCases, touch as touchCampaign } from "./campaignModel.js";
import { createUnlockPanel } from "./unlockPanel.js";
import { createStoryPanel, createFinalePanel } from "./storyPanel.js";
import * as campaignStore from "./campaignStore.js";
import { parsePack } from "./campaignPack.js";
import { describeAuthError, renderLoginHelp } from "../auth/loginHelp.js";
import { t } from "../i18n/i18n.js";

// Shown when a linked case's declared solution isn't already valid and a
// deeper search (deriveSolutionAsync) couldn't confirm a usable one either —
// a broken case in a campaign isn't one bad puzzle among many, it's a
// sequential gate (progressStore's unlockedCaseIndex) blocking every player
// who reaches it and every case after it, so this is worth flagging before
// it goes live rather than discovering it only when a real player hits it.
const SOLUTION_STATUS_WARNINGS = {
  unsatisfiable: t("Questo caso non ha alcuna soluzione compatibile con i suoi indizi: i giocatori non potranno mai completarlo."),
  ambiguous: t("Questo caso ammette più soluzioni diverse: non è chiaro quale sia quella corretta."),
  inconclusive: t("Non riesco a stabilire con certezza se questo caso ha una soluzione univoca (troppo complesso da analizzare)."),
};

wireThemeToggle();

// Whether the signed-in user may manage campaigns (see
// campaignStore.isCampaignAdmin): null while still being looked up. A
// non-admin sees "Accesso negato" and every write attempt is rejected
// server-side regardless, so this is UX only, not the real security boundary.
let isAdmin = null;

const params = new URLSearchParams(location.search);
const campaignId = params.get("id");

const authBar = qs("#auth-bar");
const gateEl = qs("#gate");
const appEl = qs("#app");
const listViewEl = qs("#list-view");
const detailViewEl = qs("#detail-view");
const campaignListEl = qs("#campaign-list");
const newCampaignBtn = qs("#new-campaign-btn");
const titleInput = qs("#campaign-title");
const descriptionInput = qs("#campaign-description");
const detailStatus = qs("#detail-status");
const finaleEditorEl = qs("#finale-editor");
const caseListEl = qs("#case-list");
const addCaseUrlInput = qs("#add-case-url");
const addCaseBtn = qs("#add-case-btn");
const addCaseStatus = qs("#add-case-status");
const detailPrivateEl = qs("#detail-private");
const packFileInput = qs("#pack-file");
const packEmailInput = qs("#pack-email");
const packImportBtn = qs("#pack-import-btn");
const packStatus = qs("#pack-status");

let currentUserState = null;
let campaign = null;

function renderAuthBar() {
  const buttons = authBar.querySelectorAll(".theme-toggle"); // help, language, theme
  clear(authBar);
  authBar.append(...buttons);
  if (currentUserState) {
    authBar.appendChild(el("span", { class: "muted" }, currentUserState.email));
    authBar.appendChild(el("button", { onClick: () => signOutUser() }, t("Esci")));
  }
}

function renderGate() {
  clear(gateEl);
  if (!currentUserState) {
    gateEl.appendChild(el("h1", {}, t("Editor campagne")));
    gateEl.appendChild(el("p", { class: "lede" }, t("Riservato al proprietario del sito: accedi con Google per continuare.")));
    gateEl.appendChild(
      el(
        "button",
        { class: "primary", onClick: () => signIn().catch((err) => showGateError(describeAuthError(err))) },
        t("Accedi con Google")
      )
    );
    gateEl.appendChild(renderLoginHelp());
    gateEl.classList.remove("hidden");
    appEl.classList.add("hidden");
    return;
  }
  if (isAdmin === null) return; // still checking
  if (!isAdmin) {
    gateEl.appendChild(el("h1", {}, t("Accesso negato")));
    gateEl.appendChild(el("p", { class: "lede" }, t("Questo account non è autorizzato a gestire le campagne.")));
    gateEl.classList.remove("hidden");
    appEl.classList.add("hidden");
    return;
  }
  gateEl.classList.add("hidden");
  appEl.classList.remove("hidden");
}

function showGateError(message) {
  gateEl.appendChild(el("p", { class: "violation" }, message));
}

async function loadListView() {
  listViewEl.classList.remove("hidden");
  detailViewEl.classList.add("hidden");
  clear(campaignListEl);
  campaignListEl.appendChild(el("p", { class: "muted" }, t("Caricamento…")));
  let campaigns;
  try {
    campaigns = await campaignStore.listCampaigns({ all: true });
  } catch (err) {
    clear(campaignListEl);
    campaignListEl.appendChild(el("p", { class: "violation" }, t("Impossibile caricare le campagne: ") + err.message));
    return;
  }
  clear(campaignListEl);
  if (campaigns.length === 0) {
    campaignListEl.appendChild(el("p", { class: "muted" }, t("Nessuna campagna ancora. Creane una.")));
    return;
  }
  // Campaigns saved before private ones existed have no `private` field, and the players' list asks for `private: false`:
  // writing it once (as their administrator opens this page) keeps them listed.
  for (const c of campaigns.filter((x) => x.private === undefined)) campaignStore.saveCampaign(c).catch(() => {});
  for (const c of campaigns.sort((a, b) => b.updatedAt - a.updatedAt)) {
    campaignListEl.appendChild(
      el("div", { class: "saved-row" }, [
        el("div", {}, [
          el("span", { class: "title" }, c.private === true ? `🔒 ${c.title}` : c.title),
          el("span", { class: "meta" }, c.cases.length === 1 ? t("1 caso") : t("{count} casi", { count: c.cases.length })),
        ]),
        el("div", { class: "actions" }, [el("a", { href: `campaign-editor.html?id=${c.id}` }, t("Modifica"))]),
      ])
    );
  }
}

async function persistCampaign(statusEl) {
  touchCampaign(campaign);
  try {
    await campaignStore.saveCampaign(campaign);
    if (statusEl) {
      statusEl.textContent = t("Salvato.");
      statusEl.className = "muted";
    }
    return true;
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = t("Errore nel salvataggio: ") + err.message;
      statusEl.className = "violation";
    }
    return false;
  }
}

const casePuzzles = new Map(); // case id -> Promise of its puzzle (one download per case and page load)
function loadCasePuzzle(caseEntry) {
  if (!casePuzzles.has(caseEntry.id)) {
    casePuzzles.set(
      caseEntry.id,
      loadCampaignCase(caseEntry.puzzleUrl).catch((err) => {
        casePuzzles.delete(caseEntry.id);
        throw err;
      })
    );
  }
  return casePuzzles.get(caseEntry.id);
}

function renderCaseList() {
  clear(caseListEl);
  if (campaign.cases.length === 0) {
    caseListEl.appendChild(el("p", { class: "muted" }, t("Nessun caso ancora.")));
    return;
  }
  campaign.cases.forEach((c, i) => {
    const row = el("div", { class: "saved-row" }, [
      el("div", {}, [el("span", { class: "title" }, `${i + 1}. ${c.label || c.puzzleId}`), el("span", { class: "meta" }, c.puzzleUrl)]),
      el("div", { class: "actions" }, [
        el(
          "button",
          {
            disabled: i === 0 || undefined,
            onClick: () => {
              reorderCases(campaign, i, i - 1);
              renderCaseList();
              persistCampaign(detailStatus);
            },
          },
          "↑"
        ),
        el(
          "button",
          {
            disabled: i === campaign.cases.length - 1 || undefined,
            onClick: () => {
              reorderCases(campaign, i, i + 1);
              renderCaseList();
              persistCampaign(detailStatus);
            },
          },
          "↓"
        ),
        el(
          "button",
          {
            class: "danger",
            onClick: () => {
              removeCase(campaign, c.id);
              renderCaseList();
              persistCampaign(detailStatus);
            },
          },
          "🗑"
        ),
      ]),
    ]);
    const panel = createUnlockPanel({
      campaign,
      caseEntry: c,
      index: i,
      loadPuzzle: loadCasePuzzle,
      onChange: () => persistCampaign(detailStatus),
    });
    const story = createStoryPanel({ campaign, caseEntry: c, onChange: () => persistCampaign(detailStatus) });
    caseListEl.appendChild(el("div", { class: "case-block" }, [row, panel, story]));
  });
}

async function loadDetailView(id) {
  listViewEl.classList.add("hidden");
  detailViewEl.classList.remove("hidden");
  detailStatus.textContent = t("Caricamento…");
  detailStatus.className = "muted";
  try {
    campaign = await campaignStore.getCampaign(id);
  } catch (err) {
    detailStatus.textContent = t("Impossibile caricare la campagna: ") + err.message;
    detailStatus.className = "violation";
    return;
  }
  if (!campaign) {
    detailStatus.textContent = t("Campagna non trovata.");
    detailStatus.className = "violation";
    return;
  }
  titleInput.value = campaign.title;
  descriptionInput.value = campaign.description || "";
  detailStatus.textContent = "";
  renderPrivateNote();
  renderCaseList();
  clear(finaleEditorEl);
  finaleEditorEl.appendChild(createFinalePanel({ campaign, onChange: () => persistCampaign(detailStatus) }));
}

// A private campaign: who is invited, and the link to send them.
async function renderPrivateNote() {
  detailPrivateEl.classList.toggle("hidden", campaign.private !== true);
  if (campaign.private !== true) return;
  const link = new URL(`campaign.html?campaign=${campaign.id}`, location.href).href;
  let invited = [];
  try {
    invited = await campaignStore.campaignInvites(campaign.id);
  } catch {
    // the list is only informative
  }
  detailPrivateEl.textContent =
    t("🔒 Campagna privata: la aprono solo gli invitati, da questo link: {link}", { link }) +
    " " +
    (invited.length > 0 ? t("Invitati: {list}.", { list: invited.join(", ") }) : t("Nessun invitato ancora."));
}

packImportBtn.addEventListener("click", async () => {
  const file = packFileInput.files?.[0];
  if (!file) {
    packStatus.textContent = t("Scegli prima il file del pacchetto.");
    packStatus.className = "violation";
    return;
  }
  packImportBtn.disabled = true;
  try {
    const { pack, errors } = parsePack(await file.text());
    if (!pack) throw new Error(errors.join(" · "));
    packStatus.className = "info-message";
    const { importPack } = await import("./packImport.js");
    const { campaign: imported, invited } = await importPack(pack, packEmailInput.value, {
      onStep: (text) => (packStatus.textContent = text),
    });
    const link = new URL(`campaign.html?campaign=${imported.id}`, location.href).href;
    packStatus.className = "ok-message";
    packStatus.textContent = invited
      ? t("Campagna «{title}» importata e condivisa con {email}. Link da mandare: {link}", { title: imported.title, email: invited, link })
      : t("Campagna «{title}» importata (nessun invitato). Link: {link}", { title: imported.title, link });
    packFileInput.value = "";
    loadListView();
  } catch (err) {
    packStatus.textContent = t("Errore: ") + err.message;
    packStatus.className = "violation";
  } finally {
    packImportBtn.disabled = false;
  }
});

newCampaignBtn.addEventListener("click", async () => {
  newCampaignBtn.disabled = true;
  const created = createCampaign();
  try {
    await campaignStore.saveCampaign(created);
    location.href = `campaign-editor.html?id=${created.id}`;
  } catch (err) {
    alert(t("Impossibile creare la campagna: ") + err.message);
  } finally {
    newCampaignBtn.disabled = false;
  }
});

titleInput.addEventListener("change", () => {
  campaign.title = titleInput.value;
  persistCampaign(detailStatus);
});
descriptionInput.addEventListener("change", () => {
  campaign.description = descriptionInput.value;
  persistCampaign(detailStatus);
});

addCaseBtn.addEventListener("click", async () => {
  const url = addCaseUrlInput.value.trim();
  if (!url) return;
  addCaseBtn.disabled = true;
  addCaseStatus.textContent = t("Verifica del file…");
  addCaseStatus.className = "info-message";
  try {
    const puzzle = await loadCampaignCase(url);

    addCaseStatus.textContent = t("Controllo della soluzione…");
    addCaseStatus.className = "info-message";
    let solutionStatus = "unique";
    if (!validateSolution(puzzle).valid) {
      solutionStatus = (await deriveSolutionAsync(puzzle, searchBudget(limitsFor(puzzle).campaign))).status;
    }
    if (solutionStatus !== "unique") {
      const ok = confirm(t("{v} Aggiungerlo comunque alla campagna?", { v: SOLUTION_STATUS_WARNINGS[solutionStatus] }));
      if (!ok) {
        addCaseStatus.textContent = "";
        return;
      }
    }

    addCase(campaign, { puzzleId: puzzle.id, puzzleUrl: url, label: puzzle.title });
    const saved = await persistCampaign(null);
    renderCaseList();
    if (saved) {
      addCaseUrlInput.value = "";
      addCaseStatus.textContent = t("Caso aggiunto.");
      addCaseStatus.className = "ok-message";
    } else {
      addCaseStatus.textContent = t("Caso aggiunto localmente ma il salvataggio è fallito. Riprova.");
      addCaseStatus.className = "violation";
    }
  } catch (err) {
    addCaseStatus.textContent = t("Errore: ") + err.message;
    addCaseStatus.className = "violation";
  } finally {
    addCaseBtn.disabled = false;
  }
});

onAuthChange(async (user) => {
  currentUserState = user;
  isAdmin = user ? null : false;
  renderAuthBar();
  renderGate();
  if (!user) return;
  const admin = await campaignStore.isCampaignAdmin(user.uid);
  if (currentUserState?.uid !== user.uid) return; // signed out / switched meanwhile
  isAdmin = admin;
  renderGate();
  if (admin) {
    if (campaignId) loadDetailView(campaignId);
    else loadListView();
  }
});
