/**
 * WHAT USUALLY BECAME OF COINS LIKE THIS ONE, and which coins are like those that were counted. We counted new coins on
 * Solana from 1 to 21 September 2026, each from the first moment at which it had been traded busily:
 * trades in 45 of the last 60 steps of 40 to 47 seconds (about half an hour after its start), 100 SOL traded, 20 sales. Lost means that nobody bought it back, or for less
 * than half. Only what the finder really knows is held against that, and where something is missing nothing is said:
 * a coin without a sentence is one we know nothing of, and never one that is fine. Pure.
 */
import { CHAINS, type CoinNow } from "@merrymen/core";

export type Counted = "new" | "hand";
type Of = Pick<CoinNow, "chain" | "class" | "address" | "launchpad" | "madeAt" | "usd1h" | "buys1h" | "sells1h">;
/** 100 SOL were about $10,000 in those weeks. Nobody tells us in how many minutes there was a trade; with fewer than 120 in the hour, spread evenly, it was not three of four. */
const USD = 10_000, SALES = 20, TRADES = 120, HOUR = 3_600;
const busy = (usd: number | null, buys: number | null, sells: number | null): boolean => usd !== null && buys !== null && sells !== null && usd >= USD && sells >= SALES && buys + sells >= TRADES;
/** Of the exchanges that were counted, those that the finder tells apart. */
const VENUES: ReadonlySet<string> = new Set(["pumpswap", "orca"]);

/** Nine in ten of the new ones were between half an hour and an hour old when they were looked at. An older one has already outlived many of them. */
export const mayBeNew = (c: Of, nowS: number): boolean => c.chain === CHAINS.solana && c.class === "meme" && c.madeAt !== null && nowS - c.madeAt >= HOUR / 2 && nowS - c.madeAt <= HOUR && busy(c.usd1h, c.buys1h, c.sells1h);
export const wasCounted = (venue: string | null): boolean => venue !== null && VENUES.has(venue);

/** `venue`: the exchange its price is from. Of coins older than a day we counted days and not coins, so nothing is said of them. */
export function countedAs(c: Of, venue: string | null, nowS: number): Counted | null {
  if (!wasCounted(venue) || !mayBeNew(c, nowS)) return null;
  // An address of pump.fun's own ends in "pump": then its launch is only not told, and nobody can say that there was none.
  return venue === "pumpswap" && c.launchpad === null && !c.address.endsWith("pump") ? "hand" : "new";
}
