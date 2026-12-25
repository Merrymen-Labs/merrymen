"use client";
// Everything these controls do, and every check before the wallet opens, is in @/world/logic/useSolanaOwnerActions. This only
// draws it.
import { SOLANA_USDG_MINT } from "../../../packages/core/src/ids";
import type { SolanaApi } from "@/world/logic/useSolanaAutomation";
import { OWNER_MAX_PRIORITY_FEE_LAMPORTS, secondsUntil } from "@/world/logic/solana-permission";
import { ACTION_NAMES, kindName, OWNER_PENDING_STUCK_MS, reviewedEffect, sol, useSolanaOwnerActions, type OwnerRecord, type OwnerWallet, type RecoverableSol,
  type RecoveryOffer } from "@/world/logic/useSolanaOwnerActions";

const WSOL = "So11111111111111111111111111111111111111112";

export function SolanaOwnerActions({ available, owner, programId, api, sign, refresh, readRecord, serverTransaction = null, ownerWallet = null, recoverable = null,
  confirmationUnavailable = false, recovery = null }: {
  available: boolean;
  /** The bound owner wallet and the vault program the status names: what the prepared bytes must be for. */
  owner: string | null; programId: string | null;
  api: SolanaApi; sign: (bytes: Uint8Array) => Promise<Uint8Array>; refresh: () => Promise<void>;
  /** Reads the server's saved owner transaction afresh (and updates the screen). */
  readRecord: () => Promise<OwnerRecord>;
  /** The server's saved owner transaction from the last status read. */
  serverTransaction?: OwnerRecord;
  ownerWallet?: OwnerWallet | null;
  recoverable?: RecoverableSol | null;
  /** The last status read could not read the pending record's outcome (OWNER_CONFIRMATION_UNAVAILABLE). */
  confirmationUnavailable?: boolean;
  /** The recovery card's step 2 on this page: the signing command ("send"), the read-only plan, or no card. */
  recovery?: RecoveryOffer;
}) {
  const {
    mint, setMint, amount, setAmount, solAmount, setSolAmount, pending, result, busy, error, notice, cleared, review,
    lapsed, outside, setOutside, serverPending, serverRevoke, revokeHeld, anyServerPending, run, signReview,
    recordOutside, check, held, revokeNeeds, withdrawNeeds, short, native, unsynced, holds, cannotAct, othersHeld,
    cannotSignReview, cannotRecord, serverPendingPhase, serverRevokeWaits, pendingSays, discardReview,
  } = useSolanaOwnerActions({ available, owner, programId, api, sign, refresh, readRecord, serverTransaction, ownerWallet, recoverable, confirmationUnavailable });
  return <div className="solana-card" aria-busy={busy}><h2>Owner controls</h2>
    <p>Your wallet must sign every revocation and withdrawal. Token withdrawals return to your own token accounts; native SOL returns to your owner wallet.</p>
    {held && revokeNeeds && withdrawNeeds && <p>Your owner wallet holds {held} SOL and pays the network fees of these transactions. To revoke it must hold at least {revokeNeeds} SOL; to withdraw, up to {withdrawNeeds} SOL, since a withdrawal may open your token account. Merrymen adds a priority fee only from SOL beyond that, and this page signs none above {sol(OWNER_MAX_PRIORITY_FEE_LAMPORTS.toString())} SOL.</p>}
    {short && <p role="alert" className="solana-warning">That is too little to revoke. Send SOL to your owner wallet now, so you can revoke or withdraw in an emergency.</p>}
    {error && <p role="alert" className="solana-error">{error}</p>}
    {notice && <p role="status" className="solana-notice">{notice}</p>}
    {serverPendingPhase === "stuck" && serverPending ? <p role="status">{confirmationUnavailable
      ? `Your ${kindName(serverPending.kind)} is awaiting final confirmation, and the server cannot read its outcome from Solana right now.`
      : `Your ${kindName(serverPending.kind)} has been awaiting final confirmation for over ${OWNER_PENDING_STUCK_MS / 60_000} minutes, well past the minute or so its blockhash lasts: the server has not been able to settle its outcome.`}
      {" "}Until it does, {holds(serverPending.kind)}, and this may not resolve by itself.{" "}
      {recovery === "send" ? "Step 2 of the owner key card below revokes every session and withdraws your vault with your offline owner key, without this server."
        : recovery === "plan" ? "Step 2 of the owner key card below shows your vault and its session without this server."
        : "Check it again later. If it stays this way, Merrymen has to fix how the server reads Solana: nothing on this page can settle it."}
      {" "}<a target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${encodeURIComponent(serverPending.signature)}`}>View it on Solana</a></p>
      : serverPendingPhase === "waiting" && serverPending && <p role="status">Your {kindName(serverPending.kind)} is awaiting final confirmation on Solana. Until it is final, or its blockhash expires (usually within a few minutes), {holds(serverPending.kind)}. <a target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${encodeURIComponent(serverPending.signature)}`}>View it on Solana</a></p>}
    {serverRevokeWaits && serverRevoke && <p role="status">Your revocation is awaiting final confirmation on Solana. Until it is final, or its blockhash expires (usually within a few minutes), the server prepares no other owner transaction, a revocation included. <a target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${encodeURIComponent(serverRevoke.signature)}`}>View it on Solana</a></p>}
    {anyServerPending && !pending && <button disabled={cannotAct} onClick={check}>Check owner transaction</button>}
    <fieldset disabled={cannotAct}><legend>Vault recovery</legend>
      <button disabled={revokeHeld} onClick={() => run("revoke")}>Revoke all Solana sessions</button>
      <button disabled={othersHeld} onClick={() => run("resume-buys")}>Ask wallet to resume buys</button>
      <p>Resuming buys keeps the existing risk limits and portfolio high-water mark. If the drawdown still exceeds your limit, buying pauses again.</p>
      <label>Asset<select value={mint} onChange={(e) => setMint(e.target.value)}><option value={SOLANA_USDG_MINT}>USDG</option><option value={WSOL}>Wrapped SOL</option></select></label>
      <label>Amount to withdraw<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      <button disabled={othersHeld} onClick={() => run("withdraw")}>Withdraw to my wallet</button>
      {unsynced && unsynced !== "0" && <p>{unsynced} SOL was sent to the vault&apos;s wrapped SOL account without being wrapped. A wrapped SOL withdrawal wraps it first and can include it.</p>}
      {native && <p>The vault account holds {native} SOL above its rent reserve. It is never traded or counted in performance; withdraw it to your owner wallet here.</p>}
      <label>Native SOL to withdraw<input inputMode="decimal" value={solAmount} onChange={(e) => setSolAmount(e.target.value)} /></label>
      <button disabled={othersHeld} onClick={() => run("withdraw-sol")}>Withdraw native SOL</button>
    </fieldset>
    <details><summary>Withdrew outside Merrymen?</summary>
      <p>If you withdrew from your vault outside Merrymen, with your owner key in another wallet or tool, Merrymen&apos;s records still count those funds, and trading, exits and withdrawals of that asset stay held while the vault holds less. Paste those transactions&apos; signatures (up to eight) to record them. Each is read on Solana from two providers, and only an owner withdrawal from your own vault is recorded; nothing is signed or sent.</p>
      <label>Withdrawal transaction signatures<textarea value={outside} onChange={(e) => setOutside(e.target.value)} /></label>
      <button disabled={cannotRecord} onClick={recordOutside}>Record these withdrawals</button>
    </details>
    {review && <div className="solana-review" role="group" aria-label={`Review the prepared ${ACTION_NAMES[review.action]}`}>
      <p>Review before your wallet opens: the prepared {ACTION_NAMES[review.action]} {reviewedEffect(review.request)}, and nothing else.</p>
      <p>{review.fee ? `It carries a priority fee of ${review.fee} SOL (at most ${sol(OWNER_MAX_PRIORITY_FEE_LAMPORTS.toString())} SOL), paid by your owner wallet with the network fee so it lands under congestion.`
        : "It carries no priority fee: your owner wallet pays only the network fee."}</p>
      {review.required && <p>The prepared {ACTION_NAMES[review.action]} needs your owner wallet to hold at least {review.required} SOL{review.held ? ` (it holds ${review.held} SOL)` : ""}: its network fee{review.fee ? `, a priority fee of ${review.fee} SOL so it lands under congestion` : ""}, any token account it opens, and the wallet&apos;s own minimum balance.</p>}
      <p>Nothing has been signed yet. Sign within about {secondsUntil(review.deadline)}, or start it again to prepare a new one.</p>
      <button disabled={cannotSignReview} onClick={signReview}>Sign with my wallet</button>
      <button className="solana-secondary" disabled={busy} onClick={discardReview}>Discard</button>
    </div>}
    {!review && lapsed && <p role="status">The prepared {ACTION_NAMES[lapsed]} was not signed in time, so it was discarded. Nothing was signed. Start it again to prepare a new one.</p>}
    {pending && <p role="status">{pendingSays}</p>}
    {pending && <button disabled={cannotAct} onClick={() => run(pending.action)}>Check existing owner transaction</button>}
    {cleared && !pending && <p role="status"><a target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${encodeURIComponent(cleared.signature)}`}>Check this {ACTION_NAMES[cleared.action]} on Solana</a></p>}
    {result && <p role="status">Owner transaction: {result.status}. <a target="_blank" rel="noreferrer" href={`https://solscan.io/tx/${encodeURIComponent(result.signature)}`}>View transaction</a></p>}
  </div>;
}
