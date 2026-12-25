/** A HISTORY AS LAND: where its ridge runs, where nought lies, and which moment is under a finger. Pure. */
import { clamp, dice, f1 } from "../../kit/hand";

/** `v` is how far it had grown since the first moment shown: 0.1 is 10 percent. `at` is null when nobody kept the time. */
export interface Moment { v: number; at: number | null }
export interface Ground { points: { x: number; y: number }[]; ridge: string; land: string; zero: number }

/** Since the first moment of what is shown, as the sentence under the picture says. The times fit only when there is one for each. */
export function momentsOf(values: readonly number[], times: readonly number[] | null): Moment[] {
  const first = values[0]; if (first === undefined || !(first > 0)) return []; return values.map((g, i) => ({ v: g / first - 1, at: times && times.length === values.length ? times[i]! : null }));
}
/** A quiet week must not look like a mountain: the picture is never less than four percent high. */
export function groundOf(m: readonly Moment[], w: number, h: number, o: { top: number; foot: number; side: number }): Ground {
  const vs = m.map((x) => x.v), hi = Math.max(0, ...vs), lo = Math.min(0, ...vs), more = Math.max(0, 0.04 - (hi - lo)) / 2, top = hi + more, base = lo - more, y = (v: number) => o.top + ((top - v) / (top - base)) * (h - o.top - o.foot);
  const points = m.map((x, i) => ({ x: o.side + (m.length > 1 ? i / (m.length - 1) : 0.5) * (w - o.side * 2), y: y(x.v) }));
  const line = points.length ? `M-6 ${f1(points[0]!.y)}${points.map((p) => `L${f1(p.x)} ${f1(p.y)}`).join("")}L${f1(w + 6)} ${f1(points.at(-1)!.y)}` : ""; return { points, ridge: line, land: line && `${line}L${f1(w + 6)} ${f1(h + 6)}L-6 ${f1(h + 6)}Z`, zero: y(0) };
}
export const under = (g: Ground, x: number): number => { let best = 0; g.points.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(g.points[best]!.x - x)) best = i; }); return best; };
/** Hills far away: always the same ones for the same agent. */
export function farHill(w: number, h: number, seed: number, y: number, amp: number): string {
  const p: string[] = []; for (let x = -6; x <= w + 6; x += 14) p.push(`${f1(x)} ${f1(y + Math.sin(x * 0.013 + seed) * amp + Math.sin(x * 0.031 + seed * 2.7) * amp * 0.45)}`); return `M${p.join("L")}L${w + 6} ${h + 6}L-6 ${h + 6}Z`;
}
/** Tufts of grass along the ridge, a few, at places that never change. */
export function tufts(g: Ground, seed: number, n: number): string {
  let d = ""; if (g.points.length < 2) return d; for (let i = 0; i < n; i++) { const k = clamp(Math.floor(dice(seed, i) * (g.points.length - 1)), 0, g.points.length - 2), a = g.points[k]!, b = g.points[k + 1]!, q = dice(seed, i + 40), x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q; for (const s of [-1, 0, 1]) d += `M${f1(x + s * 2.4)} ${f1(y + 1)}L${f1(x + s * 5.2)} ${f1(y - 7 - dice(seed, i + 80 + s) * 5)}`; } return d;
}
