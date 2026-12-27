/**
 * A CHART FOR ANYBODY WHO ASKS: the past prices of one market of our perps venue. Public, asks for no wallet and tells
 * nothing about any owner. The prices are read once for everybody and kept until the next bar closes.
 */
import { NextResponse } from "next/server";
import { perpMarketByKey } from "@merrymen/core";
import { readPerpsMarketCandles, readPerpsMarketSpec } from "@/lib/perps-market-data";
import { CHART_WINDOWS, type ChartWindow } from "@/lib/perps-chart-data";
import { walletNotSupported } from "@/lib/route-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const q = new URL(req.url).searchParams, name = (q.get("market") ?? "").toUpperCase(), window = q.get("window") ?? "30d", market = /^[A-Z0-9]{1,12}$/.test(name) ? perpMarketByKey(`${name}-PERP`) : null;
  if (!market || !Object.hasOwn(CHART_WINDOWS, window)) return NextResponse.json({ error: "We have no chart of that." }, { status: 404 });
  const now = Date.now(), at = { market: market.key, book: "paper" as const, window: window as ChartWindow }, candles = await readPerpsMarketCandles(at, now, await readPerpsMarketSpec(market.key, now).catch(() => null));
  // "Could not be read" is said as such: an empty chart would look like a market that stands still.
  if (candles.state !== "ok" || !candles.bars.length) return NextResponse.json({ error: "The prices can't be read right now." }, { status: 503, headers: { "cache-control": "no-store" } });
  return NextResponse.json({ market: market.symbol, window, stale: candles.stale, asOfMs: candles.asOfMs, bars: candles.bars }, { headers: { "cache-control": "public, max-age=30, stale-while-revalidate=120" } });
}
