"use client";
/**
 * ADDING MONEY where somebody just made an agent for another app: the address first, with what may be sent there and what
 * may not, and the two coins that turn into dollars on the way. Nothing is signed or sent from here.
 */
import { useState } from "react";
import { CASH } from "@merrymen/core";
import { DEPOSIT_SOURCES, ETH_SOURCES, formatAmount, type SourceId } from "@/lib/deposit-math";
import { etaText, usdgText } from "@/lib/relay-deposit";
import type { AccountState } from "@/terminal/account-state";
import { QrCode } from "@/terminal/QrCode";
import { RecoveryNotice } from "@/terminal/RecoveryNotice";
import { pausedRecovery } from "@/terminal/recovery-view";
import { Address } from "../../kit/address";
import { Mist, Note, Paper, Trouble } from "../../kit/paper";
import { Pegs } from "../../kit/pegs";
import { Aside, Plate } from "../../kit/plate";
import { Quill } from "../../kit/quill";
import { fundingNotices } from "../../logic/fundingNotices";
import { plainly } from "../../logic/plainly";
import { useArrival, useArrivalWatch } from "../../logic/useArrivalWatch";
import { usd, useConvert } from "../../logic/useConvert";
import { useCopyAddress } from "../../logic/useCopyAddress";
import { useGloamFunding } from "../../logic/useGloamFunding";
import { useWords } from "../../words";
import { GLOAM } from "../../words-gloam";
import { Facts } from "./setup-parts";

type Way = "usdg" | "eth" | "sol";
const WAYS: { id: Way; label: string }[] = [{ id: "usdg", label: "Send USDG" }, { id: "eth", label: "From ETH" }, { id: "sol", label: "From SOL" }], SOL: readonly SourceId[] = ["sol-solana"];

export function Fund({ account }: { account: AccountState }) {
  const grant = account.status.grant; if (!grant) return <p><a href="/grant">Set up an agent wallet</a></p>;
  const { first, after, energy } = fundingNotices(account);
  return <>
    {/* What money cannot mend is said before the address. */}
    {first && (first.kind === "recovery" ? <Paper><RecoveryNotice recovery={first.recovery} funds={first.funds} /></Paper> : <Note tone="warn">{first.say}</Note>)}
    <p>Add dollars (USDG) to your merryman&apos;s account: send USDG, or convert ETH or SOL on the way in. You can withdraw any time; {account.status.withdrawalPaid ? "Merrymen pays the network fee to a wallet you linked." : "that needs a little ETH in the account for the network fee."}</p>
    <Ways account={account} agent={grant.smartAccount} chainId={grant.chainId} />
    {after && <Note>{after.say}</Note>}
    {energy && <div className="o-quiet" role="status"><p>Energy{energy.view.spent ? " — spent for today, back at 00:00 UTC" : ""}: {energy.standing}. Full strength needs {energy.full} $MERRYMEN between your wallet and this account; below that your agent gets about a tenth of a standard day&apos;s AI reviews and new trades. Stop-losses, take-profits and your own orders are never limited; its own AI reviews — including of its open positions — are paced along with the rest.</p><p>{energy.route} Or change nothing — it carries on at this pace.</p></div>}
    <details className="o-more"><summary>More ways to add money</summary>{!pausedRecovery(account.status.recovery) && <Private address={grant.smartAccount} chainId={grant.chainId} />}<p><a href="/grant">Wallet setup and funding details</a></p></details>
  </>;
}

function Ways({ account, agent, chainId }: { account: AccountState; agent: string; chainId: number }) {
  const [way, setWay] = useState<Way>("usdg"), { balances, gasSponsored } = account.status, w = useArrivalWatch({ agent, chainId, balances });
  const from = (sources: readonly SourceId[], defaultFrom: string) => <Convert key={way} sources={sources} agent={agent} balances={balances} gasSponsored={gasSponsored} defaultFrom={defaultFrom} onLeave={w.startWatch} />;
  return <>
    {w.converts && <Pegs label="How to add money" value={way} onPick={(id) => setWay(id as Way)} options={WAYS} />}
    {way === "eth" && w.converts ? from(ETH_SOURCES, account.session.address ?? "") : way === "sol" && w.converts ? from(SOL, "") : <Send agent={agent} network={w.network} />}
    {w.watch && <Watched watch={w.watch} current={w.agentUsdg} onDone={w.stopWatching} />}
  </>;
}

function Send({ agent, network }: { agent: string; network: string }) {
  const { copied, error, copy } = useCopyAddress(agent);
  return <>
    <Paper className="o-send" label="Your merryman's account"><span className="o-qr"><QrCode value={agent} label={`QR code of your merryman's account address, ${agent}`} size={148} /></span>
      <Address value={agent} label="Your merryman's account" copy={false} /><Facts rows={[["Network", network], ["Token", <>USDG <code key="t">{CASH.USDG}</code></>]]} /></Paper>
    <div className="o-acts"><Plate onPress={copy}>{copied ? "Address copied" : "Copy deposit address"}</Plate></div>{error && <p role="alert" className="o-oops">{plainly(error)}</p>}
    <p><strong>Send USDG on {network}, and only there.</strong> This address on any other network is not your agent: funds sent there are stuck, and no re-sign moves them back. Your balance updates after the transfer is recorded.</p>
  </>;
}

/** A live price for the amount typed, and then the page where its owner signs. That page is another company's. */
function Convert(props: Parameters<typeof useConvert>[0]) {
  const c = useConvert(props), { source, priced, gasAsk } = c;
  const wrong = c.amountInvalid ? "Enter an amount like 0.05." : c.tooMuch ? "That is more than this wallet holds." : undefined, sent = priced ? usd(priced.amountInUsd) : "";
  return <div className="o-part">
    {props.sources.length > 1 && <Pegs label={`Where your ${source.asset} is`} shown value={c.sourceId} onPick={(id) => c.setSourceId(id as SourceId)} options={props.sources.map((id) => ({ id, label: DEPOSIT_SOURCES[id].network }))} />}
    <Quill label={`Amount of ${source.asset} on ${source.network}`} inputMode="decimal" placeholder="0.0" value={c.amountText} onChange={c.setAmountText} error={wrong} />
    <Quill code label="Wallet you're sending from (optional, for Max)" placeholder={source.family === "evm" ? "0x…" : "Your Solana address"} value={c.fromText} onChange={c.setFromText} error={c.maxError || undefined} />
    <div className="o-acts"><Plate small busy={c.maxBusy} disabled={c.maxBlocked} onPress={() => void c.onMax()}>Max</Plate></div>
    <p className="o-quiet">{c.balanceText} {c.reserveText}</p>
    {c.intoReserve && <p role="status" className="o-quiet">That leaves less than {formatAmount(c.reserve, source.decimals, source.inputDecimals)} {source.asset} in this wallet for its next fee.</p>}
    {c.phase === "loading" && <Mist>Asking Relay for a price…</Mist>}
    {c.current?.status === "error" && <Trouble onRetry={c.priceAgain} retry="Try again">{c.current.reason}</Trouble>}
    {priced && <>
      <Paper label="Relay's price"><Facts label="Relay's price" rows={[
        ["You send", `${formatAmount(priced.amountIn, source.decimals, source.inputDecimals)} ${source.asset} on ${source.network}${sent && ` (about ${sent})`}`],
        ["Your agent gets", `about ${usdgText(priced.expectedOut)} USDG`], ["At least", `${usdgText(priced.minOut)} USDG, or Relay refunds you`], ["Route", priced.route],
        ["Fees", priced.fees.length === 0 ? "none quoted" : priced.fees.map((f) => { const dollars = usd(f.usd); return `${f.label} ${formatAmount(f.amount, f.decimals, 6)} ${f.symbol}${dollars ? ` (${dollars})` : ""}`; }).join(" · ")],
        ["Slippage cap", `${priced.slippageBps / 100}%`], ...(priced.impactPercent !== null ? [["Price impact, fees included", `${priced.impactPercent}%`] as [string, string]] : []), ["Arrives", `${etaText(priced.etaSeconds)} after you sign`]]} /></Paper>
      {gasAsk && <p role="status">{gasAsk.why} {gasAsk.direct ? <>Also send about {gasAsk.amount === null ? "$6 of ETH" : `${gasAsk.amount} ETH (about $6)`} straight to the same address on Robinhood Chain.</>
        : <>Add about $6 of ETH for its fees as a second, small transfer{gasAsk.href === null ? "." : <>: <a href={gasAsk.href} target="_blank" rel="noopener noreferrer">{gasAsk.amount} {source.asset} → ETH on Relay</a>.</>}</>}</p>}
      <div className="o-acts"><a className="o-board" href={c.relayHref!} target="_blank" rel="noopener noreferrer" onClick={c.leave}>Continue on Relay</a><Aside onPress={c.priceAgain}>Refresh price</Aside></div>
      <p className="o-quiet">You sign on relay.link with the wallet that holds your {source.asset}. Relay asks you to confirm the recipient: it should be your agent&apos;s account, ending {props.agent.slice(-4)}. Relay prices again when you sign, and its slippage starts on Auto: set Max Slippage to {source.slippageBps / 100}% or less. Merrymen never holds or moves these funds.</p>
    </>}
  </div>;
}

/** What the agent's balance says about the deposit that was left to sign. */
function Watched({ watch, current, onDone }: { watch: Parameters<typeof useArrival>[0]["watch"]; current: bigint | null; onDone: () => void }) {
  const { settled, text, lookOnRelay } = useArrival({ watch, current, now: Date.now });
  return <section className="o-part" aria-live="polite" aria-label="Deposit tracking"><p>{text}</p><div className="o-acts">{lookOnRelay && <Plate small href={lookOnRelay}>Find your request on Relay</Plate>}<Aside onPress={onDone}>{settled ? "Done" : "Stop watching"}</Aside></div></section>;
}

/** From a private balance, where this build offers it. The words are its own. */
function Private({ address, chainId }: { address: string; chainId: number }) {
  const say = useWords("gloam", GLOAM), { href, status, copyAddress, copyBlocked } = useGloamFunding({ address, chainId }); if (!href) return null;
  return <section><h3>{say("title")}</h3><p>{say("body")}</p><p>{say("public")}</p><p>{say("beta")}</p><p>{say("steps")}</p><p>{say("unchanged")}</p>
    <div className="o-acts"><Plate small busy={copyBlocked} onPress={() => void copyAddress()}>{say(status === "copying" ? "copying" : "copy")}</Plate><Aside href={href}>{say("open")}</Aside></div>
    {status === "copied" && <p role="status">{say("copied")}</p>}{status === "failed" && <div role="alert"><p>{say("copyFailed")}</p><p><code>{address}</code></p></div>}</section>;
}
