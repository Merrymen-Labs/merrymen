"use client";
/** THE BELT AND THE WALL. A belt is what our software counts and lets out hole by hole; a wall is what the account itself refuses. One thing, one meaning, everywhere. */
import { blob, cut, dice, INK, useSize } from "../../kit/hand";

const H = 46;
/** `share` is how much of it is used, 0 to 1: that is where the buckle sits. */
export function Strap({ share }: { share: number }) {
  const [ref, { w }] = useSize<HTMLDivElement>(), a = 30, b = w - 26, at = a + (b - a) * Math.max(0, Math.min(1, share)), n = Math.max(5, Math.min(11, Math.round(w / 34)));
  return <div ref={ref} className="mny-strap" aria-hidden="true">{w > 0 && <svg className="mw-art" viewBox={`0 0 ${w} ${H}`} width={w} height={H} focusable="false">
    <path d={`M3 11C${w * 0.3} 7 ${w * 0.7} 13 ${w - 20} 9Q${w - 4} 12 ${w - 3} 23Q${w - 5} 34 ${w - 20} 37C${w * 0.7} 40 ${w * 0.3} 34 3 37Q0 24 3 11Z`} fill="#c07f45" stroke={INK} strokeWidth={3.4} strokeLinejoin="round" />
    <path d={`M4 13C${w * 0.3} 9 ${w * 0.7} 15 ${at} 11L${at} 36C${w * 0.6} 39 ${w * 0.3} 33 4 36Z`} fill="#7d4a2b" className="mny-strap-used" />
    <path d={`M8 16C${w * 0.3} 12 ${w * 0.7} 18 ${w - 22} 14M8 32C${w * 0.3} 29 ${w * 0.7} 35 ${w - 22} 32`} fill="none" stroke="#f3d3a0" strokeWidth={2} strokeDasharray="7 5" strokeLinecap="round" />
    {Array.from({ length: n }, (_, i) => { const x = a + ((b - a) * i) / (n - 1); return <ellipse key={i} cx={x} cy={23.5 + Math.sin(i * 1.7) * 0.8} rx={3.3} ry={3.8} fill={INK} />; })}
    <g className="mny-buckle" style={{ transform: `translateX(${at}px)` }}><path d={cut(30, 42, 5, 10)} transform="translate(-15 2)" fill="#ffc93c" stroke={INK} strokeWidth={3.4} /><path d={cut(14, 24, 8, 5)} transform="translate(-7 11)" fill="#7d4a2b" stroke={INK} strokeWidth={2.8} /><path d="M-9 23.5H11" stroke={INK} strokeWidth={7} strokeLinecap="round" /><path d="M-9 23.5H11" stroke="#fff1c2" strokeWidth={3} strokeLinecap="round" /></g>
  </svg>}</div>;
}

const TINT = ["#a396b8", "#8f83a8", "#b5a8c4", "#9a8db0"];
/** One course: as many stones as fit, none cut at the end. */
function course(w: number, seed: number): { x: number; l: number; i: number }[] {
  const n = Math.max(3, Math.round(w / 48)), long = Array.from({ length: n }, (_, i) => 0.72 + dice(seed, i) * 0.6), sum = long.reduce((a, b) => a + b, 0); let x = 2;
  return long.map((part, i) => { const l = ((w - 4) * part) / sum, at = { x, l: l + 1.6, i }; x += l; return at; });
}
/** Two courses of field stones. Where the account is, no order gets over it. */
export function Stonework() {
  const [ref, { w }] = useSize<HTMLDivElement>();
  const row = (y: number, h: number, seed: number) => course(w, seed).map(({ x, l, i }) => <g key={`${seed}.${i}`} transform={`translate(${x} ${y})`}><path d={blob(l, h, seed * 7 + i, { square: 5, rough: 0.035, n: 13 })} fill={TINT[Math.floor(dice(seed, i + 30) * 4)]} stroke={INK} strokeWidth={3} strokeLinejoin="round" /><path d={`M${l * 0.2} ${6 + dice(seed, i + 3) * 2}Q${l * 0.45} 3.6 ${l * 0.72} 6.5`} fill="none" stroke="#d5cae0" strokeWidth={2.2} strokeLinecap="round" /></g>);
  return <div ref={ref} className="mny-stones" aria-hidden="true">{w > 0 && <svg className="mw-art" viewBox={`0 0 ${w} ${H}`} width={w} height={H} focusable="false">{row(2, 22, 3)}{row(22, 22, 8)}</svg>}</div>;
}
