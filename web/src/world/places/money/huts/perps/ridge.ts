/**
 * THE PRICE OF ONE MARKET AS LAND. Its rim goes through the exact price at the end of each step of time. Where nothing
 * was recorded there is no land, and it ends where the last price was seen: nobody has walked further. Pure.
 */
import type { ChartResponse } from "@/lib/perps-chart-data";
import { dice, f1 } from "../../../../kit/hand";

/** How high the picture is, and between which heights the prices lie. */
export const HIGH = 268, TOP = 96, FOOT = 206;
const LEFT = 14, RIGHT = 46, LEDGE = 22;
export const LONG = { "24h": 86_400_000, "7d": 604_800_000, "30d": 2_592_000_000 } as const, STEP = { "24h": 300_000, "7d": 3_600_000, "30d": 14_400_000 } as const;

type Dot = readonly [number, number];
/** One step of time, by the moment it was over. */
export type Walked = { atMs: number; price: number; low: number; high: number; x: number; y: number };
export type Spot = { x: number; y: number; price: number };
export type Ridge = {
  w: number; walked: Walked[]; lands: { soil: string; deep: string; turf: string; blades: string }[]; stones: { x: number; y: number; w: number; h: number; k: number }[];
  /** Where nothing is known: from, to. */
  holes: Dot[]; top: Spot | null; foot: Spot | null;
  x(ms: number): number; y(price: number): number;
  /** How high the land is there; null over a hole. */
  height(x: number): number | null;
};
const line = (p: readonly Dot[]) => p.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L");

export function ridgeOf(data: Pick<ChartResponse, "window" | "generatedAtMs" | "entries"> & { candles: Pick<ChartResponse["candles"], "bars"> }, w: number, seed = 1): Ridge {
  const { bars } = data.candles, step = STEP[data.window], long = LONG[data.window], start = data.generatedAtMs - long;
  const all = [...bars.flatMap((b) => [b.low, b.high]), ...data.entries.map((e) => e.price)], low = all.length ? Math.min(...all) : 0, high = all.length ? Math.max(...all) : 1;
  const x = (ms: number) => LEFT + ((ms - start) / long) * (w - LEFT - RIGHT), y = (p: number) => (high > low ? FOOT - ((p - low) / (high - low)) * (FOOT - TOP) : (TOP + FOOT) / 2);
  // Steps that touch are one piece of land; the first point is the price it began with.
  const runs: { from: number; to: number; rim: Dot[] }[] = [];
  for (const b of bars) { let r = runs[runs.length - 1]; if (!r || b.timeMs > r.to) { r = { from: b.timeMs, to: b.timeMs, rim: [[x(b.timeMs), y(b.open)]] }; runs.push(r); } r.to = b.timeMs + step; r.rim = [...r.rim, [x(r.to), y(b.close)]]; }
  const holes: Dot[] = [], first = runs[0], last = runs[runs.length - 1];
  if (first && first.from > start + step) holes.push([-20, x(first.from)]);
  runs.forEach((r, i) => { const next = runs[i + 1]; if (next) holes.push([x(r.to), x(next.from)]); });
  if (last && data.generatedAtMs > last.to + step) holes.push([x(last.to), w + 20]);

  const lands = runs.map((r, i) => {
    const rim: Dot[] = [...r.rim], [fx, fy] = rim[0]!, [lx, ly] = rim[rim.length - 1]!, begins = i === 0 && r.from <= start + step;
    if (begins) rim.unshift([-14, fy + 1.5]); if (r === last) rim.push([lx + LEDGE, ly + 1]);
    const left = rim[0]!, right = rim[rim.length - 1]!, wide = right[0] - left[0];
    // A broken edge hangs over a little, and bites run down it.
    const face = (at: Dot, into: 1 | -1, k: number): Dot[] => { const out: Dot[] = []; let d = at[1], n = 0; while (d < HIGH + 6) { n++; d += 8 + dice(seed, n + k) * 9; out.push([at[0] + into * Math.min(wide * 0.3, Math.min(24, 2 + n * 2.4) + (dice(seed, n + k + 40) - 0.5) * 8), d]); } return out; };
    const a: Dot[] = begins ? [[-14, HIGH + 8]] : face(left, 1, 10 * i), b = face(right, -1, 500 + 10 * i), under = (d: number, k: number) => rim.filter((_, n) => n % Math.max(1, Math.ceil(rim.length / 90)) === 0 || n === rim.length - 1).map(([px, py], n) => [px, py + d + dice(seed, n + k) * 5] as const);
    let blades = ""; for (let n = 0, px = Math.max(2, left[0] + 3); px < right[0] - 2; n++, px += 7 + dice(seed, n + 700) * 7) { const py = between(rim, px), h = 4 + dice(seed, n + 800) * 6, dx = (dice(seed, n + 900) - 0.5) * 5; if (py !== null) blades += `M${f1(px)} ${f1(py + 1)}Q${f1(px + dx * 0.4)} ${f1(py - h * 0.6)} ${f1(px + dx)} ${f1(py - h)}`; }
    return { soil: `M${line(rim)}L${line(b)}L${line([...a].reverse())}Z`, deep: `M${line(under(42, 100))}L${line(b.slice(-1))}L${line(a.slice(-1))}Z`, turf: `M${line(rim)}L${line([...under(8, 300)].reverse())}Z`, blades };
  });
  const height = (at: number) => { for (const [i, r] of runs.entries()) { const from = r.rim[0]![0], to = r.rim[r.rim.length - 1]![0]; if (at >= (i === 0 ? Math.min(from, 0) : from) && at <= (r === last ? to + LEDGE : to)) return between(r.rim, Math.max(from, Math.min(to, at))); } return null; };
  const stones: Ridge["stones"] = []; for (let i = 0; stones.length < Math.round(w / 60) && i < 80; i++) { const px = 16 + dice(seed, i + 400) * (w - 70), py = height(px), size = 8 + dice(seed, i + 440) * 11; if (py === null || height(px - 14) === null || height(px + 14) === null) continue; const at = py + 30 + dice(seed, i + 480) * (HIGH - py - 62); if (at < HIGH - 34 && stones.every((s) => Math.hypot(s.x - px, s.y - at) > 40)) stones.push({ x: px, y: at, w: size * 1.35, h: size, k: i + 1 }); }
  const spot = (pick: "low" | "high"): Spot | null => { let best: (typeof bars)[number] | null = null; for (const b of bars) if (!best || (pick === "high" ? b.high > best.high : b.low < best.low)) best = b; return best && { x: x(best.timeMs + step / 2), y: y(best[pick]), price: best[pick] }; };
  return { w, lands, stones, holes, x, y, height, top: spot("high"), foot: spot("low"), walked: bars.map((b) => ({ atMs: b.timeMs + step, price: b.close, low: b.low, high: b.high, x: x(b.timeMs + step), y: y(b.close) })) };
}
/** On a line of dots, at this place. */
function between(p: readonly Dot[], x: number): number | null {
  let a = 0, b = p.length - 1; if (b < 0 || x < p[0]![0] || x > p[b]![0]) return null;
  while (b - a > 1) { const m = (a + b) >> 1; if (p[m]![0] <= x) a = m; else b = m; }
  const [ax, ay] = p[a]!, [bx, by] = p[b]!; return bx === ax ? by : ay + ((by - ay) * (x - ax)) / (bx - ax);
}
/** The step whose end is nearest to this moment, or this place. */
export function nearest(walked: readonly Walked[], to: { x: number } | { atMs: number }): number {
  const of = (s: Walked) => ("x" in to ? Math.abs(s.x - to.x) : Math.abs(s.atMs - to.atMs)); let best = -1;
  walked.forEach((s, i) => { if (best < 0 || of(s) < of(walked[best]!)) best = i; }); return best;
}
/** Do these prices reach from one end of the time to the other? Only then may it be said that something happened "in 24 hours". */
export function covers(data: Pick<ChartResponse, "window" | "generatedAtMs"> & { candles: Pick<ChartResponse["candles"], "bars" | "stale"> }): boolean {
  const first = data.candles.bars[0]; return !!first && !data.candles.stale && first.timeMs <= data.generatedAtMs - LONG[data.window] + 2 * STEP[data.window];
}
