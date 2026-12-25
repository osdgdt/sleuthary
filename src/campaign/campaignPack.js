// A campaign pack: a whole campaign in one file (`*.campaign.json`), built offline by tools/make-campaign.mjs and imported
// by an administrator in the campaign editor. The import puts every case among the PRIVATE cases (src/community/privateCases.js),
// invites one email address to them and to the campaign, and writes the campaign itself as a private one. Nothing of a pack
// is ever part of the site: the cases and their story are read only by who is invited.
//
//   { format: "sleuthary-campaign-pack", version: 1, key, title, description?, finale?,
//     cases: [{ key, label, prologue?, intro?, outro?, unlocks?: { [clueId]: caseKey }, puzzle }] }
//
// `prologue: true` (the first case only): it teaches the rules, step by step; it is always open and opens nothing.
//
// `key` (the campaign's and each case's) is the author's own stable name: importing the same pack again updates the same
// campaign and the same private cases instead of making new ones. No Firebase here, so the tests and the builder use it too.
import { migratePuzzle } from "../model/migrations.js";
import { validatePuzzleShape } from "../model/puzzle.js";
import { validateCampaignShape, finaleShapeOk, STORY_TEXT_MAX, CAMPAIGN_SCHEMA_VERSION } from "./campaignModel.js";
import { PRIVATE_MAX_CHARS, privatePuzzleId, normalizeEmail } from "../community/privateCasePolicy.js";
import { t } from "../i18n/i18n.js";

export const PACK_FORMAT = "sleuthary-campaign-pack";
export const PACK_VERSION = 1;
export const PACK_MAX_CASES = 30;
const KEY = /^[a-z0-9][a-z0-9-]{0,39}$/;

// A campaign's `puzzleUrl` that points at a private case instead of a file on the web.
export const PRIVATE_URL_PREFIX = "private:";
export const privateCaseUrl = (code) => `${PRIVATE_URL_PREFIX}${code}`;
export const privateCodeOfUrl = (url) =>
  typeof url === "string" && url.startsWith(PRIVATE_URL_PREFIX) ? url.slice(PRIVATE_URL_PREFIX.length) : null;

// The id the campaign gets from its pack: the same pack always lands on the same campaign.
export const packCampaignId = (key) => `pack_${key}`;

// -> { pack, errors }: the pack, read and checked (its puzzles migrated), or the reasons it is refused.
export function parsePack(text) {
  let data;
  try {
    data = typeof text === "string" ? JSON.parse(text) : text;
  } catch {
    return { pack: null, errors: [t("Il file non è un JSON valido.")] };
  }
  const errors = [];
  if (!data || data.format !== PACK_FORMAT) return { pack: null, errors: [t("Il file non è un pacchetto di campagna.")] };
  if (data.version !== PACK_VERSION) errors.push(t("Versione del pacchetto non supportata: {v}.", { v: String(data.version) }));
  if (typeof data.key !== "string" || !KEY.test(data.key)) errors.push(t("Il pacchetto non ha una chiave valida."));
  if (typeof data.title !== "string" || !data.title.trim()) errors.push(t("Manca il titolo della campagna."));
  if (!Array.isArray(data.cases) || data.cases.length === 0 || data.cases.length > PACK_MAX_CASES)
    errors.push(t("Il pacchetto deve avere da 1 a {n} casi.", { n: PACK_MAX_CASES }));
  if (data.finale !== undefined && !finaleShapeOk(data.finale)) errors.push(t("Il finale della campagna non è valido."));
  if (errors.length > 0) return { pack: null, errors };

  const keys = new Set();
  data.cases.forEach((c, i) => {
    const where = t("Caso {v}", { v: i + 1 });
    if (!c || typeof c.key !== "string" || !KEY.test(c.key) || keys.has(c.key))
      errors.push(`${where}: ${t("chiave mancante o ripetuta.")}`);
    keys.add(c?.key);
    if (c?.prologue !== undefined && (c.prologue !== true || i > 0))
      errors.push(`${where}: ${t("il prologo può essere solo il primo caso.")}`);
    for (const field of ["intro", "outro"]) {
      if (c?.[field] !== undefined && (typeof c[field] !== "string" || c[field].length > STORY_TEXT_MAX))
        errors.push(`${where}: ${t("il testo della storia non è valido.")}`);
    }
    const puzzle = c?.puzzle;
    if (!puzzle || typeof puzzle !== "object") {
      errors.push(`${where}: ${t("manca il caso.")}`);
      return;
    }
    migratePuzzle(puzzle);
    const shape = validatePuzzleShape(puzzle);
    if (!shape.valid) errors.push(`${where}: ${shape.errors.join(" ")}`);
    if (JSON.stringify(puzzle).length > PRIVATE_MAX_CHARS) errors.push(`${where}: ${t("il caso è troppo grande.")}`);
  });
  // Clues revealed by an earlier case: the clue must exist and the case must come before.
  data.cases.forEach((c, i) => {
    for (const [clueId, byKey] of Object.entries(c.unlocks ?? {})) {
      const by = data.cases.findIndex((x) => x.key === byKey);
      if (!c.puzzle?.clues?.some((k) => k.id === clueId) || by === -1 || by >= i)
        errors.push(t("Caso {v}: l'indizio nascosto {id} non è valido.", { v: i + 1, id: clueId }));
    }
  });
  return errors.length > 0 ? { pack: null, errors } : { pack: data, errors: [] };
}

// The campaign a pack makes, once its cases have their private codes (`codes`: case key -> code). `existing` is the
// campaign already imported from the same pack, if any: its case ids stay, so the players' progress does too.
export function campaignFromPack(pack, codes, existing = null, now = Date.now()) {
  const idOf = (key) => existing?.cases.find((c) => c.packKey === key)?.id ?? `case_${key}`;
  const cases = pack.cases.map((c) => {
    const entry = {
      id: idOf(c.key),
      packKey: c.key,
      puzzleId: privatePuzzleId(codes[c.key]),
      puzzleUrl: privateCaseUrl(codes[c.key]),
      label: c.label || c.puzzle.title,
    };
    if (c.prologue) entry.prologue = true;
    if (c.intro?.trim()) entry.intro = c.intro.trim();
    if (c.outro?.trim()) entry.outro = c.outro.trim();
    const unlocks = Object.fromEntries(Object.entries(c.unlocks ?? {}).map(([clueId, byKey]) => [clueId, idOf(byKey)]));
    if (Object.keys(unlocks).length > 0) entry.clueUnlocks = unlocks;
    return entry;
  });
  const campaign = {
    schemaVersion: CAMPAIGN_SCHEMA_VERSION,
    id: packCampaignId(pack.key),
    title: pack.title.trim(),
    description: (pack.description ?? "").trim(),
    private: true,
    cases,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  if (pack.finale) campaign.finale = pack.finale;
  const { valid, errors } = validateCampaignShape(campaign);
  if (!valid) throw new Error(errors.join(" "));
  return campaign;
}

// The import itself, whatever writes it: the campaign editor (src/campaign/packImport.js, the page's Firestore) and
// tools/import-campaign-pack.mjs (firebase-admin) give their own `store`, so both write exactly the same documents.
//   store: { getCampaign(id), savePrivateCase(puzzle, existingCode | null) -> code, grantAccess(code, email),
//            saveCampaign(campaign), inviteToCampaign(campaignId, email) }
// -> { campaign, invited: email | null }. `onStep(text)` says what is being done (one step per case).
export async function importPackWith(store, pack, rawEmail, { onStep = () => {} } = {}) {
  const email = rawEmail?.trim() ? normalizeEmail(rawEmail) : null;
  if (rawEmail?.trim() && !email) throw new Error(t("Indirizzo email non valido."));
  const existing = await store.getCampaign(packCampaignId(pack.key));
  const codes = {};
  for (const [i, c] of pack.cases.entries()) {
    onStep(t("Caso {v} di {n}: «{title}»…", { v: i + 1, n: pack.cases.length, title: c.label || c.puzzle.title }));
    const before = existing?.cases.find((x) => x.packKey === c.key);
    const code = await store.savePrivateCase(c.puzzle, before ? privateCodeOfUrl(before.puzzleUrl) : null);
    if (email) await store.grantAccess(code, email);
    codes[c.key] = code;
  }
  onStep(t("Salvataggio della campagna…"));
  const campaign = campaignFromPack(pack, codes, existing);
  await store.saveCampaign(campaign);
  if (email) await store.inviteToCampaign(campaign.id, email);
  return { campaign, invited: email };
}
