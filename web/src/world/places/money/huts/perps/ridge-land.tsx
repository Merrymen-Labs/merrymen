"use client";
/**
 * WHAT A PRICE DID, AS LAND TO WALK ON. The little one stands where the last price was seen; under a finger, a mouse or
 * the arrow keys they walk back in time and say what it was. Stakes stand at the exact time and price of each trade.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useCalm } from "../../../../kit/calm";
import { Bounce, clamp, dice, f1, INK, move, rest, seedOf, tear, useSize } from "../../../../kit/hand";
import { clock, shortDay } from "../../../../logic/at";
import { useWords } from "../../../../words";
import type { ChartResponse } from "@/lib/perps-chart-data";
import { price } from "../figures";
import { PERPS_BACK } from "../words";
import { usePull } from "./pull";
import { Pup } from "./pup";
import { HIGH, LONG, nearest, ridgeOf, STEP, type Ridge } from "./ridge";

/** The price stands beside the little one, on the side where there is more room. */
const beside = (w: number, x: number, y: number, wide: number) => ({ left: clamp(x > w / 2 ? x - 32 - wide : x + 32, 6, Math.max(6, w - wide - 6)), top: clamp(y - 94, 9, HIGH - 90) });
/** How long the past is looked at before the little one walks back. */
const LINGER = 7000;
const L = { stroke: INK, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export function RidgeLand({ data, coin, slug, look, hidden }: { data: ChartResponse; coin: string; slug: string | null; look?: unknown; hidden?: boolean }) {
  const say = useWords("perps-back", PERPS_BACK), calm = useCalm(), hint = useId(), [box, { w }] = useSize<HTMLDivElement>(), seed = seedOf(data.market) % 40, day = data.window === "24h";
  const g = useMemo(() => (w ? ridgeOf(data, w, seed) : null), [data, w, seed]), walked = g?.walked ?? [], end = walked.length - 1;
  // The moment that is looked at, not its number: new prices push the numbers along.
  const [asked, setAsked] = useState<number | null>(null), at = asked === null ? end : nearest(walked, { atMs: asked }), here = walked[at] ?? null;
  useEffect(() => { setAsked(null); }, [data.market, data.window]);
  useEffect(() => { if (asked === null) return; const back = setTimeout(() => setAsked(null), LINGER); return () => clearTimeout(back); }, [asked]);
  const time = (ms: number) => (day ? clock(ms) : `${shortDay(ms)}, ${clock(ms)}`), inHere = here && data.entries.find((e) => e.timeMs > here.atMs - STEP[data.window] && e.timeMs <= here.atMs);

  const pup = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null), body = useRef<Bounce | null>(null);
  useLayoutEffect(() => {
    if (!g || !here) return; const b = (body.current ??= new Bounce(here.x, here.x, 17, 0.86)); b.to = here.x;
    const put = () => {
      const p = pup.current, l = tag.current, x = b.x, land = g.height(x), hole = land === null ? g.holes.find(([a, z]) => x > a && x < z) : null;
      // Over a hole they jump, from one edge to the other.
      const k = hole ? (x - hole[0]) / (hole[1] - hole[0]) : 0, a = hole ? g.height(hole[0] - 0.5) ?? here.y : 0, z = hole ? g.height(hole[1] + 0.5) ?? here.y : 0, y = land ?? a + (z - a) * k - Math.sin(Math.PI * k) * 46;
      if (p) p.style.transform = `translate(${f1(x)}px,${f1(y)}px) rotate(${f1(clamp(b.v * 0.028, -11, 11))}deg)`;
      if (l) { const at = beside(g.w, x, y, l.offsetWidth); l.style.transform = `translate(${f1(at.left)}px,${f1(at.top)}px)`; }
    };
    if (calm || !box.current?.isConnected) { b.jump(here.x); put(); return; }
    const tick = (dt: number) => { b.step(dt); put(); const on = Math.abs(b.v) > 2 || Math.abs(b.to - b.x) > 0.3; if (!on) { b.jump(); put(); } return on; };
    put(); move(tick); return () => rest(tick);
  }, [g, here?.x, here?.y, calm, box, at, inHere]);

  const pick = (i: number) => { const s = walked[clamp(i, 0, end)]; if (s) setAsked(s.atMs); };
  const hands = usePull(end > 0, { hover: true, off: () => setAsked(null), to: (x) => { const r = box.current?.getBoundingClientRect(); if (r?.width) pick(nearest(walked, { x: x - r.left })); } });
  const step = (e: React.KeyboardEvent) => { const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -12, PageUp: 12 }[e.key]; if (e.key === "Escape" && asked !== null) { e.preventDefault(); e.stopPropagation(); setAsked(null); return; } if (e.key === "Home" || e.key === "End") { e.preventDefault(); pick(e.key === "Home" ? 0 : end); return; } if (by === undefined) return; e.preventDefault(); pick(at + by); };
  return <div className="hut-slope-box" data-old={hidden || undefined}>
    <div ref={box} className="hut-slope hut-ridge" style={{ height: HIGH }} {...hands}>
      {g && <Evening g={g} seed={seed}><Stakes g={g} data={data} /></Evening>}
      {here && <>
        <div ref={pup} className="hut-pup" role="slider" tabIndex={0} aria-label={say("pullLabel", { coin })} aria-describedby={hint} aria-valuemin={0} aria-valuemax={end} aria-valuenow={at} aria-valuetext={say("at", { time: time(here.atMs), price: price(here.price), low: price(here.low), high: price(here.high) })} onKeyDown={step} onBlur={() => setAsked(null)}><Pup slug={slug} look={look} /></div>
        <div ref={tag} className="hut-tag hut-tag-now" aria-hidden="true"><i>{time(here.atMs)}</i><b>{price(here.price)}</b>{inHere ? <i className="hut-tag-in-at">{say("inAt", { price: price(inHere.price) })}</i> : asked !== null ? <i>{say("between", { low: price(here.low), high: price(here.high) })}</i> : null}</div>
      </>}
      {/* After the price, so that it is known how wide that is; the styles keep it behind. */}
      {g && <Far g={g} data={data} tag={tag} walker={here} />}
    </div>
    <p id={hint} className="hut-pull">{say("pull")}</p>
  </div>;
}

/** The same strip of evening where no price is known: fog from one side to the other, and nobody in it. */
export function FogLand({ seed: name, still }: { seed: string; still?: boolean }) {
  const [box, { w }] = useSize<HTMLDivElement>(), seed = seedOf(name) % 40, g = useMemo(() => (w ? { ...ridgeOf({ window: "24h", generatedAtMs: 0, entries: [], candles: { bars: [] } }, w, seed), holes: [[-20, w + 20]] as const } : null), [w, seed]);
  return <div className="hut-slope-box"><div ref={box} className="hut-slope hut-ridge hut-ridge-fog" data-still={still || undefined} style={{ height: HIGH }}>{g && <Evening g={g} seed={seed}>{null}</Evening>}</div></div>;
}

/** What stands in the picture as writing: the highest, the lowest, and the hours in the earth. */
function Far({ g, data, tag, walker }: { g: Ridge; data: ChartResponse; tag: RefObject<HTMLDivElement | null>; walker: { x: number; y: number } | null }) {
  const say = useWords("perps-back", PERPS_BACK), top = useRef<HTMLSpanElement>(null), foot = useRef<HTMLSpanElement>(null), day = data.window === "24h", start = data.generatedAtMs - LONG[data.window];
  useLayoutEffect(() => {
    // Neither may stand behind the price of the moment, nor behind the little one: then it steps aside, away from both.
    const t = tag.current, at = walker && t ? beside(g.w, walker.x, walker.y, t.offsetWidth) : null, busy = at && walker && t ? { a: Math.min(at.left, walker.x - 28), z: Math.max(at.left + t.offsetWidth, walker.x + 28), top: at.top, foot: Math.max(at.top + t.offsetHeight, walker.y + 4) } : null;
    const put = (e: HTMLElement | null, s: Ridge["top"], over: boolean) => {
      if (!e || !s) return; const lw = e.offsetWidth, lh = e.offsetHeight, y = over ? Math.max(12, s.y - lh - 9) : Math.min(HIGH - 58, s.y + 13), fit = (x: number) => clamp(x, 8, Math.max(8, g.w - lw - 8)), hits = (x: number) => !!busy && x < busy.z + 6 && x + lw > busy.a - 6 && y < busy.foot && y + lh > busy.top;
      const x = [s.x - lw / 2, busy ? busy.a - lw - 8 : 0, busy ? busy.z + 8 : 0].map(fit).find((x) => !hits(x)); e.style.opacity = x === undefined ? "0" : "1"; if (x !== undefined) e.style.transform = `translate(${f1(x)}px,${f1(y)}px)`;
    };
    put(top.current, g.top, true); put(foot.current, g.foot, false);
  }, [g, walker, tag]);
  const marks = [0.02, 0.35, 0.68].map((k) => start + LONG[data.window] * k);
  return <div className="hut-marks" aria-hidden="true">
    {g.top && <span ref={top} className="hut-far">{say("high", { price: price(g.top.price) })}</span>}
    {g.foot && g.foot.price !== g.top?.price && <span ref={foot} className="hut-far">{say("low", { price: price(g.foot.price) })}</span>}
    {marks.map((ms) => <span key={ms} className="hut-hour" style={{ left: `${f1(g.x(ms))}px` }}>{day ? clock(ms) : shortDay(ms)}</span>)}
  </div>;
}
/** Where a practice trade began: the knob is at its exact time and price, whatever the land does there. */
function Stakes({ g, data }: { g: Ridge; data: ChartResponse }) {
  return <>{data.entries.map((e) => { const x = g.x(e.timeMs), y = g.y(e.price), foot = Math.max(y + 15, (g.height(x) ?? y) + 7); return <g key={e.id}><path d={`M${f1(x)} ${f1(foot)}V${f1(y)}`} {...L} strokeWidth={6.6} /><path d={`M${f1(x)} ${f1(foot - 0.4)}V${f1(y)}`} stroke="#fff1d6" strokeWidth={2.8} strokeLinecap="round" /><circle cx={f1(x)} cy={f1(y)} r={5} fill="#ffc93c" {...L} strokeWidth={2.8} /></g>; })}</>;
}
/** The same evening as over an open trade: night where it is long ago, the sun where it is now. */
function Evening({ g, seed, children }: { g: Pick<Ridge, "w" | "lands" | "stones"> & { holes: readonly (readonly [number, number])[] }; seed: number; children: React.ReactNode }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ""), { w } = g, wide = w + 24;
  const { top, foot } = useMemo(() => ({ top: tear(wide, seed + 5, 6).map(([x, y]) => [x - 12, y + 7] as const), foot: tear(wide, seed + 9, 6).map(([x, y]) => [x - 12, HIGH - 8 + y] as const) }), [wide, seed]);
  const ring = (a: number, b: number) => `M${top.map(([x, y], i) => `${f1(x)} ${f1(y + a + dice(seed, i) * b)}`).join("L")}L${[...foot].reverse().map(([x, y], i) => `${f1(x)} ${f1(y - a - dice(seed, i + 70) * b)}`).join("L")}Z`;
  return <svg className="mw-art" viewBox={`0 0 ${w} ${HIGH}`} width={w} height={HIGH} focusable="false" aria-hidden="true">
    <defs>
      <clipPath id={`c${id}`}><path d={ring(2.5, 3)} /></clipPath>
      <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a3f83" /><stop offset=".4" stopColor="#6e4d99" /><stop offset=".68" stopColor="#c4568a" /><stop offset="1" stopColor="#ff9a6a" /></linearGradient>
      <linearGradient id={`n${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1c1240" stopOpacity=".9" /><stop offset=".7" stopColor="#1c1240" stopOpacity="0" /></linearGradient>
    </defs>
    <path d={ring(0, 0)} transform="translate(0 4)" fill={INK} opacity={0.4} /><path d={ring(0, 0)} fill="#fff6e6" />
    <g clipPath={`url(#c${id})`}>
      <rect width={w} height={HIGH} fill={`url(#s${id})`} /><circle cx={w * 0.8} cy={104} r={62} fill="#ffa15f" />
      <path d={`M${w * 0.42} 52C${w * 0.42} 41 ${w * 0.47} 37 ${w * 0.51} 42C${w * 0.53} 30 ${w * 0.62} 30 ${w * 0.64} 41C${w * 0.69} 35 ${w * 0.75} 41 ${w * 0.74} 52Z`} fill="#9585b0" opacity={0.7} />
      <rect width={w} height={HIGH} fill={`url(#n${id})`} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <circle key={i} cx={f1(w * (0.03 + dice(seed, i) * 0.5))} cy={f1(16 + dice(seed, i + 9) * 58)} r={1.1 + dice(seed, i + 20)} fill="#fff6e6" opacity={0.8} />)}
      {g.lands.map((l, i) => <g key={i}><path d={l.soil} fill="#9b4c23" /><path d={l.deep} fill="#853c19" clipPath={`url(#l${id}${i})`} /><clipPath id={`l${id}${i}`}><path d={l.soil} /></clipPath></g>)}
      {g.stones.map((s) => <ellipse key={s.k} cx={f1(s.x)} cy={f1(s.y)} rx={f1(s.w / 2)} ry={f1(s.h / 2)} transform={`rotate(${f1((dice(seed, s.k) - 0.5) * 50)} ${f1(s.x)} ${f1(s.y)})`} fill="#c18459" stroke="#5f2a10" strokeWidth={2} />)}
      {g.lands.map((l, i) => <g key={i}><path d={l.blades} fill="none" stroke="#7fae35" strokeWidth={2.2} strokeLinecap="round" className={`hut-blade hut-blade-${i % 3}`} /><path d={l.turf} fill="#6aa336" /><path d={l.soil} fill="none" {...L} strokeWidth={2.8} /></g>)}
      {g.holes.map(([a, b], i) => <Fog key={i} from={a} to={b} seed={seed + i} w={w} />)}
      {children}
    </g>
  </svg>;
}
/** Nothing is known there: fog, heaped up in the middle, thin where the land begins again. */
function Fog({ from, to, seed, w }: { from: number; to: number; seed: number; w: number }) {
  const a = from < 0 ? -40 : from - 34, b = to > w ? w + 40 : to + 34;
  const heap = (top: number, big: number, k: number) => {
    const at: (readonly [number, number, number])[] = [];
    for (let i = 0, x = a; x <= b && i < 60; i++) {
      const r = big * (0.62 + dice(seed, i + k) * 0.62), near = Math.min(1, from < 0 ? 1 : (x - a) / 78, to > w ? 1 : (b - x) / 78), up = near * near * (3 - 2 * near);
      at.push([x, HIGH + 12 - (HIGH + 12 - top - r) * up + (dice(seed, i + k + 30) - 0.5) * 16 * up, r]); x += r * (0.72 + dice(seed, i + k + 60) * 0.5);
    }
    return `${at.map(([x, y, r]) => `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r * 0.86)} 0 1 1 ${f1(2 * r)} 0a${f1(r)} ${f1(r * 0.86)} 0 1 1 ${f1(-2 * r)} 0Z`).join("")}M${f1(a)} ${HIGH + 40}L${at.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}L${f1(b)} ${HIGH + 40}Z`;
  };
  return <g className="hut-fog hut-fog-in" fill="#b9a3d8"><path d={heap(98, 34, 5)} opacity={0.4} /><path d={heap(140, 27, 25)} opacity={0.6} /><path d={heap(188, 30, 45)} opacity={0.8} /></g>;
}
