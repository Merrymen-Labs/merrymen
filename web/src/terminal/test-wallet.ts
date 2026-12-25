/**
 * THE SMALLEST PAGE THERE IS WITH EVERY CONTROL OF `useSpotGrant`, for wallet-renewal.test.ts to press. It is no page of
 * the app and nobody ever sees it: the promises of that test are the hook's, and they hold whatever is drawn around it.
 * What the real page says, and that its controls are as dead as these, is held in world/places/money (permission.test.ts,
 * end.test.ts, account.test.ts, consents.test.ts) and in world/logic/useSpotGrant.test.ts.
 *
 * A control is dead when the hook says so (`…Blocked`) and for no other reason: nothing here may be safer than the hook.
 */
import { createElement as h, type ChangeEvent, type ReactNode } from "react";
import { isWallTooWide } from "@merrymen/core";
import { isPrivyOwned, type SavedWallet } from "@/lib/session";
import { parseAmount } from "@/lib/parse-amount";
import { CAP_FIELDS } from "@/world/logic/grant-presets";
import { MAINNET, TESTNET, useSpotGrant } from "@/world/logic/useSpotGrant";
import { useSavedWalletRow } from "@/world/logic/useSavedWalletRow";

const FIELDS = [["perTradeUsdg", "most it can spend on one trade"], ["dailyUsdg", "most it can spend in a day"], ["maxOpsPerDay", "most trades per day"], ["expiryDays", "Renew every"], ["maxDrawdownPct", "drawdown limit"]] as const;
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const press = (word: string, onClick: () => unknown, disabled = false, more: Record<string, unknown> = {}) => h("button", { key: word, type: "button", disabled, onClick: () => void onClick(), ...more }, word);
const box = (words: string, checked: boolean, onChange: (e: ChangeEvent<HTMLInputElement>) => void, disabled = false) => h("label", { key: words }, h("input", { type: "checkbox", checked, disabled, onChange }), words);
const line = (role: string, text: ReactNode, key: string = role) => (text ? h("p", { key, role }, text) : null);

function Saved({ w }: { w: SavedWallet }) {
  const { bal, failed, showKey, setShowKey, empty } = useSavedWalletRow(w);
  return h("div", { className: "saved" }, w.smartAccount,
    h("span", { className: "sw-bal" }, failed ? "couldn't read the balance" : bal === null ? "reading the chain" : `${bal.usdg.toFixed(2)} USDG`, empty ? "nothing here" : null),
    w.ownerKey ? press(showKey ? "hide recovery key" : "show recovery key", () => setShowKey((v) => !v)) : null, showKey ? w.ownerKey : null);
}

export default function TestWallet({ onAccountChanged }: { onAccountChanged?: () => void }) {
  const g = useSpotGrant({ onAccountChanged }), { grant, status, error } = g;
  const saved = g.savedWallets.map((w) => h(Saved, { key: w.smartAccount, w })), told = [line("status", g.securityMessage, "said"), line("alert", g.securityError, "wrong")];
  if (g.phase !== "ready") return h("section", null, g.phase === "failed" ? h("div", null, "Couldn't check your agent", press("Try again", g.tryAccountAgain)) : "Checking your agent", told, saved.length ? h("div", null, "Wallets saved in this browser", saved) : null);
  const signs = grant && g.backedUp && (!g.desynced || g.replacementRequired || g.session?.hosted) && !g.switching, moves = !!grant && g.chainId !== grant.chainId;
  const wrong = error ? h("div", { key: "error", role: "alert" }, error, isWallTooWide(error) ? h("a", { href: "/settings#token" }, "the coins you added") : null) : null;
  return h("main", null,
    line("status", g.startOverNote, "over"),
    grant && !g.switching ? h("section", { id: "permission-security" }, press("Stop agent now", () => g.stopOrRevoke(false), g.stopBlocked),
      g.resignBy ? h("div", null, box("I understand revocation uses ETH", g.revokeAck, (e) => g.setRevokeAck(e.target.checked), g.stopBlocked), press("Stop & revoke on-chain", () => g.stopOrRevoke(true), g.revokeBlocked)) : null, told) : null,
    g.desynced ? h("section", { className: "desync-panel" }, "this wallet isn't active", wrong, saved, press(g.session?.hosted || g.replacementRequired ? "review and renew permission" : "re-arm this wallet", g.reArmOrReview, g.reArmBlocked)) : null,
    !grant || g.switching ? h("fieldset", { disabled: status !== null || g.previewing },
      g.switching && grant ? press(`← never mind, keep ${short(grant.smartAccount)}`, g.keepCurrentWallet) : null,
      [TESTNET, MAINNET].map((n) => press(`network ${n}`, () => g.setChainId(n), false, { className: "chain-card" })),
      g.isMainnet ? box("I understand — real funds", g.mainnetAck, (e) => g.setMainnetAck(e.target.checked)) : null,
      h("input", { className: "restore-input", type: "password", value: g.restoreKey, disabled: status !== null, onChange: g.typeRestoreKey }),
      press("check this wallet", g.checkOwnerKey, g.previewing || status !== null),
      g.preview ? h("div", { className: "restore-preview" }, g.preview.smartAccount, g.previewFunding === null ? "couldn't be read. That does not mean it is empty." : g.previewFunding.usdg > 0 ? `${g.previewFunding.usdg.toFixed(2)} USDG` : "This account is empty on this chain.") : null,
      g.preview ? h("div", { "data-restore-funding": "" }, g.restoreNetworks.length > 1 ? "both networks" : "this network", g.restoreNetworks.map((n) => ` (${n})`)) : null,
      box("I understand restore first stops the service", g.restoreRevocationAck, (e) => g.setRestoreRevocationAck(e.target.checked), status !== null),
      press(status ?? (g.createBlocked ? "real funds first" : !g.preview ? "check your owner key above first" : `Restore & arm ${short(g.preview.smartAccount)}`), g.onRestore, g.restoreBlocked), wrong) : null,
    signs ? h("section", null, `max ${grant.caps.perTradeUsdg} USDG/trade, ${grant.caps.dailyUsdg} USDG/day, breaker ${grant.caps.maxDrawdownPct}%`, h("span", null, g.funding ? `${g.funding.usdg.toFixed(2)} USDG` : null),
      h("div", { id: "resign", tabIndex: -1 }, g.renewed && !g.renewing && !error ? h("div", null, line("status", "Permission renewed"), press("Edit permissions again", g.editPermissionsAgain))
        : !g.resignBy ? (isPrivyOwned(grant) ? "Sign in as the account that owns it. There is no key to paste." : "This browser does not hold the owner key. Bring it back and paste the key in.")
        : h("div", null, h("fieldset", { disabled: g.renewing || g.securityBusy },
            FIELDS.map(([k, label]) => h("label", { key: k, className: "field" }, h("span", { className: "field-label" }, label), h("input", { type: "text", value: g.capShown(k), onChange: g.set(k), "aria-invalid": !parseAmount(g.capShown(k), CAP_FIELDS[k]).ok }))),
            grant.caps.expiryDays < 30 ? h("div", { "data-renew-monthly": "" }, press("Renew monthly (30 days)", g.chooseMonthly, g.monthlyChosen, { "aria-pressed": g.monthlyChosen })) : null,
            g.capsInputInvalid ? line("alert", g.capError || "Enter valid limits before signing.") : null,
            box(grant.chainId === MAINNET ? "Move this key to the testnet" : "Move this key to Robinhood Chain", moves, g.moveChain),
            g.chainId === MAINNET && grant.chainId !== MAINNET ? box("I understand — real funds", g.mainnetAck, (e) => g.setMainnetAck(e.target.checked)) : null,
            g.anyChange ? h("p", { className: "field-lead" }, `Signing now also changes: ${g.allChanges.join(" · ")}.`) : null,
            h("div", { "data-renewal-funding": "" }, grant.smartAccount, [grant.chainId, ...(moves ? [g.chainId] : [])].map((n) => ` (${n})`)),
            box("I authorize revoking earlier permissions", g.renewalAck, (e) => g.setRenewalAck(e.target.checked)),
            press(g.renewing ? "re-signing" : !moves ? "revoke earlier permissions & re-sign" : g.chainId === MAINNET ? "move to Robinhood Chain & re-sign" : "move to the testnet & re-sign", g.renewKey, g.renewBlocked)),
          g.renewing ? line("status", status ?? "re-signing", "now") : null, wrong)),
      press("switch to another wallet", g.switchWallet, g.stopBlocked), press("discard & start over", g.discard, g.discardBlocked)) : null);
}
