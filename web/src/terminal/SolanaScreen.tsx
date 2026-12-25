"use client";
// What this screen knows and may do is in @/world/logic/useSolanaDesk, with the reasons. This only draws it.
import { SOLANA_USDG_MINT } from "../../../packages/core/src/ids";
import { privyEnabled } from "@/lib/privy-client";
import { SignIn } from "./HostedControls";
import { SolanaAutomation } from "./SolanaAutomation";
import { SolanaOwnerActions } from "./SolanaOwnerActions";
import { SolanaRecovery } from "./SolanaRecovery";
import { SOLANA_UNRELEASED_PROGRAM } from "@/world/logic/useSolanaRecovery";
import { PermissionReview, PermissionTerms } from "./SolanaPermission";
import { permissionExpiry, secondsUntil } from "@/world/logic/solana-permission";
import { FEE_PAYER_LEVELS, limitsSummary, LOGIN_NAMES, openPositions, paperTradeLine, QUICK_SHARES, SETUP_LABELS, useSolanaDesk, utcMinute, WSOL } from "@/world/logic/useSolanaDesk";
import { displaySolanaAmount as display, displaySolanaAmountOrNull } from "../lib/solana-amounts";
import { SOLANA_OTHER_SIGN_IN, solanaAccountLoginText, type SolanaAccountLogin, type SolanaSignInRefusal } from "../lib/solana-sign-in";
import { CopyButton, shortAddress } from "./CopyButton";
import { SOLANA_LIVE_NOT_OPEN, solanaLiveCapsText } from "../lib/solana-live-caps";
import "./SolanaScreen.css";

/**
 * THE WAY OUT OF A REFUSED SIGN-IN, in place of the account (solana-sign-in.ts says when each is answered).
 *
 * The refusal is the server's and this changes none of it; it only offers the press that ends it:
 * - signed-out: the sign-in finishes here. PrivySignIn proves the wallet sign-in's login and mints the session for
 *   that login's own account, as it does anywhere on the site; there was no session for it to replace.
 * - expired: the wallet sign-in signs out, so the owner can sign in again.
 * - mismatch: both logins are named, and the owner chooses. Signing in with the account's own login signs the
 *   wallet sign-in out first; keeping the wallet sign-in's login opens that login's account across the site.
 *   Nothing switches until a button says so: the account someone is signed in to is never swapped by itself.
 */
function SignInRepair({ refusal, account, login, switching, signingOut, error, onSignOut, onSwitch, onDone }: {
  refusal: SolanaSignInRefusal; account: SolanaAccountLogin | null; login: string | null; switching: boolean; signingOut: boolean; error: string;
  onSignOut: () => void; onSwitch: () => void; onDone: () => void;
}) {
  const failure = error ? <p role="alert" className="solana-error">{error}</p> : null;
  if (refusal.problem === "signed-out") return <div className="solana-card"><h2>Finish signing in</h2>
    <p>Confirm this browser&apos;s sign-in to open your Solana account.</p>{failure}<SignIn onDone={onDone} /></div>;
  if (refusal.problem === "expired") return <div className="solana-card"><h2>Sign in again</h2>
    <p>Your wallet sign-in on this browser has expired.</p>{failure}
    <button disabled={signingOut} onClick={onSignOut}>{signingOut ? "Signing out…" : "Sign in again"}</button></div>;
  const named = account && account.provider !== "wallet" ? LOGIN_NAMES[account.provider] : null, loginText = login ?? "a different login";
  return <div className="solana-card"><h2>Two different sign-ins</h2>
    <p>You&apos;re signed in to Merrymen with {solanaAccountLoginText(account)}, but this browser&apos;s wallet sign-in is {loginText}. Solana needs both to be the same login.</p>
    {failure}
    {!switching && <div className="solana-row">
      <button disabled={signingOut} onClick={onSignOut}>{signingOut ? "Signing out…" : named ? `Sign in with ${named}` : "Sign in again"}</button>
      <button className="solana-secondary" disabled={signingOut} onClick={onSwitch}>Use this wallet sign-in instead</button>
    </div>}
    <p className="solana-fine">{refusal.loginHasAccount
      ? `Using the wallet sign-in opens the Merrymen account of ${loginText}, everywhere on the site.`
      : `Using the wallet sign-in starts a new, empty Merrymen account for ${loginText}. The account you're signed in to now stays as it is.`}</p>
    {switching && <SignIn onDone={onDone} />}
  </div>;
}

/**
 * `onSignedIn`: a sign-in finished on this screen, so this browser's session may now be another account's. The shell
 * passes its invalidateOwnerView, as every other sign-in does: the old owner's account, book and chat go at once, and
 * this screen, keyed to the shell's session epoch, mounts again and reads the new account itself.
 */
export function SolanaScreen({ onSignedIn }: { onSignedIn?: () => void }) {
  return <section className="solana-screen" aria-labelledby="solana-title">
    <header><p className="solana-eyebrow">Solana · mainnet</p><h1 id="solana-title">Your Solana account</h1><p>Trade SOL against USDG at live prices, within limits you set.</p></header>
    {privyEnabled() ? <ConnectedSolana onSignedIn={onSignedIn} /> : <p role="status">Protected wallet sign-in must be configured before using Solana.</p>}
  </section>;
}

function ConnectedSolana({ onSignedIn }: { onSignedIn?: () => void }) {
  const {
    signer, status, busy, error, notice, otherLogin, signInRefusal, accountLogin, switching, signingOut, mode,
    consent, setConsent, perTrade, setPerTrade, daily, setDaily, perTradeSol, setPerTradeSol, dailySol, setDailySol,
    ops, setOps, drawdown, setDrawdown, duration, setDuration, initialCash, setInitialCash, side, amount, preview,
    receipt, registration, setupStep, review, reviewLapsed, discardReview, api, refresh, binding, sameWallet,
    liveClosed, offersLive, liveCaps, chooseMode, registerBlock, invalidate, jump, chooseSide, sellAll, quoteFresh,
    tokenLabel, paperLots, receiptAmounts, startSetup, liveBook, live, programTrusted, recoveryCard, ownerControls,
    limitsExpired, limitsFolded, cashShown, usage, usedShare, quick, bookStats, walletFirst, signedIn, phase,
    onSignOut, onSwitch, pressRefresh, pressCreate, pressPreview, pressPlace, pressSaveLimits, pressRenew,
    pressRegister, pressSign, pressCheckDust, pressWriteOff, typeAmount, fillAmount, dustOffer, askWriteOff, keepLot,
    changeLimits, cannotSetUp, cannotPreview, cannotPlace, cannotRegister, cannotSign, cannotSaveLimits,
    depositPaused, depositAddress, workerOnline, ownerActions, recoveryOffer,
  } = useSolanaDesk({ onSignedIn });
  if (phase === "signed-out") return <div className="solana-card"><p>Sign in with the same account you use for Robinhood Chain.</p>
    {accountLogin && <p>Your Merrymen account signs in with {solanaAccountLoginText(accountLogin)}.</p>}
    <SignIn onDone={signedIn} /></div>;
  if (phase === "refused" && signInRefusal) return <SignInRepair refusal={signInRefusal} account={signInRefusal.account ?? accountLogin} login={signer.login}
    switching={switching} signingOut={signingOut} error={error} onSignOut={onSignOut} onSwitch={onSwitch}
    // The session is now this browser's wallet sign-in's account (or, signed out before, the first one).
    onDone={signedIn} />;
  const walletCard = <div id="solana-wallet" className="solana-card"><h2>{binding || otherLogin ? "Wallet ownership" : "Get started"}</h2>
      {otherLogin && <p role="alert" className="solana-error">{SOLANA_OTHER_SIGN_IN}</p>}
      {binding ? <><p className="solana-address">{binding.owner}</p><p>{sameWallet ? "Verified wallet connected." : "Connect the exact embedded wallet shown above before signing a permission."}</p>
        <div className="solana-row"><CopyButton text={binding.owner} label="Copy address" className="solana-secondary solana-small" />
          <a target="_blank" rel="noreferrer" href={`https://solscan.io/account/${encodeURIComponent(binding.owner)}`}>View on Solscan ↗</a></div></>
        : !otherLogin && <><p>{signer.ready ? `One press sets everything up: a Solana wallet of your own, protected by your sign-in, and a paper portfolio of ${cashShown} USDG with sensible limits you can change any time. You approve one signature, to prove the wallet is yours.` : "Connecting your protected wallet…"}</p>
          <button disabled={cannotSetUp} onClick={startSetup}>{setupStep ? SETUP_LABELS[setupStep] : "Set up my account"}</button>
          {signer.ambiguous && <p role="alert">Multiple embedded Solana wallets are connected. Select the intended owner before continuing.</p>}</>}
      {/* A verified account refreshes from the dock. */}
      {!binding && <button className="solana-secondary" disabled={busy} onClick={pressRefresh}>Refresh account</button>}
    </div>;
  return <>
    {error && <p role="alert" className="solana-error">{error}</p>}
    {notice && <p role="status" className="solana-notice">{notice}</p>}
    {walletFirst && walletCard}
    {binding && <>
      {/* THE DOCK: every card one press away, with the wallet's address (a press copies it) and the refresh. */}
      <nav className="solana-dock" aria-label="Jump to a section">
        {([["solana-book", binding.requestedMode === "paper" ? "Portfolio" : "Permission"], ["solana-trade", "Trade"], ["solana-limits", "Limits"],
          ["solana-automation", "Automation"], ["solana-wallet", "Wallet"]] as const)
          .map(([id, label]) => <button key={id} type="button" onClick={() => jump(id)}>{label}</button>)}
        <span className="solana-dock-end">
          {sameWallet && <CopyButton text={binding.owner} label={shortAddress(binding.owner)} title="Copy your wallet address" said={{ failed: "Not copied" }} />}
          <button type="button" disabled={busy} onClick={pressRefresh}>Refresh account</button>
        </span>
      </nav>
      {/* What is traded and the form that trades it come first, side by side where there is room; settings follow. */}
      <div className={binding.requestedMode === "paper" ? "solana-top" : undefined}>
      {binding.requestedMode === "paper" ? <div id="solana-book" className="solana-card"><h2>Portfolio <span className="solana-chip">Paper</span></h2>
        {status?.runtime?.paper ? <><p className="solana-value">{display(status.runtime.paper.cashRaw)} USDG</p><p>{openPositions(status.runtime.paper.positions.length)}</p>
          {status.runtime.paper.positions.map((position) => {
            const label = position.mint === WSOL ? "Wrapped SOL" : position.mint, amountShown = display(position.amountRaw, position.decimals);
            const offered = dustOffer(position);
            return <div key={position.mint}><p>{label}: {amountShown}
              {/* The trade form sells only wrapped SOL; any other lot can be checked for dust here. */}
              {position.mint !== WSOL && !offered && <> <button type="button" className="solana-secondary" disabled={busy} onClick={() => pressCheckDust(position)}>Check for write-off</button></>}
              {/* Wrapped SOL is what the trade form sells: one press fills it with the whole holding. */}
              {position.mint === WSOL && !offered && <> <button type="button" className="solana-secondary solana-small" disabled={busy} onClick={() => sellAll(position.amountRaw)}>Sell all</button></>}</p>
              {offered && (offered.confirming
                ? <div className="solana-warning" role="group" aria-label="Confirm the write-off"><p>Write off this whole lot of {amountShown} {position.mint === WSOL ? "wrapped SOL" : "tokens"}? It is booked at zero: removed from your portfolio at no value, which frees its position slot. This cannot be undone.</p>
                  <button type="button" disabled={busy} onClick={pressWriteOff}>Write off at zero</button>
                  <button type="button" className="solana-secondary" disabled={busy} onClick={keepLot}>Keep it</button></div>
                : <p>No route buys back this whole lot: the market quotes nothing for it, so it cannot be sold. <button type="button" disabled={busy} onClick={() => askWriteOff(offered)}>Write off…</button></p>)}</div>;
          })}
          {/* The check is a paper preview, which the server refuses once the book's limits (the saved ones) have expired; its write-off does not need them. */}
          {status.runtime.paper.positions.length > 0 && binding.limits && binding.limits.expiresAtMs <= Date.now()
            && <p role="status">Your saved limits expired at {permissionExpiry(binding.limits.expiresAtMs)}. Checking a lot for write-off previews selling all of it, which needs current limits: save new limits above, then check it.</p>}
          {bookStats.length > 0 && <p className="solana-stats">{bookStats.map((line) => <span key={line}>{line}</span>)}</p>}
          <p className="solana-fine">Results exclude network fees and account rent.</p>
          {!!status.runtime.paper.trades?.length && <details><summary>Recent trades</summary><ul>{status.runtime.paper.trades.slice(0, 20).map((trade) => <li key={trade.requestId}>{paperTradeLine(trade, paperLots)}</li>)}</ul></details>}
          </> : <><label>Starting balance (USDG)<input inputMode="decimal" value={initialCash} onChange={(e) => setInitialCash(e.target.value)} /></label>
            <button disabled={busy} onClick={pressCreate}>Create portfolio</button></>}
      </div> : <div id="solana-book" className="solana-card"><h2>Live permission</h2>
        <p>{status?.runtime?.live.ready ? "Registered permission ready." : "Live trading is not active yet."}</p>
        {binding.limits?.perTradeWsol && binding.limits.dailyWsol && <p>Sales are limited to {display(binding.limits.perTradeWsol, 9)} SOL per trade and {display(binding.limits.dailyWsol, 9)} SOL per 24 hours, whatever the price.</p>}
        {!!status?.runtime?.live.blockers.length && <ul aria-label="What stops live trading">{status.runtime.live.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>}
        {!!live?.warnings?.length && <ul role="status" aria-label="Warnings" className="solana-warning">{live.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
        {live?.feePayer && Object.hasOwn(FEE_PAYER_LEVELS, live.feePayer.level) && <p>Shared network fee payer: {FEE_PAYER_LEVELS[live.feePayer.level]}{displaySolanaAmountOrNull(live.feePayer.lamports, 9) !== null && ` (${displaySolanaAmountOrNull(live.feePayer.lamports, 9)} SOL)`}. Merrymen pays your trades&apos; network fees from it; your owner wallet pays only for owner transactions.</p>}
        {status?.runtime?.live.vault && <p>Vault: <span className="solana-address">{status.runtime.live.vault}</span>{status.runtime.live.programId && <> · Program: <span className="solana-address">{status.runtime.live.programId}</span></>}</p>}
        {live?.programId && !programTrusted && <p role="status">{SOLANA_UNRELEASED_PROGRAM}</p>}
        {depositPaused && <p>Buying is paused for this account, so no deposit address is shown: USDG sent now could not be traded. Exits, revoke and withdraw still work.</p>}
        {depositAddress && <div><h3>Fund the Solana vault</h3><p>Send USDG on Solana to this verified USDG token account:</p><p className="solana-address">{depositAddress}</p><p>Deposit USDG only. Direct wrapped SOL deposits have no recorded cost basis and cannot be traded by this session.</p><CopyButton text={depositAddress} label="Copy deposit address" className="solana-secondary solana-small" /></div>}
        {status?.runtime?.live.balances && <><p className="solana-value">{display(status.runtime.live.balances.cashUsdg)} USDG</p><p>{display(status.runtime.live.balances.wsolRaw, 9)} wrapped SOL · observed at slot {status.runtime.live.balances.slot}</p></>}
        {liveBook && <p>Recorded realized P&amp;L: {display(liveBook.realizedPnlUsdgRaw)} USDG. Network fees: {display(liveBook.networkFeesLamports, 9)} SOL.</p>}
        {liveBook?.quarantinedWsolRaw && liveBook.quarantinedWsolRaw !== "0" && <p role="status">{display(liveBook.quarantinedWsolRaw, 9)} wrapped SOL arrived outside your recorded trades. It is held aside: never traded, never counted in performance, and you can withdraw it.</p>}
        {liveBook && (liveBook.unresolvedFeeCount ?? 0) > 0 && <p role="status">Network fees are incomplete for {liveBook.unresolvedFeeCount} expired submission(s). Their swaps are proven not executed; the recorded fee total excludes unknown fees. Reserved fee allowance: {display(liveBook.reservedUnknownFeeLamports ?? "0", 9)} SOL.</p>}
        {status?.runtime?.live.ownerTransaction && <p>Owner transaction: {status.runtime.live.ownerTransaction.status}. <a target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${encodeURIComponent(status.runtime.live.ownerTransaction.signature)}`}>View owner transaction</a>
          {status.runtime.live.ownerTransaction.revoke && <> Revocation signed beside it: {status.runtime.live.ownerTransaction.revoke.status}. <a target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${encodeURIComponent(status.runtime.live.ownerTransaction.revoke.signature)}`}>View revocation</a></>}</p>}
        {!!status?.runtime?.live.pending.length && <p role="status">{status.runtime.live.pending.length} trade(s) awaiting final confirmation. Refresh to reconcile the saved request.</p>}
        {!!status?.runtime?.live.history?.length && <details><summary>Recent live requests</summary><ul>{status.runtime.live.history.slice(0, 20).map((trade) => <li key={trade.requestId}>{trade.requestId}: {trade.status}{trade.signature && <> · <a target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${encodeURIComponent(trade.signature)}`}>Transaction</a></>}</li>)}</ul></details>}
        <p>The initial live market is USDG ↔ wrapped SOL. Deposit only after the program and vault have been verified.</p>
        {registration ? <PermissionTerms heading="The permission you signed" limits={registration.limits} />
          : review ? <PermissionReview limits={review.limits} terms={review.terms} requiredLamports={review.requiredLamports} ownerLamports={review.ownerLamports}
            secondsLeft={Math.max(1, Math.round((review.deadline - Date.now()) / 1000))} />
          : binding.limits && <PermissionTerms heading="Your wallet will be asked to sign these saved limits" limits={binding.limits} />}
        {registration && <p>Keep this page open while finalization completes. Retry activation with the existing registration.</p>}
        {!registration && !review && reviewLapsed && <p role="status">The prepared permission was not signed in time, so it was discarded. Nothing was signed. Register again to prepare a new one.</p>}
        {!registration && binding.limits && registerBlock() && <p role="status">{registerBlock()}</p>}
        {!registration && review ? <>
          <button disabled={cannotSign()} onClick={pressSign}>Sign permission with my wallet</button>
          <button className="solana-secondary" disabled={busy} onClick={discardReview}>Discard prepared permission</button></>
          : <button disabled={cannotRegister()} onClick={pressRegister}>{registration ? "Finish permission registration" : "Register bounded trading permission"}</button>}
      </div>}
      <form id="solana-trade" className="solana-card" onSubmit={(event) => { event.preventDefault(); pressPreview(); }}><h2>Trade <span className="solana-fine">USDG ↔ wrapped SOL</span></h2>
        <div className="solana-segment" role="group" aria-label="Direction">
          {(["buy", "sell"] as const).map((next) => <button key={next} type="button" aria-pressed={side === next} disabled={busy} onClick={() => chooseSide(next)}>{next === "buy" ? "Buy" : "Sell"}</button>)}
        </div>
        <label>{side === "buy" ? "USDG to spend" : "Wrapped SOL to sell"}<input disabled={busy} inputMode="decimal" value={amount} onChange={(e) => typeAmount(e.target.value)} /></label>
        {/* Quick amounts: shares of the most one trade may be (quickMax). They only fill the field. */}
        {quick && <div className="solana-presets" role="group" aria-label="Quick amounts">
          <span>{side === "buy" ? `Cash: ${display(quick.held.toString())} USDG` : `Holding: ${display(quick.held.toString(), 9)} wrapped SOL`}</span>
          {QUICK_SHARES.map(([label, divisor]) => <button key={label} type="button" className="solana-secondary solana-small" disabled={busy || quick.raw <= 0n}
            onClick={() => fillAmount(divisor)}>{divisor === 1n && side === "sell" ? "All" : label}</button>)}
        </div>}
        <p className="solana-fine">Slippage limit: 0.5%.</p>
        {mode !== binding.requestedMode && <p>Save the trading mode above before trading in it.</p>}
        <button disabled={cannotPreview}>Preview trade</button>
        {preview && (receipt || quoteFresh ? <>{preview.movedFrom && !receipt
          ? <p role="status">The price moved, so nothing was sent. The current quote guarantees at least {display(preview.quote.minOutAmount, preview.quote.outputMint === SOLANA_USDG_MINT ? 6 : 9)} {tokenLabel(preview.quote.outputMint)}, below the {display(preview.movedFrom, preview.quote.outputMint === SOLANA_USDG_MINT ? 6 : 9)} {tokenLabel(preview.quote.outputMint)} you previewed. Place the same trade at this new minimum, or preview again.</p>
          : <p>Minimum received: {display(preview.quote.minOutAmount, preview.quote.outputMint === SOLANA_USDG_MINT ? 6 : 9)} {tokenLabel(preview.quote.outputMint)}.</p>}
          {!receipt && <p>This {preview.movedFrom ? "minimum" : "quote"} is valid for about {secondsUntil(preview.deadline)}. The trade is quoted again when placed, with the same 0.5% slippage limit; the receipt shows the minimum actually enforced.</p>}
          <button type="button" disabled={cannotPlace} onClick={pressPlace}>{mode === "paper" ? "Place trade" : "Place live trade"}{preview.movedFrom ? " at the new minimum" : ""}</button></>
          : <p role="status">This quote expired. Preview again to see a current minimum before trading.</p>)}
        {receipt && <p role="status">{receipt.mode === "paper" ? "Trade recorded." : `Live request recorded${receipt.status ? `: ${receipt.status}` : ""}.`} {receipt.signature && <a target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${encodeURIComponent(receipt.signature)}`}>View transaction</a>}</p>}
        {receipt && receiptAmounts(receipt) && <p>{receiptAmounts(receipt)}</p>}
        {receipt && <button type="button" className="solana-secondary" disabled={busy} onClick={invalidate}>Start a new trade</button>}
      </form>
      </div>
      {limitsFolded ? <div id="solana-limits" className="solana-card"><h2>Trading limits</h2>
        <p>{limitsSummary(binding.limits!)}</p>
        {usage && <><p className="solana-fine">Last 24 hours: {display(usage.usedRaw)} of {display(binding.limits!.dailyUsdg)} USDG traded · {usage.trades} of {binding.limits!.maxOpsPerDay} trades.</p>
          <progress className="solana-meter" aria-label="Share of the 24-hour USDG limit used" max={100} value={usedShare} /></>}
        {liveClosed && liveClosed !== SOLANA_LIVE_NOT_OPEN && <p role="status">{liveClosed}</p>}
        <button type="button" className="solana-secondary" disabled={busy} onClick={changeLimits}>Change limits</button>
      </div> : <form id="solana-limits" className="solana-card" onSubmit={(event) => { event.preventDefault(); pressSaveLimits(); }}><h2>{offersLive ? "Solana trading mode" : "Trading limits"}</h2>
        {/* Paper limits that ran out: renewed as they were, for another week, in one press. */}
        {limitsExpired && <><p>Your limits expired at {utcMinute(binding.limits!.expiresAtMs)}. Trading resumes once they are renewed.</p>
          <button type="button" disabled={busy} onClick={pressRenew}>Renew for 7 days</button></>}
        {/* No switch while this account may not go live; one that went live keeps it for its exits, and a saved live mode stays shown. */}
        {offersLive && <fieldset disabled={busy}><legend>Choose how this account trades</legend>
          <label><input type="radio" name="solana-mode" checked={mode === "paper"} onChange={() => chooseMode("paper")} /> Paper · simulated funds</label>
          <label><input type="radio" name="solana-mode" checked={mode === "live"} onChange={() => chooseMode("live")} /> Live · real funds</label>
        </fieldset>}
        {/* "Not open yet" is no news to an account that can only paper trade; a pause or a misconfigured rollout still is. */}
        {liveClosed && liveClosed !== SOLANA_LIVE_NOT_OPEN && <p role="status">{liveClosed}</p>}
        <div className="solana-fields">
          <label>USDG per trade<input inputMode="decimal" value={perTrade} onChange={(e) => setPerTrade(e.target.value)} /></label>
          <label>USDG per 24 hours<input inputMode="decimal" value={daily} onChange={(e) => setDaily(e.target.value)} /></label>
          <label>Trades per 24 hours<input type="number" min="1" max="96" value={ops} onChange={(e) => setOps(e.target.value)} /></label>
          <label>Maximum drawdown (%)<input inputMode="decimal" value={drawdown} onChange={(e) => setDrawdown(e.target.value)} /></label>
          <label>Permission duration (hours)<input type="number" min="1" max="168" value={duration} onChange={(e) => setDuration(e.target.value)} /></label>
          <p className="create-note">Solana permissions last at most 168 hours (7 days): the Solana vault program enforces that limit. Robinhood Chain permissions last 30 days unless you pick another length, and you renew them yourself.</p>
          {mode === "live" && <>
            <label>SOL sold per trade<input inputMode="decimal" value={perTradeSol} onChange={(e) => setPerTradeSol(e.target.value)} /></label>
            <label>SOL sold per 24 hours<input inputMode="decimal" value={dailySol} onChange={(e) => setDailySol(e.target.value)} /></label>
          </>}
        </div>
        {mode === "live" && liveCaps && <p>Live limits on this platform are {solanaLiveCapsText(liveCaps)}.</p>}
        {mode === "live" && <p>Sales back to USDG count against these USDG limits as buys do, and against the SOL sold limits. So a buy is refused once it would leave too little of them to sell your whole SOL position within the same 24 hours: a day&apos;s buys stop at about half the USDG limit. Withdrawing is never limited.</p>}
        {mode === "live" && <p>Each live trade must be worth at least 1 USDG; only a sale of your whole SOL position may be smaller. Set at least 1 USDG per trade, and SOL sold per trade worth at least 1 USDG: registering checks it against the independent SOL price.</p>}
        {mode === "live" && <label><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> I authorize real Solana trades within these limits after registering the permission with my wallet.</label>}
        <button disabled={cannotSaveLimits}>{offersLive ? "Save Solana mode and limits" : "Save limits"}</button>
        {offersLive && <p>Saved preference: {binding.requestedMode}. A saved live preference becomes executable only after a verified wallet permission.</p>}
      </form>}
      <SolanaAutomation key={`strategy-${signer.did}`} binding={binding} api={api} refresh={refresh} workerOnline={workerOnline} modeSwitch={offersLive} />
      {!walletFirst && walletCard}
      {ownerControls && <SolanaOwnerActions key={`owner-${signer.did}`} {...ownerActions} recovery={recoveryOffer} />}
      {recoveryCard && <SolanaRecovery key={`recovery-${signer.did}`} owner={recoveryCard.owner}
        programId={recoveryCard.programId} vault={recoveryCard.vault} exportKey={signer.exportKey} />}
    </>}
  </>;
}
