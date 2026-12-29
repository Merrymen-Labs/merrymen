/** WHAT THE CHART SAYS, for the page and for the voice alike: both read the same sentences, so nobody hears what does not stand there. Pure. */
import { usdFixed } from "@/lib/format";
import { CHART_STEP, readChart, validChartBars, type Candle, type Zone } from "../../logic/chart-reading";
import type { Say } from "../../words";
import { changeSaid } from "../market/figures";
import { nameOf, type CHART } from "./words-chart";

/** `late`: when it was sent, the newest candle was not in it yet. */
export type Series = { asOfMs: number; bars: Candle[]; late: boolean };
export type ChartReply = Series | "none" | "unread";
/** A clock that is a little behind ours is no reason to show nothing just after a candle has closed. */
const CLOCK_MS = 5 * 60_000;

/** Only the market that was asked for, in the unit we name, on whole candles up to the time it says. */
export function chartReply(data: unknown, market: string, nowMs: number): ChartReply {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>, bars = d.bars as Candle[], asOfMs = d.asOfMs;
  if (d.market !== market || d.venueSymbol !== (market === "PEPE" ? "1000PEPE" : market) || d.window !== "30d" || typeof d.stale !== "boolean" || typeof asOfMs !== "number" || asOfMs > nowMs + CLOCK_MS) return "unread";
  return validChartBars(bars) && bars.at(-1)!.timeMs + CHART_STEP === asOfMs ? { asOfMs, bars, late: d.stale } : "unread";
}
export const isOld = (s: Series, nowMs: number) => s.late || nowMs - s.asOfMs >= CHART_STEP;

/** Whole dollars from a thousand on, cents from one, four digits that say something below it. */
const placesOf = (n: number) => (n >= 1_000 ? 0 : n >= 1 ? 2 : Math.min(18, 3 - Math.floor(Math.log10(n))));
export const chartPrice = (n: number, places = placesOf(n)) => usdFixed(n, places);
/** A place with its numbers as they are written: with as many digits as it takes that no two of them, nor the price of now, look the same. */
export type Band = Zone & { a: string; b: string; c: string; mid: number; tag: string };
function band(z: Zone | null, price: number): Band | null {
  if (!z) return null; const mid = (z.from + z.to) / 2, all = [...new Set([z.from, mid, z.to, z.wrongAt, price])]; let places = placesOf(price);
  while (places < 18 && new Set(all.map((n) => chartPrice(n, places))).size < all.length) places++;
  return { ...z, mid, a: chartPrice(z.from, places), b: chartPrice(z.to, places), c: chartPrice(z.wrongAt, places), tag: chartPrice(mid, places) };
}

type Words = Say<typeof CHART>;
export function chartCopy(s: Series, market: string, sides: boolean, say: Words, old = false) {
  const { bars } = s, name = nameOf(market), close = bars.at(-1)!.close, days = Math.round(bars.length / 6), then = bars.at(-7), thousand = market === "PEPE";
  const moved = (from: number, up: "upDay" | "upMonth", down: "downDay" | "downMonth", even: "evenDay" | "evenMonth") => changeSaid((close / from - 1) * 100, { up: say(up, { days, pct: "{by}" }), down: say(down, { days, pct: "{by}" }), same: say(even, { days }), unread: "" });
  const closed = say("closed", { name: thousand ? say("thousand") : name, price: chartPrice(close) }), one = thousand ? say("one", { price: chartPrice(close / 1_000) }) : "";
  const picture = say("picture", { name: thousand ? say("thousand") : name, days: Math.max(1, days), low: chartPrice(Math.min(...bars.map((b) => b.low))), high: chartPrice(Math.max(...bars.map((b) => b.high))) });
  const reading = readChart(bars), note = old ? say("old") : "";
  if (!sides || old || !reading) {
    const few = sides && !old, under = few ? [closed] : [one, then ? moved(then.close, "upDay", "downDay", "evenDay") : "", days > 1 ? moved(bars[0]!.open, "upMonth", "downMonth", "evenMonth") : ""].filter(Boolean), headline = few ? say("few") : closed;
    return { headline, under: under.join(" "), note, picture, close, reads: !!reading, levels: null, speech: old ? null : [headline, ...under].join(" ") };
  }
  const { right, of } = reading.record, long = band(reading.long, close), short = band(reading.short, close), headline = say(reading.lean, { name });
  const under = [reading.lean === "wait" ? say("waitWhy") : "", of ? say("record", { right, of }) : say("noRecord"), of && right / of < 0.6 ? say("coin") : ""].filter(Boolean).join(" ");
  const lower = (thousand && (long || short) ? `${say("bundle")} ` : "") + (long ? say("longAt", { a: long.a, b: long.b, c: long.c }) : say("noLong")), upper = short ? say("shortAt", { a: short.a, b: short.b, c: short.c }) : say("noShort");
  return { headline, under, note, picture, close, reads: true, levels: { long, short, lower, upper, small: [closed, of ? say("counts") : "", say("only")].filter(Boolean).join(" ") }, speech: [headline, under, lower, upper].join(" ") };
}
