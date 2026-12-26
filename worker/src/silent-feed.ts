/**
 * A STOCK WHOSE PRICE FEED GIVES NO ANSWER keeps the price the feed last gave.
 *
 * A holding without a price is not worth nothing, so a check that has none for
 * it ends before anything is decided. That is right for a moment. For a feed
 * that stays silent it means that whoever holds this one stock can sell nothing
 * at all, for as long as the feed is silent.
 *
 * What the feed said last is on record: it stands in the row of the holding,
 * written at the last check that was whole (store.ts, `lastFeedPrices`). Taken
 * as an OLD price it is what every stock has at the weekend: the holding counts
 * in what the account is worth, its own stop and its take-profit wait, and
 * everything else goes on.
 *
 * ONLY WHAT IS HELD, and only for what it is worth. The prices that a desk looks
 * at stay without one, so nothing is bought at it. A check in which NO feed
 * answered is ended earlier (snapshot.ts, `unreadable`), and a stock with
 * nothing on record waits as before.
 */
import type { PriceQuote, StockToken } from "../../packages/core/src/index";

export async function withLastSaid(
  prices: ReadonlyMap<string, PriceQuote>,
  watched: readonly StockToken[],
  lastSaid: () => Promise<ReadonlyMap<string, bigint>>,
): Promise<{ worth: ReadonlyMap<string, PriceQuote>; silent: string[] }> {
  const missing = watched.filter((t) => t.chainlinkFeed !== null && !prices.has(t.symbol));
  if (missing.length === 0) return { worth: prices, silent: [] };
  const said = await lastSaid().catch(() => new Map<string, bigint>());
  const worth = new Map(prices);
  const silent: string[] = [];
  for (const { symbol } of missing) {
    const price8 = said.get(symbol) ?? 0n;
    if (price8 <= 0n) continue;
    worth.set(symbol, { price8, stale: true, source: "chainlink" });
    silent.push(symbol);
  }
  return { worth, silent };
}

export function silentFeedNotice(symbols: readonly string[]): string {
  const one = symbols.length === 1;
  return `The price feed${one ? "" : "s"} of ${symbols.join(" and ")} give${one ? "s" : ""} no answer. What you hold of ${one ? "it" : "them"} ` +
    `counts at the price the feed last gave, and ${one ? "its" : "their"} own stop and take-profit wait until it answers again. Everything else goes on.`;
}
