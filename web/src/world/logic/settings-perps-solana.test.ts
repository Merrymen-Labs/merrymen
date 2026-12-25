/**
 * SETTINGS, TELEGRAM, X, PERPS AND SOLANA: WHAT DECIDES STANDS ONCE.
 *
 * Each of these pages saves something real or signs something real. What
 * decides that was moved out of the drawings word for word; a second copy left
 * behind in a drawing would one day decide differently. So, per hook: at least
 * one page calls it, the sentences that decide are in it, and they are in no
 * drawing of the world, not even in one that has nothing to do with it.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const SRC = fileURLToPath(new URL("../../", import.meta.url));
/** Comments out, so a sentence only told about never counts as one that runs. */
const code = (p: string) => readFileSync(SRC + p, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
/** Everything that is drawn: the places, the frame and the parts they are made of. */
const DRAWN = new Map(["world/places", "world/frame", "world/kit"].flatMap((dir) => readdirSync(SRC + dir, { recursive: true, encoding: "utf8" })
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|stand-in/.test(f)).map((f) => [`${dir}/${f}`, code(`${dir}/${f}`)] as const)));

/** `unsaid`: what a page that calls the hook leaves to it, though another page may do the same for something else. */
function runsOn(hook: string, call: string, decides: string[], unsaid: string[] = []) {
  const name = hook.replace(/^world\/logic\/|\.tsx?$/g, ""), logic = code(hook), from = new RegExp(`from "[^"]*logic/${name}";`);
  const pages = [...DRAWN].filter(([, page]) => from.test(page) && page.includes(call)).map(([file]) => file);
  assert.ok(pages.length > 0, `no page calls ${call} of ${hook}`);
  for (const sentence of unsaid) {
    assert.ok(logic.includes(sentence), `${hook} does it: ${sentence}`);
    for (const page of pages) assert.ok(!DRAWN.get(page)!.includes(sentence), `${page} does it itself: ${sentence}`);
  }
  for (const sentence of decides) {
    assert.ok(logic.includes(sentence), `${hook} decides it: ${sentence}`);
    assert.deepEqual([...DRAWN].filter(([, page]) => page.includes(sentence)).map(([file]) => file), [], `a second copy of: ${sentence}`);
  }
}

describe("the pages run on the one logic", () => {
  it("the settings page on useSettingsForm", () => {
    runsOn("world/logic/useSettingsForm.ts", "useSettingsForm(", [
      "body.liveTradingEnabled = liveTrading;",
      "view.owner !== null ? { ...body, owner: view.owner } : body",
      "saveInFlight.current",
      "const hasUnsavedChanges",
    ], [`method: "PUT"`]);
  });

  it("the bot maker on useTelegramCreate", () => {
    runsOn("world/logic/useTelegramCreate.ts", "useTelegramCreate(", [
      `"/api/telegram/create"`,
      "merrymen.telegram.create.v1:",
      "window.open(",
      "const RETRY_MAX_MS = 30_000;",
    ]);
  });

  it("the X section on useXPosting", () => {
    runsOn("world/logic/useXPosting.ts", "useXPosting(", [
      `action: "enable"`,
      `"/api/x/connect"`,
      `"/api/x/account"`,
      "const AUTHORIZE = ",
      "Post on X as ${handle}?",
    ]);
  });

  it("the Perps desk on usePerpsDesk", () => {
    runsOn("world/logic/usePerpsDesk.ts", "usePerpsDesk(", [
      "submitPerpsAction(review.account, review.action)",
      `"/api/perps/activity?market=all&book=paper"`,
      `"/api/paper-reset"`,
      "status.grant?.smartAccount ?? state.account?.session.address",
    ]);
  });

  it("the Perps permission on usePerpsGrant", () => {
    runsOn("world/logic/usePerpsGrant.ts", "usePerpsGrant(", [
      "createPrivyOwnedWallet(",
      "stopAgentForReplacement(",
      "revokeFromBrowser(",
      "saveRecoveryGrant(saved); markPermissionForReplacement(saved);",
      "retryGrantHandoff(",
      "needsPermissionReplacement(",
      "const DEFAULT_CAPS",
    ]);
  });

  it("the Perps settings on usePerpsSettings", () => {
    runsOn("world/logic/usePerpsSettings.ts", "usePerpsSettings(", [
      "body.expectedVersion = settings!.version;",
      "body.perpsEnabled = enabled;",
      "settings.owner?.toLowerCase() === owner?.toLowerCase()",
    ], [`method: "PUT"`]);
  });

  it("what the wallet is asked to sign on Solana, on solana-permission", () => {
    runsOn("world/logic/solana-permission.ts", "permissionExpiry(", [
      "message.header.numSignerAccounts !== 1",
      "export const OWNER_MAX_PRIORITY_FEE_LAMPORTS = 1_000_000n;",
      "export const OWNER_DEFAULT_UNITS_PER_INSTRUCTION = 200_000n;",
      "terms.perTradeUsdg === limits.perTradeUsdg",
    ]);
  });

  it("the owner key's copy and the trusted vault programs on useSolanaRecovery", () => {
    runsOn("world/logic/useSolanaRecovery.ts", "useSolanaRecovery(", [
      "NEXT_PUBLIC_MERRYMEN_SOLANA_OWNER_KEY_EXPORT",
      "if (inFlight.current || !understood) return;",
      "programId === SOLANA_VAULT_LOCAL_TEST_PROGRAM",
    ]);
  });

  it("the owner's Solana actions on useSolanaOwnerActions", () => {
    runsOn("world/logic/useSolanaOwnerActions.ts", "useSolanaOwnerActions(", [
        "checkPreparedOwnerTransaction(prepared, request, { owner, programId })",
        `stage: "submit"`,
        "if (pending?.action === action) return submit(pending);",
        "OWNER_REVIEW_SIGN_WINDOW_MS = 45_000;",
        "if (Date.now() >= shown.deadline) {",
      ]);
  });

  it("automatic trading on Solana on useSolanaAutomation", () => {
    runsOn("world/logic/useSolanaAutomation.ts", "useSolanaAutomation(", [
      `api("strategy", { strategy, revision: binding.revision })`,
      "const paced = pacedAnswer(e);",
    ]);
  });

  it("the Solana account itself on useSolanaDesk", () => {
    runsOn("world/logic/useSolanaDesk.ts", "useSolanaDesk(", [
      "if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };",
      "intent: { ...intent, minOutAmount: preview.quote.minOutAmount }",
      "const REVIEW_SIGN_WINDOW_MS = 45_000;",
      "if (!pageTrustsVaultProgram(programId)) throw new Error(SOLANA_UNRELEASED_PROGRAM);",
      "if (!pending.sent && savedNothing(e)) {",
      "const cannotPlace = busy || !!receipt || !quoteFresh || mode !== binding?.requestedMode;",
    ]);
  });

  it("the choice of a language on useLanguagePicker", () => {
    runsOn("world/logic/useLanguagePicker.ts", "useLanguagePicker(", [
      "setLocale(next);",
      "useEffect(() => setTag(currentLocale()), []);",
      `if (e.key === "Escape") setOpen(false);`,
    ]);
  });
});
