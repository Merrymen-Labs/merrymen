/** Server-only shared cache. Contains public market facts, never account data. */
import { perpMarketByKey, type PerpMarketSpec } from "@merrymen/core";
import { merrymenHome } from "@merrymen/home";
import { createLighterApi } from "../../../worker/src/perps/api";
import { lighterFeedPath, readLighterFeed } from "../../../worker/src/perps/feed-reader";
import type { MarkCandle } from "../../../worker/src/perps/markets";
import { createPublicReadCache } from "./public-perps-chart-cache";
import { CHART_WINDOWS, candlesFromVenue, chartCandleCacheMs, chartResponse, type ChartQuery, type ChartResponse } from "./perps-chart-data";
const specs = createPublicReadCache<PerpMarketSpec>();
const candles = createPublicReadCache<readonly MarkCandle[]>();
export async function readPerpsMarketSpec(marketKey: string, nowMs: number): Promise<PerpMarketSpec | null> {
  const market = perpMarketByKey(marketKey);
  if (!market) return null;
  const home = merrymenHome();
  const feed = readLighterFeed(lighterFeedPath(home), nowMs)?.markets.get(market.marketId);
  if (feed && nowMs >= feed.specObservedAt && nowMs - feed.specObservedAt <= 15 * 60_000) return feed.spec;
  return specs.read(`${home}:${market.marketId}`, nowMs, 60_000, async () => {
    const result = await createLighterApi({ home, budgetKey: "public", timeoutMs: 4_500 }).orderBookDetails(market.marketId);
    return result.ok ? result.value.markets.get(market.marketId)?.spec ?? null : null;
  });
}
type CandleSource = Pick<PerpMarketSpec, "marketId" | "priceDecimals">;

export function readPerpsMarketCandles(q: ChartQuery, nowMs: number, spec: PerpMarketSpec | null) {
  return readCandles(q, nowMs, spec);
}

async function readCandles(q: ChartQuery, nowMs: number, spec: CandleSource | null): Promise<ChartResponse["candles"]> {
  const blank = chartResponse(q, "unreadable", nowMs).candles;
  if (!spec) return blank;
  const home = merrymenHome(), { durationMs, stepMs, resolution, countBack } = CHART_WINDOWS[q.window];
  try {
    const bars = await candles.read(`${home}:${spec.marketId}:${resolution}:${spec.priceDecimals}:${Math.floor(nowMs / stepMs)}`, nowMs, stepMs, async () => {
      const result = await createLighterApi({ home, budgetKey: "public", timeoutMs: 4_500 }).markPriceCandles({
        marketId: spec.marketId, resolution, priceDecimals: spec.priceDecimals,
        startSec: Math.floor(Math.floor((nowMs - durationMs) / stepMs) * stepMs / 1000), endSec: Math.floor(nowMs / 1000), countBack,
      });
      return result.ok && result.value.resolution === resolution ? result.value.candles : null;
    }, rows => chartCandleCacheMs(rows, stepMs, nowMs));
    return candlesFromVenue(bars, q, spec.priceDecimals, nowMs);
  } catch { return blank; }
}

/** Coins that have a chart and are not in the list of what we trade. Pepe is quoted by the thousand there. */
const CHART_ONLY = new Map([["DOGE", { marketId: 4121, symbol: "DOGE" }], ["PEPE", { marketId: 4120, symbol: "1000PEPE" }]]);
const chartOnly = createPublicReadCache<CandleSource>();
function chartOnlySource({ marketId, symbol }: { marketId: number; symbol: string }, nowMs: number) {
  const home = merrymenHome();
  return chartOnly.read(`${home}:${marketId}:${symbol}`, nowMs, 60_000, async () => {
    const result = await createLighterApi({ home, budgetKey: "public", timeoutMs: 4_500 }).orderBookDetails(marketId);
    if (!result.ok) return null;
    // The number, the name, a perp (only those get a venueStatus) and traded today: or the chart could be another coin's.
    const rows = result.value.refused.filter((r) => r.marketId === marketId || r.symbol === symbol), row = rows[0], decimals = result.value.decimals.get(marketId);
    return decimals && rows.length === 1 && row?.marketId === marketId && row.symbol === symbol && row.venueStatus === "active" ? { marketId, priceDecimals: decimals.priceDecimals } : null;
  });
}

/** Null: there is no such chart. Nothing in it comes from an owner. */
export async function readPublicChart(name: string, window: ChartQuery["window"], nowMs: number) {
  const key = `${name}-PERP`, only = CHART_ONLY.get(name), market = only ?? perpMarketByKey(key);
  if (!market) return null;
  const source = await (only ? chartOnlySource(only, nowMs) : readPerpsMarketSpec(key, nowMs)).catch(() => null);
  return { venueSymbol: market.symbol, data: await readCandles({ market: key, book: "paper", window }, nowMs, source) };
}
