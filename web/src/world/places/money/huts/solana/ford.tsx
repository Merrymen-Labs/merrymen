"use client";
/**
 * THE FORD: dollars on one bank, SOL on the other, and a raft between them. It lies where the coins are that go in, and it
 * is over only when the trade was written down. A candle on it burns as long as the price holds. It shows and never
 * sends: a touch on the other bank only calls the raft over there.
 */
import { useId, useLayoutEffect, useMemo, useRef, type MouseEvent } from "react";
import { useCalm } from "../../../../kit/calm";
import { Bounce, clamp, dice, f1, INK, move, rest, tear, useSize } from "../../../../kit/hand";
import { cx } from "../../../../kit/touch";
import { CoinFace } from "../../coins";
import { Pup } from "../perps/pup";

const HIGH = 216, WET = 156, L = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;
/** How much of the strip each bank takes, and how long the raft is. */
export const shoreOf = (w: number) => clamp(w * 0.27, 82, 168);
export const raftOf = (w: number) => clamp(w * 0.24, 74, 104);
/** Where the middle of the raft is: at a bank, or half way over while nobody knows. */
export function berthOf(w: number, where: "usdg" | "sol" | "mid"): number { const s = shoreOf(w), r = raftOf(w); return where === "mid" ? w / 2 : where === "usdg" ? s + r / 2 + 3 : w - s - r / 2 - 3; }

export type Sign = { top?: string; text: string; old?: string };
export function Ford({ side, at, near, far, burn, slug, look, onBank }: {
  side: "buy" | "sell"; at: "near" | "mid" | "far"; /** What goes in. */ near: Sign | null; /** What comes back, as soon as somebody named it. */ far: Sign | null;
  /** How much of the candle is left, 0 to 1. Nought is blown out. Null is no candle. */ burn: number | null; slug: string | null; look?: unknown; onBank?: (side: "buy" | "sell") => void;
}) {
  const calm = useCalm(), [box, { w }] = useSize<HTMLDivElement>(), raft = useRef<HTMLDivElement>(null), body = useRef<Bounce | null>(null), home = side === "buy" ? "usdg" : "sol", over = side === "buy" ? "sol" : "usdg";
  const to = w ? berthOf(w, at === "mid" ? "mid" : at === "near" ? home : over) : 0;
  useLayoutEffect(() => {
    if (!w) return; const b = (body.current ??= new Bounce(to, to, 3.4, 0.92)); b.to = to;
    const put = () => { const e = raft.current; if (!e) return; e.style.transform = `translate(${f1(b.x)}px,0) rotate(${f1(clamp(b.v * 0.02, -5, 5))}deg)`; const going = b.v > 14 ? "right" : b.v < -14 ? "left" : null; if (going) e.dataset.going = going; else delete e.dataset.going; };
    if (calm || !box.current?.isConnected) { b.jump(to); put(); return; }
    const tick = (dt: number) => { b.step(dt); const on = Math.abs(b.v) > 1.5 || Math.abs(b.to - b.x) > 0.4; if (!on) b.jump(); put(); return on; };
    put(); move(tick); return () => rest(tick);
  }, [w, to, calm, box]);
  const call = (e: MouseEvent<HTMLDivElement>) => { const r = box.current?.getBoundingClientRect(); if (!onBank || !r?.width) return; const x = (e.clientX - r.left) / r.width; if (x < 0.34) onBank("buy"); else if (x > 0.66) onBank("sell"); };
  const left = side === "buy" ? near : far, right = side === "buy" ? far : near, rw = raftOf(w || 390), shore = shoreOf(w || 390), edge = useMemo(() => edgeOf(w), [w]);
  return <div className="hut-slope-box" aria-hidden="true"><div ref={box} className={cx("hut-slope hut-ford", !!onBank && "hut-ford-on")} style={{ height: HIGH }} onClick={call}>
    {w > 0 && <svg className="mw-art" viewBox={`0 0 ${w} ${HIGH}`} width={w} height={HIGH} focusable="false"><path d={edge.paper} transform="translate(0 4)" fill={INK} opacity={0.4} /><path d={edge.paper} fill="#fff6e6" /></svg>}
    {w > 0 && <div className="hut-ford-in" style={{ clipPath: `path("${edge.skin}")` }}>
      <Water w={w} />
      <span className="hut-coin" style={{ left: shore * 0.44 - 25 }}><CoinFace has="usdg" size={50} /></span><span className="hut-coin" style={{ right: shore * 0.44 - 25 }}><CoinFace has="sol" size={50} /></span>
      <div ref={raft} className="hut-raft" data-burn={burn === null ? undefined : burn > 0 ? "on" : "out"} data-side={side}>
        <span className="hut-raft-in" style={{ width: rw, marginLeft: -rw / 2 }}><Raft w={rw} />{burn !== null && <Candle burn={burn} side={side} />}<span className="hut-raft-pup"><Pup slug={slug} look={look} /></span></span>
      </div>
      <Bank w={w} left /><Bank w={w} />
    </div>}
    <Label sign={left} where="left" pops={side === "sell"} /><Label sign={right} where="right" pops={side === "buy"} />
  </div></div>;
}

/** The strip is torn out of the evening: the edge the tear leaves, and what is painted inside of it. */
function edgeOf(w: number): { paper: string; skin: string } {
  if (!w) return { paper: "", skin: "" }; const wide = w + 24, top = tear(wide, 21, 6).map(([x, y]) => [x - 12, y + 7] as const), foot = tear(wide, 34, 6).map(([x, y]) => [x - 12, HIGH - 8 + y] as const);
  const ring = (a: number, b: number) => `M${top.map(([x, y], i) => `${f1(x)} ${f1(y + a + dice(4, i) * b)}`).join("L")}L${[...foot].reverse().map(([x, y], i) => `${f1(x)} ${f1(y - a - dice(4, i + 70) * b)}`).join("L")}Z`;
  return { paper: ring(0, 0), skin: ring(2.5, 3) };
}
/** A paper label on the bank. The one that names what comes back springs up when it is there. */
const Label = ({ sign, where, pops }: { sign: Sign | null; where: "left" | "right"; pops: boolean }) => (sign ? <span key={`${sign.top}${sign.text}`} className={cx("hut-tag hut-ford-tag", pops && "hut-ford-new")} data-where={where}>{sign.top && <i>{sign.top}</i>}{sign.old && <s>{sign.old}</s>}<b>{sign.text}</b></span> : null);

/** Five logs, two ropes round them, and an oar at the back that works while they are on the way. */
function Raft({ w }: { w: number }) {
  const log = (y: number, dx: number, fill: string, light: string) => <><path d={`M${8 + dx} ${y}H${w - 8 + dx}Q${w - 1 + dx} ${y + 0.5} ${w - 1 + dx} ${y + 6}Q${w - 1 + dx} ${y + 12} ${w - 8 + dx} ${y + 12}H${8 + dx}Q${1 + dx} ${y + 11.5} ${1 + dx} ${y + 6}Q${1 + dx} ${y + 0.5} ${8 + dx} ${y}Z`} fill={fill} {...L} strokeWidth={2.8} /><path d={`M${14 + dx} ${y + 3.6}H${w * 0.42 + dx}M${w * 0.55 + dx} ${y + 4}H${w - 18 + dx}`} stroke={light} strokeWidth={2} strokeLinecap="round" fill="none" /></>;
  return <svg className="hut-raft-svg" viewBox={`-10 -34 ${w + 20} 74`} width={w + 20} height={74} focusable="false">
    <g className="hut-oar"><path d={`M${w - 14} -26L${w + 4} 26`} {...L} strokeWidth={7} /><path d={`M${w - 14} -26L${w + 4} 26`} stroke="#d9a05c" strokeWidth={3} strokeLinecap="round" /><path d={`M${w} 14L${w + 8} 12L${w + 10} 32L${w + 1} 33Z`} fill="#d9a05c" {...L} strokeWidth={2.6} /></g>
    {log(-2, 4, "#a8653a", "#c98f55")}{log(6, 0, "#c98f55", "#e8c08a")}
    <ellipse cx={w - 7} cy={12} rx={4.4} ry={5} fill="#f0d6a8" {...L} strokeWidth={2.2} /><path d={`M${w - 7} 9.6V14.4`} stroke="#b98a52" strokeWidth={1.8} strokeLinecap="round" />
    {[0.24, 0.72].map((k) => <g key={k}><path d={`M${w * k + 3} -2L${w * k} 18`} {...L} strokeWidth={7} /><path d={`M${w * k + 3} -2L${w * k} 18`} stroke="#fff1d6" strokeWidth={3} strokeLinecap="round" /></g>)}
    <path className="hut-foam" d={`M-6 20q6 -4 12 0t12 0t12 0t12 0${"t12 0".repeat(Math.max(0, Math.floor((w - 40) / 12)))}`} fill="none" stroke="#efe4ff" strokeWidth={2.6} strokeLinecap="round" />
  </svg>;
}
/** The seconds a price holds. It burns down, and it goes out. */
function Candle({ burn, side }: { burn: number; side: "buy" | "sell" }) {
  const tall = 7 + 25 * clamp(burn);
  return <svg className="hut-candle" data-side={side} viewBox="0 0 26 56" width={26} height={56} focusable="false">
    <path d="M5 53.5H21" {...L} strokeWidth={6} /><path d="M5 53.5H21" stroke="#ffc93c" strokeWidth={2.4} strokeLinecap="round" />
    <g className="hut-candle-w" style={{ transform: `translateY(${f1(32 - tall)}px)` }}>
      <path d={`M8.6 20.4Q13 18 17.4 20.4L18 ${f1(20 + tall)}H8Z`} fill="#fff6e6" {...L} strokeWidth={2.6} /><path d="M13 20V15" {...L} strokeWidth={2.4} />
      {burn > 0 ? <g className="hut-flame"><path d="M13 1C18.4 6.6 19 10.4 17 13.4C15.4 15.8 10.6 15.8 9 13.4C7 10.2 9.6 6.2 13 1Z" fill="#ff7a2e" {...L} strokeWidth={2.4} /><path d="M13 7.6C15.4 10.2 15 12.6 13 13.2C11 12.6 10.8 10.2 13 7.6Z" fill="#ffe07a" /></g> : <path className="hut-smoke" d="M13 12C9 9 17 6 13 1" fill="none" stroke="#efe4ff" strokeWidth={2.4} strokeLinecap="round" />}
    </g>
  </svg>;
}

/** The evening over the water, the low sun in the middle of it, and its light on the waves. */
function Water({ w }: { w: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ""), cx0 = w / 2, wave = (y: number, by: number, k: number) => { let d = `M${-by - 20 + k} ${y}`; for (let x = -by - 20 + k; x < w + by + 20; x += by) d += `q${by / 4} -4.5 ${by / 2} 0t${by / 2} 0`; return d; };
  return <svg className="mw-art" viewBox={`0 0 ${w} ${HIGH}`} width={w} height={HIGH} focusable="false">
    <defs>
      <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#343878" /><stop offset=".42" stopColor="#6e4d99" /><stop offset=".72" stopColor="#c4568a" /><stop offset="1" stopColor="#ff9a6a" /></linearGradient>
      <linearGradient id={`w${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a5cae" /><stop offset=".45" stopColor="#4f4197" /><stop offset="1" stopColor="#2f2a6c" /></linearGradient>
    </defs>
    <g>
      <rect width={w} height={WET + 2} fill={`url(#s${id})`} />
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={f1(w * (0.03 + dice(3, i) * 0.94))} cy={f1(14 + dice(3, i + 9) * 44)} r={f1(1 + dice(3, i + 20))} fill="#fff6e6" opacity={0.8} />)}
      <circle cx={cx0} cy={WET - 22} r={clamp(w * 0.13, 42, 64)} fill="#ffb066" /><circle cx={cx0} cy={WET - 22} r={clamp(w * 0.13, 42, 64) - 9} fill="#ffc98a" opacity={0.55} />
      <path d={`M-10 ${WET + 3}V${WET - 26}C${w * 0.1} ${WET - 44} ${w * 0.2} ${WET - 40} ${w * 0.3} ${WET - 20}C${w * 0.38} ${WET - 8} ${w * 0.44} ${WET - 5} ${w * 0.5} ${WET - 3}C${w * 0.58} ${WET - 6} ${w * 0.64} ${WET - 14} ${w * 0.7} ${WET - 24}C${w * 0.8} ${WET - 46} ${w * 0.92} ${WET - 40} ${w + 10} ${WET - 28}V${WET + 3}Z`} fill="#5b3d86" />
      <rect y={WET} width={w} height={HIGH - WET} fill={`url(#w${id})`} />
      <g fill="#ffb066" className="hut-glow">{[0, 1, 2, 3, 4].map((i) => <ellipse key={i} cx={f1(cx0 + (dice(8, i) - 0.5) * 12)} cy={WET + 5 + i * 10.5} rx={f1((46 - i * 7) * clamp(w / 390, 0.8, 1.25))} ry={2.6} opacity={0.9 - i * 0.13} />)}</g>
      <g fill="none" stroke="#b9a3e0" strokeWidth={2.4} strokeLinecap="round"><path className="hut-wave" d={wave(WET + 13, 52, 0)} opacity={0.5} /><path className="hut-wave hut-wave-2" d={wave(WET + 29, 64, 14)} opacity={0.38} /><path className="hut-wave hut-wave-3" d={wave(WET + 45, 58, 5)} opacity={0.28} /></g>
      <path d={`M-10 ${WET}H${w + 10}`} stroke="#2a1b52" strokeWidth={2.4} opacity={0.5} />
    </g>
  </svg>;
}
/** One bank, cut through: grass, earth, stones, and reeds at the edge of the water. The other one is the same bank seen from over there. */
function Bank({ w, left }: { w: number; left?: boolean }) {
  const s = shoreOf(w), k = left ? 0 : 40, id = useId().replace(/[^a-zA-Z0-9]/g, ""), top = (x: number) => 126 + 5 * Math.sin((x / s) * 2.3 + (left ? 0.2 : 1.1)) + (x / s) ** 3 * 9, xs = Array.from({ length: 9 }, (_, i) => (s * i) / 8 - (i === 0 ? 14 : 0));
  const turf = xs.map((x) => `${f1(x)} ${f1(top(Math.max(0, x)))}`).join("L"), soil = `M${turf}Q${s + 7} ${f1(top(s) + 3)} ${s + 6} ${WET + 2}C${s + 9} ${WET + 18} ${s + 16} ${WET + 34} ${s + 30} ${HIGH + 14}H-14Z`;
  const blades = Array.from({ length: Math.round(s / 6) }, (_, i) => { const x = 3 + i * 6.1 + dice(k + 2, i) * 3, y = top(x) + 1; return `M${f1(x)} ${f1(y)}q${f1((dice(k + 3, i) - 0.5) * 5)} -5 ${f1((dice(k + 4, i) - 0.4) * 8)} ${f1(-8 - dice(k + 5, i) * 6)}`; });
  return <svg className="mw-art" viewBox={`0 0 ${w} ${HIGH}`} width={w} height={HIGH} focusable="false"><clipPath id={id}><path d={soil} /></clipPath><g transform={left ? undefined : `translate(${w} 0) scale(-1 1)`}>
    {[0, 1, 2].map((i) => { const x = s - 4 - i * 9, y = top(x) + 4, h = 30 + dice(k + 9, i) * 16; return <g key={i} className={`hut-blade hut-blade-${i}`}><path d={`M${x} ${y}q-2 ${-h / 2} ${3 - i} ${-h}`} fill="none" {...L} strokeWidth={5} /><path d={`M${x} ${y}q-2 ${-h / 2} ${3 - i} ${-h}`} fill="none" stroke="#6aa336" strokeWidth={2.4} strokeLinecap="round" /><path d={`M${x + 3 - i} ${y - h + 11}V${y - h - 2}`} {...L} strokeWidth={9} /><path d={`M${x + 3 - i} ${y - h + 11}V${y - h - 2}`} stroke="#8a4a24" strokeWidth={5} strokeLinecap="round" /></g>; })}
    <path d={soil} fill="#9b4c23" /><path d={`M-14 ${WET + 14}C${s * 0.4} ${WET + 4} ${s * 0.8} ${WET + 26} ${s + 40} ${WET + 30}V${HIGH + 14}H-14Z`} fill="#853c19" clipPath={`url(#${id})`} />
    {[0, 1, 2, 3].map((i) => <ellipse key={i} cx={f1(s * (0.14 + dice(k + 6, i) * 0.72))} cy={f1(WET - 4 + dice(k + 7, i) * 44)} rx={f1(4 + dice(k + 8, i) * 5)} ry={f1(3 + dice(k + 8, i + 4) * 3)} fill="#c18459" stroke="#5f2a10" strokeWidth={2} />)}
    {[0, 1, 2].map((i) => <path key={i} d={blades.filter((_, j) => j % 3 === i).join("")} fill="none" stroke="#7fae35" strokeWidth={2.3} strokeLinecap="round" className={`hut-blade hut-blade-${i}`} />)}
    <path d={`M${turf}L${s + 5} ${f1(top(s) + 5)}L${[...xs].reverse().map((x, i) => `${f1(x)} ${f1(top(Math.max(0, x)) + 6 + dice(k + 11, i) * 5)}`).join("L")}Z`} fill="#6aa336" /><path d={soil} fill="none" {...L} strokeWidth={2.8} />
  </g></svg>;
}
