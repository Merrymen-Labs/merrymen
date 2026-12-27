/**
 * HOW THE AGENT READS A CHART, worked out here from the prices themselves and from nothing else. Pure.
 *
 * It says which way it leans, where it would go long and where short, and what would prove it wrong. And always how often
 * the same reading was right before, on this very chart: every past day is read with only what was known on that day.
 */
export type Candle = { timeMs: number; open: number; high: number; low: number; close: number };
export type Zone = { from: number; to: number; /** How often the price turned round there. */ turned: number; /** Beyond this the idea was wrong. */ wrongAt: number };
export type Reading = { lean: "long" | "short" | "wait"; price: number; long: Zone | null; short: Zone | null; record: { right: number; of: number } };

/** A chart is thirty days in candles of four hours, each beginning on the hour of the world's clock. */
export const CHART_STEP = 4 * 3_600_000;
const DAY = 6, LEAST = 10 * DAY;
/** What the page can write as an amount. */
const amount = (x: number) => Number.isFinite(x) && x >= 1e-18 && x <= Number.MAX_SAFE_INTEGER;

/** One candle after the other and each one possible. A hole is never closed by joining the prices on its two sides. */
export function validChartBars(bars: readonly Candle[]): boolean {
  return Array.isArray(bars) && bars.length > 0 && bars.length <= 30 * DAY && bars.every((b, i) => !!b && Number.isSafeInteger(b.timeMs) && b.timeMs >= 0 && b.timeMs % CHART_STEP === 0 && (i === 0 || b.timeMs - bars[i - 1]!.timeMs === CHART_STEP)
    && [b.open, b.high, b.low, b.close].every(amount) && b.high >= Math.max(b.open, b.close) && b.low <= Math.min(b.open, b.close));
}

/** Up, down or neither: this week, the last two weeks and the last four, each with one voice; a stretch that is not there has none. */
export function leanAt(bars: readonly Candle[], i: number): "long" | "short" | "wait" {
  const now = bars[i]; if (!now) return "wait"; let sum = 0, votes = 0;
  for (const days of [7, 14, 28]) { const then = bars[i - days * DAY]; if (!then) continue; sum += Math.sign(now.close - then.close); votes++; }
  return !votes || Math.abs(sum) * 2 < votes ? "wait" : sum > 0 ? "long" : "short";
}
/** The middle size of a bar, so that "near" means the same on a calm chart and on a wild one. */
export function reach(bars: readonly Candle[]): number { const s = bars.slice(-60).map((b) => b.high - b.low).filter((x) => x > 0).sort((a, b) => a - b); return s.length ? s[s.length >> 1]! : 0; }

/** Where the price turned round most often, on one side of today's price. */
function zone(bars: readonly Candle[], price: number, side: "long" | "short", r: number): Zone | null {
  if (!(r > 0)) return null;
  const W = 3, turns: number[] = [], at = (i: number) => (side === "long" ? bars[i]!.low : bars[i]!.high), beyond = (x: number, v: number) => (side === "long" ? x < v : x > v);
  for (let i = 0; i < bars.length; i++) {
    // The same price several candles long is one turn, not one for each candle.
    const start = i, v = at(i); while (i + 1 < bars.length && at(i + 1) === v) i++;
    if (start < W || i + W >= bars.length || !beyond(v, price)) continue;
    let turn = true; for (let k = 1; k <= W && turn; k++) turn = !beyond(at(start - k), v) && !beyond(at(i + k), v); if (turn) turns.push(v);
  }
  let best: number[] = []; for (const v of turns) { const near = turns.filter((x) => Math.abs(x - v) <= r); if (near.length > best.length || (near.length === best.length && Math.abs(v - price) < Math.abs(best[0]! - price))) best = near; }
  if (!best.length) return null; const low = Math.min(...best), high = Math.max(...best), mid = (low + high) / 2, a = Math.min(low, mid - r / 4), b = Math.max(high, mid + r / 4);
  const z = { from: side === "short" ? Math.max(a, price) : a, to: side === "long" ? Math.min(b, price) : b, turned: best.length, wrongAt: side === "long" ? a - r : b + r };
  return z.from < z.to && [z.from, z.to, z.wrongAt].every(amount) ? z : null;
}

/** Null when there is too little to read: an agent that knows nothing says nothing. */
export function readChart(bars: readonly Candle[]): Reading | null {
  if (!validChartBars(bars) || bars.length <= LEAST) return null;
  const last = bars.length - 1, price = bars[last]!.close, r = reach(bars), record = { right: 0, of: 0 };
  // One reading a day, counted back from today, each judged by the price a day later. A day without a direction has none to judge; a price that stood still proved nobody right.
  for (let i = last - DAY; i >= LEAST; i -= DAY) { const lean = leanAt(bars, i); if (lean === "wait") continue; record.of++; if (Math.sign(bars[i + DAY]!.close - bars[i]!.close) === (lean === "long" ? 1 : -1)) record.right++; }
  return { lean: leanAt(bars, last), price, long: zone(bars, price, "long", r), short: zone(bars, price, "short", r), record };
}
