"use client";

/**
 * ETH OR SOL INTO THE AGENT'S DOLLARS, WITHOUT ITS DRAWING: the wallet's
 * balance, Relay's price for exactly what was typed, what Max may take, and
 * the link where the owner signs. No money moves through this page and it
 * signs nothing. See README.md, "Money, permission, stop".
 */
import { useEffect, useRef, useState } from "react";
import type { GrantBalances } from "@/lib/grant-balances";
import {
  DEPOSIT_SOURCES,
  agentGasOf,
  amountForUsd,
  formatAmount,
  maxSendable,
  reserveFor,
  reserveLine,
  typedAmount,
  usdMicrosOf,
  type DepositSource,
  type SourceId,
} from "@/lib/deposit-math";
import { ROBINHOOD_CHAIN_ID, relayDeepLink, requestRelayPrice, type DepositQuote } from "@/lib/relay-deposit";
import { isSourceAddress, readSourceBalance } from "@/lib/source-balance";
import { usd as formatUsd } from "@/lib/format";
import { currentLocale } from "@/lib/locale";

/** Does this page write one and a half with a comma? */
const commas = () => (1.5).toLocaleString(currentLocale()).includes(",");
type BalanceRead = { key: string; value: bigint | null; done: boolean };
type QuoteState =
  | { key: string; status: "loading" }
  | { key: string; status: "ok"; quote: DepositQuote }
  | { key: string; status: "error"; reason: string };

/** Ways 2 and 3: a live Relay price for the amount typed, then relay.link to sign. */
export function useConvert({ sources, agent, balances, gasSponsored, defaultFrom, fetchImpl, onLeave }: {
  sources: readonly SourceId[];
  agent: string;
  balances?: GrantBalances;
  gasSponsored?: boolean | null;
  defaultFrom: string;
  fetchImpl?: typeof fetch;
  onLeave: (quote: DepositQuote) => void;
}) {
  const [sourceId, setSourceId] = useState<SourceId>(sources[0]!);
  const source = DEPOSIT_SOURCES[sourceId];
  const [fromText, setFromText] = useState(defaultFrom);
  const [amountText, setAmountText] = useState("");
  const [balance, setBalance] = useState<BalanceRead | null>(null);
  const [quote, setQuote] = useState<QuoteState | null>(null);
  const [refresh, setRefresh] = useState(0);
  // The latest price Relay gave for this source, at any amount: what sizes the
  // agent's gas top-up, which Max sets aside.
  const [unitPrice, setUnitPrice] = useState<{ sourceId: SourceId; amountIn: bigint; amountInUsd: string | null } | null>(null);
  const [maxBusy, setMaxBusy] = useState(false);
  const [maxError, setMaxError] = useState("");
  const from = fromText.trim();
  const fromValid = from !== "" && isSourceAddress(source, from);
  const balanceKey = `${sourceId}:${from}`;
  const liveKey = useRef(balanceKey);
  liveKey.current = balanceKey;
  const amount = typedAmount(amountText, source.decimals, commas());
  const quoteKey = amount !== null && amount > 0n ? `${sourceId}:${amount}:${refresh}` : null;

  // The source wallet's balance, for Max only. A stale answer for another
  // wallet or network never lands on this one.
  useEffect(() => {
    if (!fromValid) return;
    let live = true;
    setBalance({ key: balanceKey, value: null, done: false });
    void readSourceBalance(source, from, fetchImpl).then((value) => {
      if (live) setBalance({ key: balanceKey, value, done: true });
    });
    return () => { live = false; };
  }, [balanceKey, fromValid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Relay's price for exactly this amount on exactly this network, asked a
  // moment after typing stops. An answer for an older amount is dropped.
  useEffect(() => {
    if (quoteKey === null || amount === null) { setQuote(null); return; }
    let live = true;
    setQuote({ key: quoteKey, status: "loading" });
    const timer = setTimeout(() => {
      void requestRelayPrice({ source, amount, agent }, fetchImpl).then((parsed) => {
        if (!live) return;
        setQuote(parsed.ok ? { key: quoteKey, status: "ok", quote: parsed.quote } : { key: quoteKey, status: "error", reason: parsed.reason });
        if (parsed.ok) setUnitPrice({ sourceId: source.id, amountIn: parsed.quote.amountIn, amountInUsd: parsed.quote.amountInUsd });
      });
    }, 400);
    return () => { live = false; clearTimeout(timer); };
  }, [quoteKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = quote && quote.key === quoteKey ? quote : null;
  const priced = current?.status === "ok" ? current.quote : null;
  const reserve = reserveFor(source, priced?.sourceNetworkFee ?? null);
  const read = fromValid && balance?.key === balanceKey ? balance : null;
  // The agent's top-up is a second transfer out of this same wallet, so Max
  // sets it aside whenever the panel will ask for it. Null: needed, but not
  // priced yet, and Max prices it when pressed.
  const agentGas = agentGasOf(balances?.ethWei, gasSponsored);
  const needsGas = agentGas.kind === "empty" || agentGas.kind === "unread";
  const priceHere = unitPrice?.sourceId === sourceId ? unitPrice : null;
  const gasAside = !needsGas ? 0n : priceHere ? amountForUsd(source, priceHere.amountIn, priceHere.amountInUsd) : null;
  const max = read?.done ? maxSendable(source, read.value, reserve + (gasAside ?? 0n)) : null;
  const onMax = async () => {
    if (!fromValid || !read?.done || read.value === null) return;
    const key = balanceKey;
    setMaxError("");
    setMaxBusy(true);
    try {
      // Read the wallet again: the owner may have sent from it on Relay, or
      // received into it, since the reading above. An answer for a wallet or
      // network changed meanwhile is dropped.
      const value = await readSourceBalance(source, from, fetchImpl);
      if (liveKey.current !== key) return;
      setBalance({ key, value, done: true });
      if (value === null) return; // the balance line now says Max is off, and why
      let aside = gasAside;
      if (aside === null) {
        const probe = value - reserve;
        if (probe <= 0n) {
          setMaxError("This wallet can't cover its own fee and your agent's gas top-up, so Max has nothing to send.");
          return;
        }
        const parsed = await requestRelayPrice({ source, amount: probe, agent }, fetchImpl);
        if (liveKey.current !== key) return;
        if (parsed.ok) {
          setUnitPrice({ sourceId: source.id, amountIn: parsed.quote.amountIn, amountInUsd: parsed.quote.amountInUsd });
          aside = amountForUsd(source, parsed.quote.amountIn, parsed.quote.amountInUsd);
        }
        if (aside === null) {
          setMaxError("Couldn't price your agent's gas top-up, so Max can't set it aside. Type an amount instead.");
          return;
        }
      }
      const result = maxSendable(source, value, reserve + aside);
      if (result.kind === "ok") setAmountText(formatAmount(result.amount, source.decimals, source.inputDecimals));
      else setMaxError(aside > 0n
        ? "This wallet can't cover its own fee and your agent's gas top-up, so Max has nothing to send."
        : "This wallet now holds no more than it needs for its own fee, so Max has nothing to send.");
    } finally {
      setMaxBusy(false);
    }
  };
  const tooMuch = amount !== null && read?.done && read.value !== null && amount > read.value;
  const intoReserve = !tooMuch && amount !== null && read?.done && read.value !== null && read.value - amount < reserve;
  const amountInvalid = amountText.trim() !== "" && amount === null;

  // ── What the old drawing worked out or wrote inline ─────────────────────────
  /** Nothing typed yet, Relay is being asked, it refused (`current.reason`), or there is a price. */
  const phase: "no-amount" | "loading" | "error" | "ok" = current?.status ?? "no-amount";
  const balanceText = balanceLine(source, from, fromValid, read);
  const reserveText = reserveLine(source, reserve, gasAside);
  const maxBlocked = max?.kind !== "ok" || maxBusy;
  /** Asks Relay for this same amount again: after a refusal, or because the price is old. */
  const priceAgain = () => setRefresh((n) => n + 1);
  /** Where the owner signs. Null without a price: there is nothing to sign then. */
  const relayHref = priced ? relayDeepLink(source, priced.amountIn, agent) : null;
  /** On the same press that opens `relayHref`: from here on the deposit is watched for. */
  const leave = () => { if (priced) onLeave(priced); };
  /** What the agent needs besides, to pay for its own trades; null when it needs nothing. */
  const gasAsk = priced ? agentGasAsk({ source, quote: priced, agent, balances, gasSponsored }) : null;

  return {
    phase, sourceId, setSourceId, source, fromText, setFromText, amountText, setAmountText, from, fromValid, amount, read,
    current, priced, reserve, agentGas, needsGas, gasAside, max, onMax, maxBusy, maxError, tooMuch, intoReserve, amountInvalid,
    balanceText, reserveText, maxBlocked, priceAgain, relayHref, leave, gasAsk,
  };
}

function balanceLine(source: DepositSource, from: string, fromValid: boolean, read: BalanceRead | null): string {
  if (from === "") return "Add the wallet you're sending from to use Max.";
  if (!fromValid) return source.family === "evm" ? "That isn't an Ethereum-style address (0x and 40 characters)." : "That isn't a Solana address.";
  if (!read || !read.done) return "Reading this wallet's balance…";
  if (read.value === null) return `Couldn't read this wallet's ${source.asset} on ${source.network}, so Max is off. Type an amount instead.`;
  return `This wallet holds ${formatAmount(read.value, source.decimals, source.inputDecimals)} ${source.asset} on ${source.network}.`;
}

/**
 * Relay's dollar figure through the app's one money formatter, so the symbol
 * sits where the owner's locale puts it. Truncated to whole cents first, so it
 * never shows more than Relay said. "<$0.01" for dust, nothing when Relay
 * gave no figure.
 */
export function usd(text: string | null): string {
  const micros = usdMicrosOf(text);
  if (micros === null) return "";
  if (micros > 0n && micros < 10_000n) return `<${formatUsd(0.01)}`;
  return formatUsd(Number(micros / 10_000n) / 100);
}

/**
 * THE AGENT'S OWN FEES. A converted deposit is USDG, and USDG cannot pay for a
 * trade (live-blocker.ts, `no-gas`). So the panel asks for about $6 of ETH, but
 * only where the agent's ETH reads zero. Where that read failed, it says it
 * could not tell and offers the same top-up, rather than ask for money that may
 * already be there or keep quiet about a stall that may be coming.
 */
function agentGasAsk({ source, quote, agent, balances, gasSponsored }: {
  source: DepositSource; quote: DepositQuote; agent: string; balances?: GrantBalances; gasSponsored?: boolean | null;
}) {
  const gas = agentGasOf(balances?.ethWei, gasSponsored);
  if (gas.kind === "ok" || gas.kind === "sponsored") return null;
  const topup = amountForUsd(source, quote.amountIn, quote.amountInUsd);
  const why = gas.kind === "empty"
    ? "Your agent has no ETH, and every trade pays a network fee in ETH."
    : "We couldn't read your agent's ETH just now. If it has none, it can't pay for a trade.";
  /** Robinhood Chain's own ETH goes straight to the agent's address; any other is converted on Relay, once it is priced. */
  const direct = source.relayChainId === ROBINHOOD_CHAIN_ID;
  const amount = topup === null ? null : formatAmount(topup, source.decimals, source.inputDecimals);
  return { why, topup, amount, direct, href: direct || topup === null ? null : relayDeepLink(source, topup, agent, "ETH") };
}
