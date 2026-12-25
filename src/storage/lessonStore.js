// Which cases have already shown their lesson by themselves on this device (see player/lessonView.js): the window comes up the
// first time a case is opened, never again unless the player asks for it.
import { readJson, tryWriteJson } from "./storage.js";

const KEY = "lessonsSeen";
const nameOf = (campaignId, caseId) => `${campaignId}/${caseId}`;

export const lessonSeen = (campaignId, caseId) => readJson(KEY, {})?.[nameOf(campaignId, caseId)] === true;

export function markLessonSeen(campaignId, caseId) {
  tryWriteJson(KEY, { ...readJson(KEY, {}), [nameOf(campaignId, caseId)]: true });
}
