/**
 * A CHART FOR ANYBODY WHO ASKS: the past prices of one market of our perps venue. Public, asks for no wallet and tells
 * nothing about any owner. The prices are read once for everybody and kept until the next bar closes.
 */
import { NextResponse } from "next/server";
import { readPublicChart } from "@/lib/perps-market-data";
import { CHART_WINDOWS, type ChartBar, type ChartWindow } from "@/lib/perps-chart-data";
import { walletNotSupported } from "@/lib/route-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** After the last hole: prices are never joined over one, and one lost bar three weeks ago does not hide the rest. */
function unbroken(bars: readonly ChartBar[], stepMs: number): readonly ChartBar[] {
  let from = bars.length - 1; while (from > 0 && bars[from]!.timeMs - bars[from - 1]!.timeMs === stepMs) from--; return bars.slice(from);
}

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const q = new URL(req.url).searchParams, name = (q.get("market") ?? "").toUpperCase(), window = q.get("window") ?? "30d", once = q.getAll("market").length === 1 && q.getAll("window").length < 2 && [...q.keys()].every((k) => k === "market" || k === "window");
  const chart = once && /^[A-Z0-9]{1,12}$/.test(name) && Object.hasOwn(CHART_WINDOWS, window) ? await readPublicChart(name, window as ChartWindow, Date.now()) : null;
  if (!chart) return NextResponse.json({ error: "We have no chart of that." }, { status: 404 });
  const { data, venueSymbol } = chart, { stepMs } = CHART_WINDOWS[window as ChartWindow], left = (data.asOfMs ?? 0) + stepMs - Date.now();
  // "Could not be read" is said as such: an empty chart would look like a market that stands still. So would one that ends long ago.
  if (data.state !== "ok" || !data.bars.length || data.asOfMs === null || left < -5 * stepMs) return NextResponse.json({ error: "The prices can't be read right now." }, { status: 503, headers: { "cache-control": "no-store" } });
  const stale = data.stale || left <= 0;
  return NextResponse.json({ market: name, venueSymbol, window, stale, asOfMs: data.asOfMs, bars: unbroken(data.bars, stepMs) }, { headers: { "cache-control": stale ? "no-store" : `public, max-age=${Math.min(30, Math.floor(left / 1000))}` } });
}
