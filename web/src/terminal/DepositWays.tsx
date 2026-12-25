"use client";

import { useState } from "react";
import { CASH } from "@merrymen/core";
import { DEPOSIT_SOURCES, ETH_SOURCES, formatAmount, type DepositSource } from "@/lib/deposit-math";
import type { GrantBalances } from "@/lib/grant-balances";
import type { ArrivalWatch } from "@/lib/deposit-arrival";
import { etaText, usdgText, type DepositQuote } from "@/lib/relay-deposit";
import { usd, useConvert } from "@/world/logic/useConvert";
import { useArrival, useArrivalWatch } from "@/world/logic/useArrivalWatch";
import { useCopyAddress } from "@/world/logic/useCopyAddress";
import { QrCode } from "./QrCode";

export { arrivalText } from "@/world/logic/useArrivalWatch";

/**
 * THREE WAYS IN, ONE ADDRESS. The Add money panel's body:
 * - send USDG on Robinhood Chain straight to the agent account
 * - convert ETH, from Robinhood Chain itself, Ethereum, Base or Arbitrum
 * - convert SOL from Solana
 *
 * Every way ends as USDG at the same agent account.
 *
 * NO MONEY MOVES THROUGH THIS PAGE. The conversions show Relay's live price and
 * then open relay.link with the agent account as the recipient. The owner
 * signs there, with whichever wallet holds the funds (relay-deposit.ts). This
 * page holds no key, signs nothing, and has nothing to replay after a crash.
 *
 * Send USDG is first and is what renders before any click. It is the panel
 * every existing link, the chat's open-deposit and Android's /deposit WebView
 * already land on, with the copy button they expect.
 */

type Way = "usdg" | "eth" | "sol";
const WAYS: readonly { id: Way; label: string }[] = [
  { id: "usdg", label: "Send USDG" },
  { id: "eth", label: "From ETH" },
  { id: "sol", label: "From SOL" },
];

export interface DepositWaysProps {
  /** The agent's smart account: the only recipient any way here names. */
  agent: string;
  chainId: number;
  balances?: GrantBalances;
  gasSponsored?: boolean | null;
  /** The signed-in owner's EVM address, offered as the wallet ETH is sent from. */
  ownerAddress?: string | null;
  /** Injected in tests. The page uses the browser's fetch. */
  fetchImpl?: typeof fetch;
  /** Injected in tests. */
  now?: () => number;
}

export function DepositWays({ agent, chainId, balances, gasSponsored, ownerAddress, fetchImpl, now = Date.now }: DepositWaysProps) {
  const [way, setWay] = useState<Way>("usdg");
  const { network, converts, agentUsdg, watch, startWatch, stopWatching } = useArrivalWatch({ agent, chainId, balances, now });
  return (
    <>
      {converts && (
        <div className="deposit-ways" role="tablist" aria-label="How to add money">
          {WAYS.map((w) => (
            <button
              key={w.id}
              type="button"
              role="tab"
              id={`deposit-tab-${w.id}`}
              aria-selected={way === w.id}
              aria-controls={`deposit-panel-${w.id}`}
              onClick={() => setWay(w.id)}
            >
              {w.label}
            </button>
          ))}
        </div>
      )}
      <div role={converts ? "tabpanel" : undefined} id={`deposit-panel-${way}`} aria-labelledby={converts ? `deposit-tab-${way}` : undefined}>
        {way === "usdg" && <SendUsdg agent={agent} network={network} />}
        {way === "eth" && converts && (
          <Convert key="eth" sources={ETH_SOURCES} agent={agent} balances={balances} gasSponsored={gasSponsored}
            defaultFrom={ownerAddress ?? ""} fetchImpl={fetchImpl} onLeave={startWatch} />
        )}
        {way === "sol" && converts && (
          <Convert key="sol" sources={["sol-solana"]} agent={agent} balances={balances} gasSponsored={gasSponsored}
            defaultFrom="" fetchImpl={fetchImpl} onLeave={startWatch} />
        )}
      </div>
      {watch && <ArrivalNote watch={watch} current={agentUsdg} now={now} onDone={stopWatching} />}
    </>
  );
}

/** Way 1: the address, as text, as a QR code, and copied, with the network said plainly. */
function SendUsdg({ agent, network }: { agent: string; network: string }) {
  const { copied, error, copy } = useCopyAddress(agent);
  return (
    <>
      <div className="fund-address-card">
        <label>Your merryman&apos;s account</label>
        <QrCode value={agent} label={`QR code of your merryman's account address, ${agent}`} />
        <p className="funding-address">{agent}</p>
        <button type="button" className="flow-primary" onClick={copy}>{copied ? "Address copied" : "Copy deposit address"}</button>
        {error && <p role="alert">{error}</p>}
        <dl className="fund-breakdown deposit-facts">
          <div><dt>Network</dt><dd>{network}</dd></div>
          <div><dt>Token</dt><dd>USDG <span className="deposit-quiet">{CASH.USDG}</span></dd></div>
        </dl>
      </div>
      <p className="fund-chain-warning"><strong>Send USDG on {network}, and only there.</strong> This address on any other network is not your agent: funds sent there are stuck, and no re-sign moves them back. Your balance updates after the transfer is recorded.</p>
    </>
  );
}

/** Ways 2 and 3: a live Relay price for the amount typed, then relay.link to sign. */
function Convert(props: Parameters<typeof useConvert>[0]) {
  const { sources, agent } = props;
  const {
    sourceId, setSourceId, source, fromText, setFromText, amountText, setAmountText, current, priced, reserve, onMax,
    maxBusy, maxError, tooMuch, intoReserve, amountInvalid, balanceText, reserveText, maxBlocked, priceAgain, relayHref, leave,
    gasAsk,
  } = useConvert(props);

  return (
    <div className="deposit-convert">
      {sources.length > 1 && (
        <div className="fund-presets deposit-sources" role="group" aria-label={`Where your ${source.asset} is`}>
          {sources.map((id) => (
            <button key={id} type="button" aria-pressed={id === sourceId} onClick={() => setSourceId(id)}>
              {DEPOSIT_SOURCES[id].network}
            </button>
          ))}
        </div>
      )}
      <label className="deposit-field">
        <span>Wallet you&apos;re sending from <em className="deposit-quiet">(optional, for Max)</em></span>
        <input
          value={fromText}
          onChange={(e) => setFromText(e.target.value)}
          placeholder={source.family === "evm" ? "0x…" : "Your Solana address"}
          autoComplete="off"
          spellCheck={false}
          inputMode="text"
        />
      </label>
      <label className="deposit-field">
        <span>Amount of {source.asset} on {source.network}</span>
        <span className="deposit-amount">
          <input
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            placeholder="0.0"
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={amountInvalid || tooMuch ? true : undefined}
          />
          <button
            type="button"
            className="flow-secondary"
            disabled={maxBlocked}
            onClick={() => void onMax()}
          >
            {maxBusy ? "…" : "Max"}
          </button>
        </span>
      </label>
      <p className="deposit-quiet">{balanceText} {reserveText}</p>
      {maxError && <p className="flow-error" role="alert">{maxError}</p>}
      {amountInvalid && <p className="flow-error" role="alert">Enter an amount like 0.05.</p>}
      {tooMuch && <p className="flow-error" role="alert">That is more than this wallet holds.</p>}
      {intoReserve && <p className="deposit-quiet" role="status">That leaves less than {formatAmount(reserve, source.decimals, source.inputDecimals)} {source.asset} in this wallet for its next fee.</p>}

      {current?.status === "loading" && <p className="deposit-quiet" role="status">Asking Relay for a price…</p>}
      {current?.status === "error" && (
        <div role="alert" className="deposit-refusal">
          <p>{current.reason}</p>
          <button type="button" className="flow-secondary" onClick={priceAgain}>Try again</button>
        </div>
      )}
      {priced && <QuoteCard quote={priced} source={source} />}
      {gasAsk && <AgentGasLine ask={gasAsk} source={source} />}
      {priced && (
        <>
          <a
            className="flow-primary"
            href={relayHref!}
            target="_blank"
            rel="noopener noreferrer"
            onClick={leave}
          >
            Continue on Relay
          </a>
          <p className="deposit-quiet">You sign on relay.link with the wallet that holds your {source.asset}. Relay asks you to confirm the recipient: it should be your agent&apos;s account, ending {agent.slice(-4)}. Relay prices again when you sign, and its slippage starts on Auto: set Max Slippage to {source.slippageBps / 100}% or less. Merrymen never holds or moves these funds.</p>
          <button type="button" className="flow-secondary" onClick={priceAgain}>Refresh price</button>
        </>
      )}
    </div>
  );
}

function QuoteCard({ quote, source }: { quote: DepositQuote; source: DepositSource }) {
  const sent = usd(quote.amountInUsd);
  return (
    <dl className="fund-breakdown deposit-quote" aria-label="Relay's price">
      <div><dt>You send</dt><dd>{formatAmount(quote.amountIn, source.decimals, source.inputDecimals)} {source.asset} on {source.network}{sent && ` (about ${sent})`}</dd></div>
      <div><dt>Your agent gets</dt><dd>about {usdgText(quote.expectedOut)} USDG</dd></div>
      <div><dt>At least</dt><dd>{usdgText(quote.minOut)} USDG, or Relay refunds you</dd></div>
      <div><dt>Route</dt><dd>{quote.route}</dd></div>
      <div><dt>Fees</dt><dd>{quote.fees.length === 0 ? "none quoted" : quote.fees.map((f) => {
        const dollars = usd(f.usd);
        return `${f.label} ${formatAmount(f.amount, f.decimals, 6)} ${f.symbol}${dollars ? ` (${dollars})` : ""}`;
      }).join(" · ")}</dd></div>
      <div><dt>Slippage cap</dt><dd>{quote.slippageBps / 100}%</dd></div>
      {quote.impactPercent !== null && <div><dt>Price impact, fees included</dt><dd>{quote.impactPercent}%</dd></div>}
      <div className="fund-result"><dt>Arrives</dt><dd>{etaText(quote.etaSeconds)} after you sign</dd></div>
    </dl>
  );
}

function AgentGasLine({ ask, source }: { ask: NonNullable<ReturnType<typeof useConvert>["gasAsk"]>; source: DepositSource }) {
  const { why, amount, direct, href } = ask;
  if (direct) {
    return <p className="fund-blocker deposit-gas" role="status">{why} Also send about {amount === null ? "$2 of ETH" : `${amount} ETH (about $2)`} straight to the same address on Robinhood Chain.</p>;
  }
  return (
    <p className="fund-blocker deposit-gas" role="status">
      {why} Add about $2 of ETH for its fees as a second, small transfer{href === null ? "." : <>: <a href={href} target="_blank" rel="noopener noreferrer">{amount} {source.asset} → ETH on Relay</a>.</>}
    </p>
  );
}

/** What the agent's balance says about the deposit the owner left to sign. */
function ArrivalNote({ watch, current, now, onDone }: { watch: ArrivalWatch; current: bigint | null; now: () => number; onDone: () => void }) {
  const { settled, text, lookOnRelay } = useArrival({ watch, current, now });
  return (
    <section className="deposit-watch" aria-live="polite" aria-label="Deposit tracking">
      <p>{text}</p>
      {lookOnRelay && (
        <a className="flow-secondary" href={lookOnRelay} target="_blank" rel="noopener noreferrer">Find your request on Relay</a>
      )}
      <button type="button" className="flow-secondary" onClick={onDone}>{settled ? "Done" : "Stop watching"}</button>
    </section>
  );
}
