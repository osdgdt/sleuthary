// Opening a private case: `player.html?p=ABCD2345`. Who opens it must be signed in with an invited email address (or be
// an administrator); once opened it is saved in this browser like any other case.
import * as store from "../storage/puzzleStore.js";
import { isCaseCode, normalizeCode } from "../community/casePolicy.js";
import { privatePuzzleId } from "../community/privateCasePolicy.js";
import { describeReason } from "../community/messages.js";
import { t } from "../i18n/i18n.js";

// -> { puzzleId } or { error, action?: { label, run } }. `run` must be called from a click (the sign-in is a window).
export async function openPrivateCode(raw) {
  const code = normalizeCode(raw);
  if (!isCaseCode(code)) return { error: describeReason("bad-code") };
  const puzzleId = privatePuzzleId(code);
  if (store.get(puzzleId)) return { puzzleId };
  try {
    const auth = await import("../auth/googleAuth.js");
    const user = await new Promise((resolve) => {
      let stop = null;
      stop = auth.onAuthChange((next) => {
        queueMicrotask(() => stop?.());
        resolve(next);
      });
    });
    const signIn = (label) => ({
      label,
      run: async () => {
        await auth.signIn();
        location.reload();
      },
    });
    if (!user) return { error: t("Questo caso è privato: per aprirlo accedi con Google."), action: signIn(t("Accedi con Google")) };
    try {
      const { fetchPrivateCase } = await import("../community/privateCases.js");
      const { puzzle } = await fetchPrivateCase(code);
      puzzle.completed = false;
      puzzle.bestTimeSeconds = null;
      puzzle.updatedAt = Date.now();
      store.save(puzzle);
      return { puzzleId };
    } catch (err) {
      if (err?.reason !== "not-available") throw err;
      return {
        error: t("L'account {email} non ha accesso a questo caso: chiedi a chi te l'ha mandato di aggiungerlo.", { email: user.email }),
        action: {
          label: t("Usa un altro account"),
          run: async () => {
            await auth.signOutUser();
            await auth.signIn();
            location.reload();
          },
        },
      };
    }
  } catch (err) {
    return { error: describeReason(err?.reason ?? "network", err?.details) };
  }
}
