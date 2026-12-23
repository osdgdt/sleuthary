// Imports a campaign pack (campaignPack.js) for an administrator: every case becomes a private case (a new one, or a new
// version of the one made by an earlier import of the same pack: same code, so the invitations and the players' progress
// stay), the email address is invited to each of them and to the campaign, and the campaign is written as a private one.
// The steps are campaignPack.js's importPackWith(); tools/import-campaign-pack.mjs runs the same ones from the command line.
import * as campaignStore from "./campaignStore.js";
import { importPackWith } from "./campaignPack.js";
import { savePrivateCase, grantAccess } from "../community/privateCases.js";

const store = {
  getCampaign: campaignStore.getCampaign,
  savePrivateCase,
  grantAccess,
  saveCampaign: campaignStore.saveCampaign,
  inviteToCampaign: campaignStore.inviteToCampaign,
};

// -> { campaign, invited: email | null }. `onStep(text)` says what is being done (one step per case).
export const importPack = (pack, rawEmail, options) => importPackWith(store, pack, rawEmail, options);
