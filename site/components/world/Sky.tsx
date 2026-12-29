/**
 * THE EVENING, cut out of paper: five bands with uneven edges, the big low sun, clouds, stars, petals in the wind. It is
 * ordinary page that the server sends, and everything that moves in it is moved by the stylesheet.
 */
import type { CSSProperties } from "react";
import { dice, f1 } from "./hand";

const edge = (seed: number, y: number, amp: number) => {
  let d = `M0 ${y}`;
  for (let i = 1; i <= 14; i++) { const x = (i / 14) * 1600, py = y + (Math.sin(i * 1.3 + seed) * 0.6 + Math.sin(i * 2.9 + seed * 2) * 0.4) * amp; d += `Q${(x - 1600 / 28).toFixed(0)} ${f1(y + Math.sin(i * 1.3 - 0.7 + seed) * amp * 1.4)} ${x.toFixed(0)} ${f1(py)}`; }
  return d + "V1000H0Z";
};
const BANDS = ([[1, 264, 12, "#6b4296"], [4, 385, 20, "#c4568a"], [2.2, 545, 16, "#f58268"], [5.1, 680, 12, "#ffc05e"]] as const).map(([seed, y, amp, fill]) => ({ d: edge(seed, y, amp), fill }));
const CLOUDS = [
  ["M22 78c-16 0-20-22-4-27-2-20 24-29 36-14 8-24 46-24 52 2 14-9 34 0 32 18 18 2 16 21 0 21z", 172, 84],
  ["M14 50c-14-1-13-19 3-19 1-17 27-20 34-6 10-10 30-4 30 10 14-1 16 15 2 15z", 106, 56],
  ["M20 62c-20 0-18-24 2-23 4-20 34-22 40-4 12-16 40-12 42 8 9-6 26-2 26 8s-6 11-12 11z", 146, 68],
] as const;
/** The stars lie on two sheets, and it is the sheets that breathe: eighty of them never have to be moved one by one. */
const STARS = [0, 1].map((k) => { let d = ""; for (let i = 0; i < 38; i++) d += `M${f1(2 + dice(i + k * 50, 1) * 96)} ${f1(1 + dice(i + k * 50, 2) ** 1.5 * 57)}h.01`; return d; });
const PETALS = Array.from({ length: 9 }, (_, i) => ({ left: `${f1(4 + dice(i, 31) * 92)}%`, "--s": (0.7 + dice(i, 32) * 0.8).toFixed(2), "--t": `${f1(13 + dice(i, 33) * 12)}s`, "--d": `-${f1(dice(i, 34) * 24)}s`, "--r": `${Math.round(dice(i, 35) * 360)}deg`, "--c": ["#ff9fb8", "#ffc1a0", "#f7809a", "#ffe0c4"][i % 4] }) as CSSProperties);

export function Sky() {
  return <div className="sky" aria-hidden="true">
    <svg className="sky-bands" viewBox="0 0 1600 1000" preserveAspectRatio="none">{BANDS.map((b) => <path key={b.fill} d={b.d} fill={b.fill} />)}</svg>
    {STARS.map((d, k) => <svg key={k} className={`sky-stars s${k}`} viewBox="0 0 100 59" preserveAspectRatio="none"><path d={d} vectorEffect="non-scaling-stroke" /></svg>)}
    <div className="sky-sun" />
    {CLOUDS.map(([d, w, h], i) => <svg key={i} className={`sky-cloud c${i}`} viewBox={`0 0 ${w} ${h}`}><path d={d} /></svg>)}
  </div>;
}
export function Petals() { return <div className="petals" aria-hidden="true">{PETALS.map((s, i) => <i key={i} style={s} />)}</div>; }
