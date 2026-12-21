// Where a campaign case comes from: a `.murdoku.json` on the web (its URL), or a private case (`private:CODE`, see
// campaignPack.js), read from Firestore by who is invited to it. The private cases' module needs Firebase: it is loaded
// only for a private case.
import { importPuzzleFromUrl } from "../storage/importExport.js";
import { privateCodeOfUrl } from "./campaignPack.js";

export async function loadCampaignCase(puzzleUrl) {
  const code = privateCodeOfUrl(puzzleUrl);
  if (code === null) return importPuzzleFromUrl(puzzleUrl);
  const { fetchPrivateCase } = await import("../community/privateCases.js");
  return (await fetchPrivateCase(code)).puzzle;
}
