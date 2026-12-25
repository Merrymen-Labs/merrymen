/**
 * SETTINGS, TELEGRAM, X, PERPS AND SOLANA RUN ON THE LIFTED LOGIC, AND THERE IS
 * ONE COPY OF IT.
 *
 * Each of these screens saves something real or signs something real. What
 * decides that was moved out of its drawing word for word; a second copy left
 * behind in a drawing would one day decide differently. So, per hook: the old
 * drawing calls it, and the sentences that decide are in the hook and no longer
 * in the drawing.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const SRC = fileURLToPath(new URL("../../", import.meta.url));
/** Comments out, so a sentence only told about never counts as one that runs. */
const code = (p: string) => readFileSync(SRC + p, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

function runsOn(user: string, hook: string, call: string, decides: string[]) {
  const name = hook.replace(/^world\/logic\/|\.tsx?$/g, "");
  const screen = code(user), logic = code(hook);
  assert.match(screen, new RegExp(`import \\{[^}]*\\} from "@/world/logic/${name}";`), `${user} imports ${name}`);
  assert.ok(screen.includes(call), `${user} calls it: ${call}`);
  for (const sentence of decides) {
    assert.ok(logic.includes(sentence), `${hook} decides it: ${sentence}`);
    assert.ok(!screen.includes(sentence), `${user} keeps no second copy: ${sentence}`);
  }
}

describe("each old drawing runs on its lifted logic", () => {
  it("the settings page on useSettingsForm", () => {
    runsOn("terminal/screens/Settings.tsx", "world/logic/useSettingsForm.ts", "= useSettingsForm({", [
      "body.liveTradingEnabled = liveTrading;",
      "view.owner !== null ? { ...body, owner: view.owner } : body",
      `method: "PUT"`,
      "saveInFlight.current",
      "const hasUnsavedChanges",
    ]);
  });

  it("the bot maker on useTelegramCreate", () => {
    runsOn("terminal/TelegramCreateBot.tsx", "world/logic/useTelegramCreate.ts", "} = useTelegramCreate(props);", [
      `"/api/telegram/create"`,
      "merrymen.telegram.create.v1:",
      "window.open(",
      "const RETRY_MAX_MS = 30_000;",
    ]);
  });

  it("the X section on useXPosting", () => {
    runsOn("terminal/XPosting.tsx", "world/logic/useXPosting.ts", "= useXPosting(props);", [
      `action: "enable"`,
      `"/api/x/connect"`,
      `"/api/x/account"`,
      "const AUTHORIZE = ",
      "Post on X as ${handle}?",
    ]);
  });

  it("the Perps desk on usePerpsDesk", () => {
    runsOn("terminal/PerpsScreen.tsx", "world/logic/usePerpsDesk.ts", "} = usePerpsDesk({ state });", [
      "submitPerpsAction(review.account, review.action)",
      `"/api/perps/activity?market=all&book=paper"`,
      `"/api/paper-reset"`,
      "status.grant?.smartAccount ?? state.account?.session.address",
    ]);
  });

  it("the Perps permission on usePerpsGrant", () => {
    runsOn("terminal/PerpsWallet.tsx", "world/logic/usePerpsGrant.ts", "} = usePerpsGrant({ offered, signer });", [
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
    runsOn("terminal/PerpsSettings.tsx", "world/logic/usePerpsSettings.ts", "} = usePerpsSettings({ offered });", [
      `method: "PUT"`,
      "body.expectedVersion = settings!.version;",
      "body.perpsEnabled = enabled;",
      "settings.owner?.toLowerCase() === owner?.toLowerCase()",
    ]);
  });

  it("what the wallet is asked to sign on Solana, on solana-permission", () => {
    runsOn("terminal/SolanaPermission.tsx", "world/logic/solana-permission.ts", "permissionExpiry(limits.expiresAtMs)", [
      "message.header.numSignerAccounts !== 1",
      "export const OWNER_MAX_PRIORITY_FEE_LAMPORTS = 1_000_000n;",
      "export const OWNER_DEFAULT_UNITS_PER_INSTRUCTION = 200_000n;",
      "terms.perTradeUsdg === limits.perTradeUsdg",
    ]);
  });

  it("the owner key's copy and the trusted vault programs on useSolanaRecovery", () => {
    runsOn("terminal/SolanaRecovery.tsx", "world/logic/useSolanaRecovery.ts", "} = useSolanaRecovery({ programId, exportKey });", [
      "NEXT_PUBLIC_MERRYMEN_SOLANA_OWNER_KEY_EXPORT",
      "if (inFlight.current || !understood) return;",
      "programId === SOLANA_VAULT_LOCAL_TEST_PROGRAM",
    ]);
  });

  it("the owner's Solana actions on useSolanaOwnerActions", () => {
    runsOn("terminal/SolanaOwnerActions.tsx", "world/logic/useSolanaOwnerActions.ts",
      "} = useSolanaOwnerActions({ available, owner, programId, api, sign, refresh, readRecord, serverTransaction, ownerWallet, recoverable, confirmationUnavailable });", [
        "checkPreparedOwnerTransaction(prepared, request, { owner, programId })",
        `stage: "submit"`,
        "if (pending?.action === action) return submit(pending);",
        "OWNER_REVIEW_SIGN_WINDOW_MS = 45_000;",
        "if (Date.now() >= shown.deadline) {",
      ]);
  });

  it("automatic trading on Solana on useSolanaAutomation", () => {
    runsOn("terminal/SolanaAutomation.tsx", "world/logic/useSolanaAutomation.ts", "} = useSolanaAutomation({ binding, api, refresh, workerOnline });", [
      `api("strategy", { strategy, revision: binding.revision })`,
      "const paced = pacedAnswer(e);",
    ]);
  });

  it("the Solana account itself on useSolanaDesk", () => {
    runsOn("terminal/SolanaScreen.tsx", "world/logic/useSolanaDesk.ts", "} = useSolanaDesk({ onSignedIn });", [
      "if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };",
      "intent: { ...intent, minOutAmount: preview.quote.minOutAmount }",
      "const REVIEW_SIGN_WINDOW_MS = 45_000;",
      "if (!pageTrustsVaultProgram(programId)) throw new Error(SOLANA_UNRELEASED_PROGRAM);",
      "if (!pending.sent && savedNothing(e)) {",
      "const cannotPlace = busy || !!receipt || !quoteFresh || mode !== binding?.requestedMode;",
    ]);
  });

  it("the choice of a language on useLanguagePicker", () => {
    runsOn("terminal/LanguagePicker.tsx", "world/logic/useLanguagePicker.ts", "} = useLanguagePicker();", [
      "setLocale(next);",
      "useEffect(() => setTag(currentLocale()), []);",
      `if (e.key === "Escape") setOpen(false);`,
    ]);
  });
});
