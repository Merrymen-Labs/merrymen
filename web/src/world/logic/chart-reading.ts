/**
 * HOW THE AGENT READS A CHART, worked out here from the prices themselves and from nothing else. Pure.
 *
 * It says which way it leans, where it would go long and where short, and what would prove it wrong. And always how often
 * the same reading was right before, on this very chart: every past day is read with only what was known on that day.
 */
export type Candle = { timeMs: number; open: number; high: number; low: number; close: number };
export type Zone = { from: number; to: number; /** How often the price turned round there. */ turned: number; /** Beyond this the idea was wrong. */ wrongAt: number };
export type Reading = { lean: "long" | "short" | "wait"; price: number; long: Zone | null; short: Zone | null; record: { right: number; of: number; days: number } };

const DAY = 86_400_000;
/** Up, down or neither: this week, the last two weeks and the last four, each with one voice; a stretch that is not there has none. */
export function leanAt(bars: readonly Candle[], i: number): "long" | "short" | "wait" {
  const now = bars[i]; if (!now) return "wait"; let sum = 0, votes = 0;
  for (const days of [7, 14, 28]) { const from = now.timeMs - days * DAY; if (bars[0]!.timeMs > from) continue; let k = i; while (k > 0 && bars[k]!.timeMs > from) k--; const then = bars[k]!.close; if (!(then > 0)) continue; sum += Math.sign(now.close / then - 1); votes++; }
  return !votes || Math.abs(sum / votes) < 0.5 ? "wait" : sum > 0 ? "long" : "short";
}
/** The middle size of a bar, so that "near" means the same on a calm chart and on a wild one. */
export function reach(bars: readonly Candle[]): number { const s = bars.slice(-60).map((b) => b.high - b.low).filter((x) => x > 0).sort((a, b) => a - b); return s.length ? s[s.length >> 1]! : 0; }

/** Where the price turned round most often, on one side of today's price. */
function zone(bars: readonly Candle[], price: number, side: "long" | "short", r: number): Zone | null {
  const W = 3, turns: number[] = [];
  for (let i = W; i < bars.length - W; i++) { const v = side === "long" ? bars[i]!.low : bars[i]!.high; let edge = true; for (let k = i - W; k <= i + W && edge; k++) if (side === "long" ? bars[k]!.low < v : bars[k]!.high > v) edge = false; if (edge && (side === "long" ? v < price : v > price)) turns.push(v); }
  let best: number[] = []; for (const v of turns) { const near = turns.filter((x) => Math.abs(x - v) <= r); if (near.length > best.length || (near.length === best.length && near.length && Math.abs(v - price) < Math.abs(best[0]! - price))) best = near; }
  if (!best.length) return null; const from = Math.min(...best), to = Math.max(...best), least = r / 4, mid = (from + to) / 2, a = Math.min(from, mid - least), b = Math.max(to, mid + least);
  return { from: side === "short" ? Math.max(a, price) : a, to: side === "long" ? Math.min(b, price) : b, turned: best.length, wrongAt: side === "long" ? a - r : b + r };
}

/** Null when there is too little to read: an agent that knows nothing says nothing. */
export function readChart(bars: readonly Candle[]): Reading | null {
  const ok = bars.filter((b) => [b.open, b.high, b.low, b.close].every((x) => Number.isFinite(x) && x > 0)); if (ok.length < 40 || ok.at(-1)!.timeMs - ok[0]!.timeMs < 10 * DAY) return null;
  const price = ok.at(-1)!.close, r = reach(ok); let right = 0, of = 0, last = -Infinity;
  // One reading a day, each judged by the price a day later, so that no day is counted twice.
  for (let i = 0; i < ok.length; i++) { const at = ok[i]!.timeMs; if (at - last < DAY) continue; const lean = leanAt(ok, i); if (lean === "wait") continue; const next = ok.find((b, k) => k > i && b.timeMs >= at + DAY); if (!next) break; last = at; of++; if ((next.close > ok[i]!.close) === (lean === "long") && next.close !== ok[i]!.close) right++; }
  return { lean: leanAt(ok, ok.length - 1), price, long: zone(ok, price, "long", r), short: zone(ok, price, "short", r), record: { right, of, days: Math.round((ok.at(-1)!.timeMs - ok[0]!.timeMs) / DAY) } };
}
