// Imports a campaign pack (campaignPack.js) for an administrator: every case becomes a private case (a new one, or a new
// version of the one made by an earlier import of the same pack: same code, so the invitations and the players' progress
// stay), the email address is invited to each of them and to the campaign, and the campaign is written as a private one.
import * as campaignStore from "./campaignStore.js";
import { campaignFromPack, packCampaignId, privateCodeOfUrl } from "./campaignPack.js";
import { savePrivateCase, grantAccess } from "../community/privateCases.js";
import { normalizeEmail } from "../community/privateCasePolicy.js";
import { t } from "../i18n/i18n.js";

// -> { campaign, invited: email | null }. `onStep(text)` says what is being done (one step per case).
export async function importPack(pack, rawEmail, { onStep = () => {} } = {}) {
  const email = rawEmail?.trim() ? normalizeEmail(rawEmail) : null;
  if (rawEmail?.trim() && !email) throw new Error(t("Indirizzo email non valido."));
  const existing = await campaignStore.getCampaign(packCampaignId(pack.key));
  const codes = {};
  for (const [i, c] of pack.cases.entries()) {
    onStep(t("Caso {v} di {n}: «{title}»…", { v: i + 1, n: pack.cases.length, title: c.label || c.puzzle.title }));
    const before = existing?.cases.find((x) => x.packKey === c.key);
    const code = await savePrivateCase(c.puzzle, before ? privateCodeOfUrl(before.puzzleUrl) : null);
    if (email) await grantAccess(code, email);
    codes[c.key] = code;
  }
  onStep(t("Salvataggio della campagna…"));
  const campaign = campaignFromPack(pack, codes, existing);
  await campaignStore.saveCampaign(campaign);
  if (email) await campaignStore.inviteToCampaign(campaign.id, email);
  return { campaign, invited: email };
}
