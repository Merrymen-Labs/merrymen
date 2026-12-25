/**
 * THE SMALLEST PAGE THERE IS WITH EVERY CONTROL OF THE FOUR SOLANA HOOKS (`useSolanaDesk`, `useSolanaOwnerActions`,
 * `useSolanaAutomation`, `useSolanaRecovery`), for SolanaScreen.test.ts to press. It is no page of the app and nobody ever
 * sees it: the promises of that test are the hooks', and they hold whatever is drawn around them. What the real pages say,
 * and that their controls are as dead as these, is held in world/places/money/huts/solana (states.test.ts, real.test.ts).
 *
 * A control is dead when a hook says so (`cannot…`, `…Held`) and for no other reason: nothing here may be safer than the
 * hook. Beside its own sentences this prints only what a hook holds, each with its name and a colon in front.
 */
import { createElement as h, type ReactNode } from "react";
import { SOLANA_USDG_MINT } from "../../../packages/core/src/ids";
import type { SolanaPaperLimits } from "../../../packages/core/src/solana";
import { displaySolanaAmount as display } from "@/lib/solana-amounts";
import { SOLANA_OTHER_SIGN_IN, solanaAccountLoginText } from "@/lib/solana-sign-in";
import { secondsUntil } from "@/world/logic/solana-permission";
import { useSolanaAutomation } from "@/world/logic/useSolanaAutomation";
import { LOGIN_NAMES, QUICK_SHARES, SETUP_LABELS, useSolanaDesk, WSOL, type SolanaDesk } from "@/world/logic/useSolanaDesk";
import { ACTION_NAMES, reviewedEffect, useSolanaOwnerActions } from "@/world/logic/useSolanaOwnerActions";
import { useSolanaRecovery } from "@/world/logic/useSolanaRecovery";

const press = (word: string, onClick: () => unknown, disabled = false) => h("button", { key: word, type: "button", disabled, onClick: () => void onClick() }, word);
const input = (label: string, value: string, set: (text: string) => void, disabled = false) => h("label", { key: label }, label, h("input", { value, disabled, onChange: (e: { target: HTMLInputElement }) => set(e.target.value) }));
const tick = (label: string, checked: boolean, onChange: (on: boolean) => void, type = "checkbox", disabled = false) => h("label", { key: label }, h("input", { type, checked, disabled, onChange: (e: { target: HTMLInputElement }) => onChange(e.target.checked) }), label);
/** What a hook says itself: what went wrong, and what only waits. */
const told = (d: { error: string; notice: string }) => [d.error ? h("p", { key: "error", role: "alert" }, d.error) : null, d.notice ? h("p", { key: "notice", role: "status", className: "notice" }, d.notice) : null];
/** What a hook holds: its name, a colon, and the thing itself. */
const holds = (name: string, value: ReactNode) => (value === null || value === undefined || value === false ? null : h("p", { key: name, "data-holds": name }, `${name}: `, value));
const coin = (mint: string) => (mint === SOLANA_USDG_MINT ? "USDG" : "wrapped SOL"), of = (raw: string, mint: string) => `${display(raw, mint === SOLANA_USDG_MINT ? 6 : 9)} ${coin(mint)}`;

/** The limits a hook holds, one figure after the other. */
const bounds = (l: SolanaPaperLimits) => `${display(l.perTradeUsdg)} USDG a trade · ${display(l.dailyUsdg)} USDG a day · ${l.maxOpsPerDay} trades a day · ${l.maxDrawdownBps / 100}% maximum drawdown · until ${new Date(l.expiresAtMs).toISOString()}`;

export default function TestSolana({ onSignedIn }: { onSignedIn?: () => void }) {
  const d = useSolanaDesk({ onSignedIn }), r = d.signInRefusal;
  if (d.phase === "signed-out") return h("main", null, holds("signs in with", d.accountLogin && solanaAccountLoginText(d.accountLogin)), press("Sign in", d.signedIn));
  if (d.phase === "refused" && r) {
    const account = r.account ?? d.accountLogin, named = account && account.provider !== "wallet" ? LOGIN_NAMES[account.provider] : null;
    return h("main", null, holds("refused", r.problem), r.problem === "mismatch" && [holds("account", solanaAccountLoginText(account)), holds("wallet login", d.signer.login), holds("the other login", r.loginHasAccount === true ? "has an account" : "starts empty")], told(d), r.problem === "signed-out" || d.switching ? press("Sign in", d.signedIn) : null,
      r.problem === "signed-out" || d.switching ? null : press(named ? `Sign in with ${named}` : "Sign in again", d.onSignOut, d.signingOut),
      r.problem === "mismatch" && !d.switching ? press("Use this wallet sign-in instead", d.onSwitch, d.signingOut) : null);
  }
  const b = d.binding, again = press("Refresh account", d.pressRefresh, d.busy);
  if (!b) return h("main", null, told(d), d.otherLogin ? h("p", { role: "alert" }, SOLANA_OTHER_SIGN_IN) : press(d.setupStep ? SETUP_LABELS[d.setupStep] : "Set up my account", d.startSetup, d.cannotSetUp), again);
  return h("main", null, told(d), d.otherLogin ? h("p", { role: "alert" }, SOLANA_OTHER_SIGN_IN) : null, again, holds("wallet", `${b.owner}, ${d.sameWallet ? "the proven one" : "another one is connected"}`),
    b.requestedMode === "paper" ? h(Paper, { d }) : h(Permission, { d }), h(Trade, { d }), h(Limits, { d }),
    h(Strategy, { key: `strategy-${d.signer.did}`, d }), d.ownerControls ? h(Owner, { key: `owner-${d.signer.did}`, d }) : null,
    d.recoveryCard ? h(Recovery, { key: `recovery-${d.signer.did}`, d }) : null);
}

function Paper({ d }: { d: SolanaDesk }) {
  const book = d.status?.runtime?.paper;
  if (!book) return h("section", null, input("Starting balance (USDG)", d.initialCash, d.setInitialCash), press("Create portfolio", d.pressCreate, d.busy));
  return h("section", null, holds("cash", `${display(book.cashRaw)} USDG`), book.positions.map((p) => {
    const offer = d.dustOffer(p);
    return h("div", { key: p.mint }, holds("lot", `${display(p.amountRaw, p.decimals)} of ${p.mint}`), !offer && p.mint !== WSOL ? press("Check for write-off", () => d.pressCheckDust(p), d.busy) : null, !offer && p.mint === WSOL ? press("Sell all", () => d.sellAll(p.amountRaw), d.busy) : null,
      !offer ? null : offer.confirming ? [holds("to write off", "asked"), press("Write off at zero", d.pressWriteOff, d.busy), press("Keep it", d.keepLot, d.busy)] : [holds("nobody buys", "all of it"), press("Write off…", () => d.askWriteOff(offer), d.busy)]);
  }), d.bookStats.map((line) => h("span", { key: line, className: "stat" }, line)), h("ul", null, book.trades?.map((t) => h("li", { key: t.requestId }, `${t.side} ${t.requestId}`))));
}

function Permission({ d }: { d: SolanaDesk }) {
  const held = d.registration?.limits ?? d.review?.limits;
  return h("section", null, holds("ready", d.live?.ready === true && "yes"), (d.live?.blockers ?? []).map((t) => h("p", { key: t }, t)), holds("deposit to", d.depositAddress), holds("deposit", d.depositPaused && "paused"), holds("program trusted", d.programTrusted ? "yes" : "no"),
    holds(d.registration ? "signed" : "to sign", held && bounds(held)), d.review && [holds("fee", d.review.terms.priorityFeeLamports), holds("needs", d.review.requiredLamports), holds("left", secondsUntil(d.review.deadline))], holds("permission", !d.registration && !d.review && d.reviewLapsed && "ran out"),
    h("p", null, !d.registration && d.binding!.limits ? d.registerBlock() : null),
    d.review && !d.registration ? [press("Sign permission with my wallet", d.pressSign, d.cannotSign()), press("Discard prepared permission", d.discardReview, d.busy)]
      : press(d.registration ? "Finish permission registration" : "Register bounded trading permission", d.pressRegister, d.cannotRegister()));
}

function Trade({ d }: { d: SolanaDesk }) {
  const p = d.preview, r = d.receipt, live = !!p && (!!r || d.quoteFresh);
  return h("section", null, press("Buy", () => d.chooseSide("buy"), d.busy), press("Sell", () => d.chooseSide("sell"), d.busy), holds("side", d.side), input(d.side === "buy" ? "USDG to spend" : "Wrapped SOL to sell", d.amount, d.typeAmount, d.busy),
    d.quick ? [holds("can spend", `${display(d.quick.held.toString(), d.quick.decimals)} ${d.side === "buy" ? "USDG" : "wrapped SOL"}`), QUICK_SHARES.map(([label, by]) => press(by === 1n && d.side === "sell" ? "All" : label, () => d.fillAmount(by), d.busy || d.quick!.raw <= 0n))] : null, press("Preview trade", d.pressPreview, d.cannotPreview),
    !p ? null : !live ? holds("quote", "ran out") : [holds(p.movedFrom && !r ? "moved to" : "at least", of(p.quote.minOutAmount, p.quote.outputMint)), holds("moved from", p.movedFrom && !r ? of(p.movedFrom, p.quote.outputMint) : null), holds("quote holds", r ? null : secondsUntil(p.deadline)), press(`Place ${d.mode === "paper" ? "" : "live "}trade${p.movedFrom ? " at the new minimum" : ""}`, d.pressPlace, d.cannotPlace)],
    r ? [holds("receipt", `${r.mode}${r.status ? ` ${r.status}` : ""}`), h("p", { key: "amounts" }, d.receiptAmounts(r)), press("Start a new trade", d.invalidate, d.busy)] : null);
}

function Limits({ d }: { d: SolanaDesk }) {
  const lim = d.binding!.limits, live = d.mode === "live";
  return h("section", null, holds("live closed", d.liveClosed), d.usage && holds("used", `${display(d.usage.usedRaw)} of ${display(lim!.dailyUsdg)} USDG, ${d.usage.trades} of ${lim!.maxOpsPerDay} trades, ${d.usedShare}%`),
    d.limitsFolded ? [holds("limits", bounds(lim!)), press("Change limits", d.changeLimits, d.busy)] : [d.limitsExpired ? press("Renew for 7 days", d.pressRenew, d.busy) : null,
      d.offersLive ? [tick("Paper · simulated funds", !live, () => d.chooseMode("paper"), "radio", d.busy), tick("Live · real funds", live, () => d.chooseMode("live"), "radio", d.busy)] : null, holds("caps", live && d.liveCaps ? "in force" : null),
      input("USDG per trade", d.perTrade, d.setPerTrade), input("USDG per 24 hours", d.daily, d.setDaily), input("Trades per 24 hours", d.ops, d.setOps), input("Maximum drawdown (%)", d.drawdown, d.setDrawdown), input("Permission duration (hours)", d.duration, d.setDuration),
      live ? [input("SOL sold per trade", d.perTradeSol, d.setPerTradeSol), input("SOL sold per 24 hours", d.dailySol, d.setDailySol), tick("I authorize real Solana trades", d.consent, d.setConsent)] : null,
      press(d.offersLive ? "Save Solana mode and limits" : "Save limits", d.pressSaveLimits, d.cannotSaveLimits), holds("saved mode", d.offersLive && d.binding!.requestedMode)]);
}

function Strategy({ d }: { d: SolanaDesk }) {
  const a = useSolanaAutomation({ binding: d.binding!, api: d.api, refresh: d.refresh, workerOnline: d.workerOnline });
  if (!a.open) return h("section", { "data-strategy": "" }, h("p", null, a.state), press(a.saved?.enabled ? "Change strategy" : "Set up automation", () => a.setOpen(true)));
  return h("section", { "data-strategy": "" }, told(a), tick("Enable autonomous trading", a.enabled, a.setEnabled, "checkbox", a.busy), input("Target wrapped SOL (%)", a.target, a.setTarget), input("Rebalance threshold (%)", a.threshold, a.setThreshold), input("Maximum USDG per strategy trade", a.size, a.setSize), input("Check every (seconds)", a.interval, a.setInterval), press("Save autonomous strategy", a.save, a.busy), h("p", null, a.state));
}

function Owner({ d }: { d: SolanaDesk }) {
  const a = useSolanaOwnerActions(d.ownerActions), s = a.serverPending;
  return h("section", { "aria-busy": a.busy, "data-owner": "" }, holds("owner wallet", a.held && `${a.held} SOL, to revoke ${a.revokeNeeds}, to withdraw ${a.withdrawNeeds}`), holds("too little to revoke", a.short && "yes"), told(a),
    s && holds(`server's ${a.serverPendingPhase ?? "own"}`, `${s.kind}, ${a.holds(s.kind)}`), holds("server's revocation", a.serverRevokeWaits && "waiting"), holds("help", s && a.serverPendingPhase === "stuck" ? (d.recoveryOffer ?? "none") : null), a.anyServerPending && !a.pending ? press("Check owner transaction", a.check, a.cannotAct) : null,
    press("Revoke all Solana sessions", () => a.run("revoke"), a.cannotAct || a.revokeHeld), press("Ask wallet to resume buys", () => a.run("resume-buys"), a.cannotAct || a.othersHeld),
    h("label", null, "Asset", h("select", { value: a.mint, onChange: (e: { target: HTMLSelectElement }) => a.setMint(e.target.value) }, h("option", { value: SOLANA_USDG_MINT }, "USDG"), h("option", { value: WSOL }, "Wrapped SOL"))), input("Amount to withdraw", a.amount, a.setAmount), press("Withdraw to my wallet", () => a.run("withdraw"), a.cannotAct || a.othersHeld),
    holds("not wrapped", a.unsynced), holds("above rent", a.native), input("Native SOL to withdraw", a.solAmount, a.setSolAmount), press("Withdraw native SOL", () => a.run("withdraw-sol"), a.cannotAct || a.othersHeld),
    h("textarea", { value: a.outside, onChange: (e: { target: HTMLTextAreaElement }) => a.setOutside(e.target.value) }), press("Record these withdrawals", a.recordOutside, a.cannotRecord),
    a.review ? [holds("to sign", reviewedEffect(a.review.request)), holds("fee", a.review.fee ? `${a.review.fee} SOL` : "none"), holds("needs", a.review.required && `${a.review.required} SOL${a.review.held ? `, holds ${a.review.held}` : ""}`), holds("left", secondsUntil(a.review.deadline)), press("Sign with my wallet", a.signReview, a.cannotSignReview), press("Discard", a.discardReview, a.busy)] : holds("ran out", a.lapsed && ACTION_NAMES[a.lapsed]),
    a.pending ? [h("p", { key: "pending" }, a.pendingSays), press("Check existing owner transaction", () => a.run(a.pending!.action), a.cannotAct)] : holds("let go", a.cleared && a.cleared.signature), holds("owner transaction", a.result && `${a.result.status} ${a.result.signature}`));
}

function Recovery({ d }: { d: SolanaDesk }) {
  const card = d.recoveryCard!, k = useSolanaRecovery({ programId: card.programId, exportKey: d.signer.exportKey });
  return h("section", { "data-recovery": "" }, holds("owner", card.owner), holds("program", card.programId), holds("vault", card.vault), holds("sha", k.sha), k.error ? h("p", { role: "alert" }, k.error) : null, tick("I understand", k.understood, k.setUnderstood, "checkbox", k.busy), press("Export owner key with Privy", k.open, k.cannotExport), holds("window", k.closed && "closed"));
}
