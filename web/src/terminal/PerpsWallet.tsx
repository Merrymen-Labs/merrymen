"use client";

import { DEFAULT_PERMISSION_DAYS, RENEW_EVERY_TIP } from "@merrymen/core";
import { fullDateTime } from "../lib/format";
import { PRIVY_BETA, SignIn } from "./HostedControls";
import { usePrivyOwner, type PrivyOwner } from "./usePrivyOwner";
import { PerpsLinks, PerpsModeBadge } from "./PerpsScreen";
import { StopAllAgents } from "./StopAllAgents";
import { CAP_FIELDS, usePerpsGrant } from "@/world/logic/usePerpsGrant";
import "./perps-desk.css";

export function PerpsWallet({ offered, creating = false }: { offered: boolean; creating?: boolean }) {
  return PRIVY_BETA ? <PrivyPerpsWallet offered={offered} creating={creating}/> : <PerpsWalletView offered={offered} creating={creating} signer={null}/>;
}
function PrivyPerpsWallet(props: { offered: boolean; creating: boolean }) {
  return <PerpsWalletView {...props} signer={usePrivyOwner()}/>;
}

export function PerpsWalletView({ offered, creating, signer }: { offered: boolean; creating: boolean; signer: PrivyOwner | null }) {
  const {
    account, reading, readError, refresh, saved, caps, ack, setAck, message, status, busy, stopPending, sign,
    activate, signedOut, offerMonthly, monthlyChosen, monthlyNote, cannotSign, retryOffered, cannotActivate, typeCap,
    renewMonthly, stopSent,
  } = usePerpsGrant({ offered, signer });
  return <section className="perps-desk"><div className="perps-title-row"><h1>{creating && !saved ? "Set up your Perps wallet" : "Wallet & permission"}</h1><PerpsModeBadge/></div><PerpsLinks/><p>A separate account owned by your protected signing wallet. This paper permission cannot spend on-chain. No deposit or live trading is required.</p>
    {!offered && <p role="status">Paper Perps creation and renewal are disabled on this server. Withdrawal and recovery remain available.</p>}
    <p>Have a pilot code? <a href="/perps/join">Submit your wallet for administrator approval</a> before creating a permission. Your invitation requests access; an administrator must approve it.</p>
    {(reading && !account) && <p>Checking your wallet…</p>}{readError && <p role="alert">{readError}</p>}
    {signedOut && <SignIn onDone={refresh}/>}
    {account && !signedOut && !signer && <p>Your protected signing wallet is not ready. {PRIVY_BETA ? "Sign in with the account that owns this wallet and wait for it to become ready." : "Protected wallet sign-in is not configured on this installation."}</p>}
    {saved && <><p className="perps-address">Perps account <code>{saved.smartAccount}</code></p><p>Owner <code>{saved.owner}</code></p><p>Permission expires {fullDateTime(saved.expiresAt * 1000)}.</p></>}
    {account && !signedOut && <><div className="perps-settings-grid">{CAP_FIELDS.map(([key, label]) => <label key={key}>{label}<input inputMode={key === "perTradeUsdg" || key === "dailyUsdg" ? "decimal" : "numeric"} value={caps[key]} disabled={busy || !offered} onChange={event => typeCap(key, event.target.value)}/></label>)}</div><p>{RENEW_EVERY_TIP}</p>
      {offerMonthly && <div data-renew-monthly><p>{monthlyNote}</p><button type="button" aria-pressed={monthlyChosen} disabled={busy || !offered || monthlyChosen} onClick={renewMonthly}>{`Renew monthly (${DEFAULT_PERMISSION_DAYS} days)`}</button></div>}<label><input type="checkbox" checked={ack} disabled={busy || !offered} onChange={event => setAck(event.target.checked)}/>{saved ? "I want to replace this Perps permission with the limits above. Recovery access stays with the same owner." : "I understand this is simulated trading and my sign-in controls the separate Perps wallet."}</label><button disabled={cannotSign} onClick={() => void sign()}>{busy ? "Working…" : saved ? "Renew Perps permission" : "Create Perps wallet"}</button>
      {retryOffered && <button disabled={cannotActivate} onClick={() => void activate()}>Retry saved permission activation</button>}
      {stopPending && <p role="status">A stop is waiting for its answer. Creating, renewing and activating a permission resume when it arrives.</p>}</>}
    {status && <p role="status">{status}</p>}{message && <p role="status">{message}</p>}<p><a href="/withdraw?wallet=perps">Withdraw or recover this wallet</a></p>
    {(account || readError) && <StopAllAgents session={account?.session ?? null} onSend={stopSent}/>}
  </section>;
}
