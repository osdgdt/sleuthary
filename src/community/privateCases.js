// The page's door to the private cases (firestore.rules, "Private cases"). Unlike the shared cases there are no Cloud
// Functions here: only the administrators write, and the rules say so. Needs Firebase, loaded only by who uses it.
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js";
import { firebaseApp } from "../firebaseConfig.js";
import { generateCode, isCaseCode } from "./casePolicy.js";
import { parseCaseFile, privatePuzzleId } from "./privateCasePolicy.js";
import { CommunityError, toCommunityError } from "./errors.js";

const db = getFirestore(firebaseApp);
const guard = async (work) => {
  try {
    return await work();
  } catch (error) {
    throw toCommunityError(error);
  }
};
const randomInt = (max) => crypto.getRandomValues(new Uint32Array(1))[0] % max;

// -> { code, puzzle }: the case, as the player saves it. Refused (not-available) to anybody who is not invited.
export const fetchPrivateCase = (code) =>
  guard(async () => {
    if (!isCaseCode(code)) throw new CommunityError("no-such-case");
    const snap = await getDoc(doc(db, "privateCases", code));
    if (!snap.exists()) throw new CommunityError("no-such-case");
    const puzzle = parseCaseFile(snap.data().json);
    if (!puzzle) throw new CommunityError("bad-body");
    puzzle.id = privatePuzzleId(code);
    return { code, puzzle };
  });

// ---- the administrators' ----------------------------------------------------------------------------------------------
// -> [{ code, title, emails }], by title
export const listPrivateCases = () =>
  guard(async () => {
    const snap = await getDocs(collection(db, "privateCases"));
    const cases = await Promise.all(
      snap.docs.map(async (d) => {
        const access = await getDocs(collection(db, "privateCases", d.id, "access"));
        return { code: d.id, title: String(d.data().title ?? ""), emails: access.docs.map((a) => a.id).sort() };
      })
    );
    return cases.sort((a, b) => a.title.localeCompare(b.title));
  });

// A new case, or (with `code`) a new version of one: its code and who is invited stay.
export const savePrivateCase = (puzzle, existing = null) =>
  guard(async () => {
    const code = existing ?? generateCode(randomInt);
    const ref = doc(db, "privateCases", code);
    const before = existing ? await getDoc(ref) : null;
    await setDoc(ref, {
      title: String(puzzle.title ?? "").slice(0, 200),
      json: JSON.stringify(puzzle),
      createdAt: before?.data()?.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return code;
  });

export const grantAccess = (code, email) =>
  guard(() => setDoc(doc(db, "privateCases", code, "access", email), { addedAt: serverTimestamp() }));
export const revokeAccess = (code, email) => guard(() => deleteDoc(doc(db, "privateCases", code, "access", email)));

// The invitations first: a document's subcollections do not go with it.
export const deletePrivateCase = (code, emails) =>
  guard(async () => {
    for (const email of emails) await deleteDoc(doc(db, "privateCases", code, "access", email));
    await deleteDoc(doc(db, "privateCases", code));
  });
