import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  query,
  where,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";
import { firebaseApp } from "../firebaseConfig.js";
import { validateCampaignShape } from "./campaignModel.js";

const db = getFirestore(firebaseApp);

// A campaign is public (`private: false`: every signed-in user lists and plays it) or private (`private: true`: only the
// administrators and the email addresses in `campaigns/{id}/access` open it, from its link; nobody else even lists it).
// See firestore.rules. Only the administrators' writes are accepted — a non-owner's saveCampaign() rejects with a
// Firestore "permission-denied" error, which callers surface to the UI as-is.
//
// `all` (administrators only): every campaign, the private ones and the old ones saved before the field existed too.
export async function listCampaigns({ all = false } = {}) {
  const ref = collection(db, "campaigns");
  const snap = await getDocs(all ? ref : query(ref, where("private", "==", false)));
  return snap.docs.map((d) => d.data());
}

// The site's original owner. firestore.rules keeps this uid as a permanent
// bootstrap admin so a misconfigured `admins` collection can never lock the
// owner out; everyone else is an admin only if an `admins/{uid}` document
// exists (created by hand in the Firebase console — rules forbid client writes).
export const BOOTSTRAP_OWNER_UID = "say3jOf6WkaXDmjyn3kmAKNYbCh1";

// UX gate for the campaign editor only — the real boundary is firestore.rules,
// which re-checks the same condition on every write.
export async function isCampaignAdmin(uid) {
  if (!uid) return false;
  if (uid === BOOTSTRAP_OWNER_UID) return true;
  try {
    return (await getDoc(doc(db, "admins", uid))).exists();
  } catch {
    return false;
  }
}

export async function getCampaign(id) {
  const snap = await getDoc(doc(db, "campaigns", id));
  return snap.exists() ? snap.data() : null;
}

// A campaign without the field (saved before private campaigns existed) is public: it is written with `private: false`,
// so that the players' list (which asks for exactly that) finds it.
export async function saveCampaign(campaign) {
  if (campaign.private !== true) campaign.private = false;
  const { valid, errors } = validateCampaignShape(campaign);
  if (!valid) throw new Error(errors.join(" "));
  await setDoc(doc(db, "campaigns", campaign.id), campaign);
}

// Who may open a private campaign (administrators only).
export const inviteToCampaign = (campaignId, email) =>
  setDoc(doc(db, "campaigns", campaignId, "access", email), { addedAt: serverTimestamp() });
export async function campaignInvites(campaignId) {
  const snap = await getDocs(collection(db, "campaigns", campaignId, "access"));
  return snap.docs.map((d) => d.id).sort();
}
