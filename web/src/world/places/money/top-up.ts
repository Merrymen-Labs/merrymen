"use client";
/**
 * ABOUT $2 OF ETH FOR THE NETWORK FEES, out of whatever somebody has: how much of it that is by Relay's own price, and
 * the page on Relay where they sign it. It asks for a price and moves nothing. The dollars go another way (useConvert.ts).
 */
import { useEffect, useState } from "react";
import { amountForUsd, DEPOSIT_SOURCES, formatAmount, parseAmount, type SourceId } from "@/lib/deposit-math";
import { relayDeepLink, requestRelayPrice } from "@/lib/relay-deposit";

/** Only asked about, never sent: an amount every route has a price for. */
const ASKED = { evm: "0.01", solana: "0.2" } as const;
type Got = { key: string; amount: bigint | null; reason: string | null };

export function useTopUp({ from, agent, fetchImpl }: { /** Null asks nobody. */ from: SourceId | null; agent: string; fetchImpl?: typeof fetch }) {
  const [tries, setTries] = useState(0), [got, setGot] = useState<Got | null>(null), source = from ? DEPOSIT_SOURCES[from] : null, key = `${from}:${tries}:${agent}`;
  useEffect(() => {
    if (!source) return; let live = true;
    void requestRelayPrice({ source, amount: parseAmount(ASKED[source.family], source.decimals)!, agent }, fetchImpl).then((p) => { if (live) setGot({ key, amount: p.ok ? amountForUsd(source, p.quote.amountIn, p.quote.amountInUsd) : null, reason: p.ok ? null : p.reason }); });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = got?.key === key ? got : null, amount = now?.amount ?? null;
  return {
    phase: !source ? "none" as const : !now ? "loading" as const : amount === null ? "error" as const : "ok" as const, source, reason: now?.reason ?? null,
    text: source && amount !== null ? formatAmount(amount, source.decimals, source.inputDecimals) : null,
    /** Where it is signed. Null without a price. */
    href: source && amount !== null ? relayDeepLink(source, amount, agent, "ETH") : null, again: () => setTries((n) => n + 1),
  };
}
