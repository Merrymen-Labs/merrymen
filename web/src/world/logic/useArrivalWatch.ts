"use client";

/**
 * MONEY ON ITS WAY, WITHOUT ITS DRAWING: which deposit the owner left to sign,
 * and what the agent's balance says about it since. Moved word for word out of
 * terminal/DepositWays.tsx, which now draws from here. It asks nobody and moves
 * nothing: it compares two readings the page already has. See README.md,
 * "Money, permission, stop".
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { GrantBalances } from "@/lib/grant-balances";
import { RELAY_ACTIVITY_URL, ROBINHOOD_CHAIN_ID, usdgText, type DepositQuote } from "@/lib/relay-deposit";
import { arrivalOf, balanceOf, settleWatch, type Arrival, type ArrivalWatch } from "@/lib/deposit-arrival";

export function useArrivalWatch({ agent, chainId, balances, now = Date.now }: {
  /** The agent's smart account: the only recipient any way here names. */
  agent: string;
  chainId: number;
  balances?: GrantBalances;
  /** Injected in tests. */
  now?: () => number;
}) {
  const [watch, setWatch] = useWatch(agent, now);
  const network = chainId === ROBINHOOD_CHAIN_ID ? "Robinhood Chain" : `chain ${chainId}`;
  // Conversions price into USDG on Robinhood Chain mainnet. On any other
  // network they would deliver to an address that is not this agent, so they
  // are not offered at all.
  const converts = chainId === ROBINHOOD_CHAIN_ID;
  const agentUsdg = balanceOf(balances?.cashUsdg);
  const startWatch = (quote: DepositQuote) => setWatch({
    baseline: agentUsdg,
    minOut: quote.minOut,
    openedAt: now(),
  });
  // Once a reading shows the deposit, the watch keeps it (and so does a reload):
  // the agent trading that USDG afterwards doesn't make the deposit missing.
  useEffect(() => {
    if (!watch) return;
    const next = settleWatch(watch, agentUsdg, now());
    if (next !== watch) setWatch(next);
  }, [watch, agentUsdg]); // eslint-disable-line react-hooks/exhaustive-deps
  /** They have seen it, or stopped waiting: the watch is forgotten, here and in this tab. */
  const stopWatching = () => setWatch(null);

  return { network, converts, agentUsdg, watch, setWatch, startWatch, stopWatching };
}

/** What the agent's balance says about the deposit the owner left to sign. */
export function useArrival({ watch, current, now }: { watch: ArrivalWatch; current: bigint | null; now: () => number }) {
  const [, tick] = useState(0);
  const arrival = arrivalOf(watch, current, now());
  const settled = arrival.kind === "arrived";
  useEffect(() => {
    if (settled) return;
    const timer = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(timer);
  }, [settled]);
  /** Where to find the request on Relay, when that is the next place to look; null otherwise. */
  const lookOnRelay = arrival.kind === "late" || arrival.kind === "partial" || arrival.kind === "no-baseline" ? RELAY_ACTIVITY_URL : null;

  return { arrival, settled, text: arrivalText(arrival, watch), lookOnRelay };
}

export function arrivalText(arrival: Arrival, watch: ArrivalWatch): string {
  const min = `${usdgText(watch.minOut)} USDG`;
  switch (arrival.kind) {
    case "arrived": return `Arrived: ${usdgText(arrival.rise)} USDG reached your agent.`;
    case "partial": return `Some USDG arrived (${usdgText(arrival.rise)}), less than the ${min} minimum. Your agent may have traded in the same minute, or this is a different transfer. Check your request on Relay.`;
    case "waiting": return `Watching for at least ${min} to reach your agent. Relay usually delivers within a minute of signing, and this balance refreshes on its own.`;
    case "late": return `Nothing has arrived after 15 minutes. If you signed on Relay, open your request there: a fill that doesn't complete is refunded to the wallet you sent from.`;
    case "unread": return `We couldn't read your agent's balance just now. That's our read failing, not your deposit. Still watching for ${min}.`;
    case "no-baseline": return `We couldn't read your agent's balance before you left, so we can't tell when this deposit lands.${arrival.current === null ? "" : ` Its balance now: ${usdgText(arrival.current)} USDG.`} Check your request on Relay.`;
  }
}

/**
 * The watch survives a reload of this tab for a day. A phone that drops a
 * background tab while the owner signs on Relay would otherwise come back to a
 * panel that forgot what it was waiting for. Session storage only: it never
 * leaves the browser, and a storage failure just means no memory.
 */
const WATCH_TTL_MS = 24 * 60 * 60_000;
function useWatch(agent: string, now: () => number): [ArrivalWatch | null, (next: ArrivalWatch | null) => void] {
  const key = `merrymen:deposit-watch:${agent.toLowerCase()}`;
  const [watch, setState] = useState<ArrivalWatch | null>(() => loadWatch(key, now()));
  const keyRef = useRef(key);
  keyRef.current = key;
  const set = useMemo(() => (next: ArrivalWatch | null) => {
    setState(next);
    try {
      if (next) sessionStorage.setItem(keyRef.current, JSON.stringify({ baseline: next.baseline?.toString() ?? null, minOut: next.minOut.toString(), openedAt: next.openedAt, arrived: next.arrived?.toString() ?? null }));
      else sessionStorage.removeItem(keyRef.current);
    } catch { /* no memory, no harm */ }
  }, []);
  return [watch, set];
}

function loadWatch(key: string, at: number): ArrivalWatch | null {
  try {
    if (typeof sessionStorage === "undefined") return null;
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { baseline?: unknown; minOut?: unknown; openedAt?: unknown; arrived?: unknown };
    const digits = (v: unknown) => (typeof v === "string" && /^\d+$/.test(v) ? BigInt(v) : null);
    const minOut = digits(parsed.minOut);
    const openedAt = typeof parsed.openedAt === "number" ? parsed.openedAt : NaN;
    if (minOut === null || !Number.isFinite(openedAt) || at - openedAt > WATCH_TTL_MS) return null;
    return { baseline: parsed.baseline === null ? null : digits(parsed.baseline), minOut, openedAt, arrived: digits(parsed.arrived) };
  } catch {
    return null;
  }
}
