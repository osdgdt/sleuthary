import {
  parsePack,
  campaignFromPack,
  privateCaseUrl,
  privateCodeOfUrl,
  packCampaignId,
  PACK_FORMAT,
} from "../src/campaign/campaignPack.js";
import { lockedClueIds } from "../src/campaign/campaignModel.js";
import { buildTutorialCase } from "../src/tutorial/tutorialCase.js";
import { assert, assertEqual } from "./assert.js";

function aPack() {
  const one = buildTutorialCase().puzzle;
  const two = buildTutorialCase().puzzle;
  return {
    format: PACK_FORMAT,
    version: 1,
    key: "prova",
    title: "Una campagna",
    description: "Di prova",
    finale: {
      prompt: "E ora?",
      endings: [
        { label: "A", text: "Finale A" },
        { label: "B", text: "Finale B" },
      ],
    },
    cases: [
      { key: "uno", label: "Il primo", intro: "Si comincia.", outro: "Fatto.", puzzle: one },
      { key: "due", label: "Il secondo", puzzle: two, unlocks: { [two.clues[0].id]: "uno" } },
    ],
  };
}

export const tests = [
  {
    name: "pacchetto di campagna: un pacchetto valido si legge (anche come testo)",
    fn: () => {
      const { pack, errors } = parsePack(JSON.stringify(aPack()));
      assertEqual(errors.length, 0, errors.join(" "));
      assertEqual(pack.cases.length, 2);
    },
  },
  {
    name: "pacchetto di campagna: formato, chiavi, casi e indizi nascosti sbagliati sono rifiutati",
    fn: () => {
      assert(!parsePack("{").pack, "JSON rotto");
      assert(!parsePack({ ...aPack(), format: "altro" }).pack, "formato sbagliato");
      assert(!parsePack({ ...aPack(), key: "Con Spazi" }).pack, "chiave non valida");
      assert(!parsePack({ ...aPack(), cases: [] }).pack, "nessun caso");
      const repeated = aPack();
      repeated.cases[1].key = "uno";
      assert(!parsePack(repeated).pack, "chiave ripetuta");
      const later = aPack();
      later.cases[0].unlocks = { [later.cases[0].puzzle.clues[0].id]: "due" };
      assert(!parsePack(later).pack, "un indizio non può aspettare un caso che viene dopo");
      const missing = aPack();
      missing.cases[1].unlocks = { nessuno: "uno" };
      assert(!parsePack(missing).pack, "un indizio che non esiste");
      const broken = aPack();
      broken.cases[0].puzzle = { title: "rotto" };
      assert(!parsePack(broken).pack, "un caso non valido");
      const longPrompt = aPack();
      longPrompt.finale.prompt = "x".repeat(201);
      assert(!parsePack(longPrompt).pack, "una domanda finale troppo lunga");
      const oneEnding = aPack();
      oneEnding.finale.endings.pop();
      assert(!parsePack(oneEnding).pack, "un finale con un solo esito");
    },
  },
  {
    name: "pacchetto di campagna: la campagna è privata, punta ai casi privati e porta storia, finale e indizi nascosti",
    fn: () => {
      const { pack } = parsePack(aPack());
      const campaign = campaignFromPack(pack, { uno: "ABCD2345", due: "EFGH6789" }, null, 1000);
      assertEqual(campaign.id, packCampaignId("prova"));
      assertEqual(campaign.private, true);
      assertEqual(campaign.cases[0].puzzleUrl, privateCaseUrl("ABCD2345"));
      assertEqual(privateCodeOfUrl(campaign.cases[1].puzzleUrl), "EFGH6789");
      assertEqual(privateCodeOfUrl("https://example.com/caso.murdoku.json"), null);
      assertEqual(campaign.cases[0].intro, "Si comincia.");
      assertEqual(campaign.finale.endings[1].text, "Finale B");
      const hidden = pack.cases[1].puzzle.clues[0].id;
      assert(lockedClueIds(campaign, campaign.cases[1].id, []).has(hidden), "nascosto finché il primo caso non è risolto");
      assert(!lockedClueIds(campaign, campaign.cases[1].id, [campaign.cases[0].id]).has(hidden), "svelato dopo il primo caso");
    },
  },
  {
    name: "pacchetto di campagna: reimportare tiene gli id dei casi (e quindi i progressi) e la data di creazione",
    fn: () => {
      const { pack } = parsePack(aPack());
      const first = campaignFromPack(pack, { uno: "ABCD2345", due: "EFGH6789" }, null, 1000);
      first.cases[0].id = "case_vecchio"; // as if made by an older version
      const again = campaignFromPack(pack, { uno: "ABCD2345", due: "EFGH6789" }, first, 2000);
      assertEqual(again.cases[0].id, "case_vecchio");
      assertEqual(again.createdAt, 1000);
      assertEqual(again.updatedAt, 2000);
      assertEqual(again.cases[1].clueUnlocks[pack.cases[1].puzzle.clues[0].id], "case_vecchio");
    },
  },
  {
    name: "pacchetto di campagna: il prologo sta solo davanti, e aggiungerlo non cambia gli altri casi",
    fn: () => {
      const plain = aPack();
      const zero = { key: "prologo", label: "0. Prologo", prologue: true, puzzle: buildTutorialCase().puzzle };
      const longer = { ...aPack(), cases: [zero, ...plain.cases] };
      assertEqual(parsePack(structuredClone(longer)).errors.length, 0);
      assert(!parsePack({ ...aPack(), cases: [...aPack().cases, zero] }).pack, "il prologo in fondo");
      assert(!parsePack({ ...aPack(), cases: [{ ...zero, prologue: "sì" }, ...aPack().cases] }).pack, "prologo che non è true");
      const first = campaignFromPack(plain, { uno: "AAA", due: "BBB" }, null, 1);
      const again = campaignFromPack(longer, { prologo: "CCC", uno: "AAA", due: "BBB" }, first, 2);
      assertEqual(again.cases.map((c) => c.id).join(), `case_prologo,${first.cases.map((c) => c.id).join()}`, "gli id restano");
      assertEqual(again.cases.map((c) => !!c.prologue).join(), "true,false,false");
    },
  },
];
