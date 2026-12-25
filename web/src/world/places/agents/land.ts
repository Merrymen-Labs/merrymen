/** A HISTORY AS LAND: where its ridge runs, where nought lies, and which moment is under a finger. Pure. */
import { clamp, dice, f1 } from "../../kit/hand";

/** `v` is how far it had grown since the first moment shown: 0.1 is 10 percent. `at` is null when nobody kept the time. */
export interface Moment { v: number; at: number | null }
export interface Ground { points: { x: number; y: number }[]; ridge: string; land: string; zero: number; /** How high anything else lies in the same picture. */ y: (v: number) => number }

/** Since the first moment of what is shown, as the sentence under the picture says. The times fit only when there is one for each. */
export function momentsOf(values: readonly number[], times: readonly number[] | null): Moment[] {
  const first = values[0]; if (first === undefined || !(first > 0)) return []; return values.map((g, i) => ({ v: g / first - 1, at: times && times.length === values.length ? times[i]! : null }));
}
/** A quiet week must not look like a mountain: the picture is never less than four percent high. `also` is what else has to find room in it. */
export function groundOf(m: readonly Moment[], w: number, h: number, o: { top: number; foot: number; side: number; also?: readonly number[] }): Ground {
  const vs = [...m.map((x) => x.v), ...(o.also ?? [])], hi = Math.max(0, ...vs), lo = Math.min(0, ...vs), more = Math.max(0, 0.04 - (hi - lo)) / 2, top = hi + more, base = lo - more, y = (v: number) => o.top + ((top - v) / (top - base)) * (h - o.top - o.foot);
  const points = m.map((x, i) => ({ x: o.side + (m.length > 1 ? i / (m.length - 1) : 0.5) * (w - o.side * 2), y: y(x.v) }));
  // The ridge is drawn from one torn side to the other; the land under it is the page itself.
  const line = points.length ? `M4 ${f1(points[0]!.y)}${points.map((p) => `L${f1(p.x)} ${f1(p.y)}`).join("")}L${f1(w - 4)} ${f1(points.at(-1)!.y)}` : ""; return { points, ridge: line, land: line && `${line}V${f1(h + 2)}H4Z`, zero: y(0), y };
}
export const under = (g: Ground, x: number): number => { let best = 0; g.points.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(g.points[best]!.x - x)) best = i; }); return best; };
/**
 * The page is torn open over the land, up one side, along the top and down the other, and closed below it: the land is the
 * page's own paper. `hole` is what can be seen through, `paper` the torn edge round it, `ink` where the one meets the other.
 * `left` and `right` are how far down the sides go.
 */
export function tear(w: number, left: number, right: number, seed: number): { hole: string; paper: string; ink: string } {
  const far = 9, r = 24, at: [number, number, number, number][] = []; let i = 0; const step = () => 7 + dice(seed, i++) * 9;
  for (let y = left; y > far + r; y -= step()) at.push([far, y, -1, 0]);
  for (let k = 1; k < 4; k++) { const a = (k / 4) * Math.PI * 0.5; at.push([far + r - Math.cos(a) * r, far + r - Math.sin(a) * r, -Math.cos(a), -Math.sin(a)]); }
  for (let x = far + r; x < w - far - r; x += step()) at.push([x, far, 0, -1]);
  for (let k = 1; k < 4; k++) { const a = (k / 4) * Math.PI * 0.5; at.push([w - far - r + Math.sin(a) * r, far + r - Math.cos(a) * r, Math.sin(a), -Math.cos(a)]); }
  for (let y = far + r; y < right; y += step()) at.push([w - far, y, 1, 0]); at.push([w - far, right, 1, 0]);
  const line = (out: (n: number) => number) => at.map(([x, y, a, b], n) => { const o = out(n); return `${f1(clamp(x + a * o, 1, w - 1))} ${f1(Math.max(1, y + b * o))}`; }), inner = line((n) => (dice(seed, n + 300) - 0.5) * 3.4), outer = line((n) => 3.2 + dice(seed, n + 600) * 4.6);
  return { hole: `M${inner.join("L")}Z`, paper: `M${outer.join("L")}L${[...inner].reverse().join("L")}Z`, ink: `M${inner.join("L")}` };
}
/** How high the ridge is at any place, also between two moments. */
export function heightAt(g: Ground, x: number): number {
  const p = g.points; if (x <= p[0]!.x) return p[0]!.y; for (let i = 1; i < p.length; i++) { const a = p[i - 1]!, b = p[i]!; if (x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / Math.max(1e-6, b.x - a.x); } return p.at(-1)!.y;
}
/**
 * The chalk line is written on once, as far to the left as the words have room beside the land: under the line where the
 * land stands above it, over it where the land has fallen below. Null: there is room nowhere, so they go to the foot.
 */
export function chalkAt(g: Ground, words: number, w: number): { x: number; over: boolean } | null {
  for (let x = 11; x + words <= w - 84; x += 6) for (const over of [false, true]) { let free = true; for (let q = x - 6; free && q <= x + words + 6; q += 4) { const y = heightAt(g, q); free = over ? y >= g.zero - 2 : y <= g.zero + 2; } if (free) return { x, over }; } return null;
}
/** Hills far away: always the same ones for the same agent. */
export function farHill(w: number, h: number, seed: number, y: number, amp: number): string {
  const p: string[] = []; for (let x = -6; x <= w + 6; x += 14) p.push(`${f1(x)} ${f1(y + Math.sin(x * 0.013 + seed) * amp + Math.sin(x * 0.031 + seed * 2.7) * amp * 0.45)}`); return `M${p.join("L")}L${w + 6} ${h + 6}L-6 ${h + 6}Z`;
}
/** Tufts of grass along the ridge, a few, at places that never change. */
export function tufts(g: Ground, seed: number, n: number): string {
  let d = ""; if (g.points.length < 2) return d; for (let i = 0; i < n; i++) { const k = clamp(Math.floor(dice(seed, i) * (g.points.length - 1)), 0, g.points.length - 2), a = g.points[k]!, b = g.points[k + 1]!, q = dice(seed, i + 40), x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q; for (const s of [-1, 0, 1]) d += `M${f1(x + s * 2.4)} ${f1(y + 1)}L${f1(x + s * 5.2)} ${f1(y - 7 - dice(seed, i + 80 + s) * 5)}`; } return d;
}
