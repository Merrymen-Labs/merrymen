"use client";

import type { Address } from "viem";
import { gloamWallet, gloamWithdrawalOffered, useGloamWithdrawal } from "@/world/logic/useGloamWithdrawal";
import { usePrivyOwner } from "./usePrivyOwner";

export function GloamWithdrawal({ account, chainId, ownerKey }: { account: Address; chainId: number; ownerKey?: `0x${string}` }) {
  return gloamWithdrawalOffered(chainId) ? <SignedInWithdrawal key={`${chainId}:${account}`} account={account} chainId={chainId} ownerKey={ownerKey} /> : null;
}

function SignedInWithdrawal({ account, chainId, ownerKey }: { account: Address; chainId: number; ownerKey?: `0x${string}` }) {
  const privyOwner = usePrivyOwner();
  const wallet = gloamWallet({ account, chainId, ownerKey, privyOwner });
  return <GloamWithdrawalView wallet={wallet} />;
}

/** The view can be tested without a wallet, chain, proving files or private keys. */
export function GloamWithdrawalView(props: Parameters<typeof useGloamWithdrawal>[0]) {
  const {
    open, setOpen, amount, setAmount, receiveTag, setReceiveTag, record, loaded, busy, status, error, confirmed, setConfirmed,
    backup, hasSigner, pending, final, amountUsdg, maxFeeEth, transactionUrl, review, approve, clear, reviewBlocked,
    approveBlocked, checkBlocked, clearBlocked,
  } = useGloamWithdrawal(props);

  return <section className="gloam-withdrawal">
    <button type="button" className="flow-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>Withdraw USDG to Gloam</button>
    {open && <>
      <h3>Withdraw to your private Gloam balance</h3>
      <p>Optional beta on Robinhood Chain. You approve each withdrawal with your owner wallet. Your agent receives no new spending permissions.</p>
      <p>The amount and transfer from this agent into Gloam remain public. Gloam is beta software; its external audit is still pending. Later cash-outs from Gloam have their own fees.</p>
      {!hasSigner && <p role="status">Sign in with this agent’s owner wallet, or use the regular recovery option below.</p>}
      {!loaded && !error && <p role="status">Checking for a saved withdrawal…</p>}
      {loaded && !record && <form onSubmit={review}>
        <label htmlFor="gloam-amount">Amount in USDG</label>
        <input id="gloam-amount" className="recover-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} disabled={busy} autoComplete="off" placeholder="20" required />
        <p>Up to 500 USDG per withdrawal. Only available USDG is moved; investments are not sold.</p>
        <label htmlFor="gloam-recipient">Your Gloam receive address</label>
        <textarea id="gloam-recipient" className="recover-input" rows={3} value={receiveTag} onChange={(e) => setReceiveTag(e.target.value)} disabled={busy} autoComplete="off" spellCheck={false} placeholder="gloamr1.…" required />
        <p>Copy your receive address from Gloam. Never paste a private key, recovery phrase or private payment note here.</p>
        <button type="submit" className="flow-primary" disabled={reviewBlocked}>Review withdrawal</button>
      </form>}
      {record && <>
        <dl>
          <dt>From your agent</dt><dd className="funding-address">{record.account}</dd>
          <dt>Amount</dt><dd>{amountUsdg} USDG</dd>
          <dt>Gloam receive address</dt><dd className="funding-address" style={{ overflowWrap: "anywhere" }}>{record.receiveTag}</dd>
          <dt>Network</dt><dd>Robinhood Chain mainnet</dd>
          <dt>Maximum network fee</dt><dd>{maxFeeEth} ETH, paid from your agent’s account</dd>
        </dl>
        <button type="button" className="flow-secondary" onClick={backup}>Download encrypted receipt</button>
        <p>This receipt contains the encrypted payment and transaction details, not your private keys. Your Gloam receive key is needed to claim it.</p>
        {record.state === "prepared" && <>
          <label><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={busy} /> I checked this is my Gloam address and I can access its private balance.</label>
          <button type="button" className="flow-primary" disabled={approveBlocked} onClick={approve}>Approve {amountUsdg} USDG withdrawal</button>
        </>}
        {pending && <>
          <p role="status">This withdrawal is saved. Checking it will reuse the same transaction, so a lost connection cannot create a second payment.</p>
          <button type="button" className="flow-primary" disabled={checkBlocked} onClick={approve}>Check saved withdrawal</button>
        </>}
        {record.state === "confirmed" && <p role="status">Deposit confirmed. Open your Gloam account on Robinhood Chain to find and claim this payment into your private balance.</p>}
        {record.state === "reverted" && <p role="alert">The withdrawal reverted. No USDG was deposited by this operation; a network fee may have been spent.</p>}
        {transactionUrl && <a target="_blank" rel="noopener noreferrer" href={transactionUrl}>View transaction</a>}
        {record.state === "confirmed" && <a className="flow-secondary" href="https://www.gloam.trade/app/vault" target="_blank" rel="noopener noreferrer">Open Gloam</a>}
        {(record.state === "prepared" || final) && <button type="button" className="flow-secondary" disabled={clearBlocked} onClick={clear}>{final ? "Start another withdrawal" : "Cancel unsigned withdrawal"}</button>}
      </>}
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
    </>}
  </section>;
}
