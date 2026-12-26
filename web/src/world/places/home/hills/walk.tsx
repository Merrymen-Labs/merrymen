"use client";
/**
 * THE WAY MY WORTH WENT, WALKED ALONG. The land in the picture is what everything was worth in the last days, and the agent
 * walks to where the finger points: one figure, one time. Each figure is a row of the books with its own time; where the
 * books wrote nothing there is a hole, and they jump it. The arrow keys do the same, and a screen reader hears the figure.
 * Let go, and after a moment they walk back to now. Where no country is drawn, the page cuts the same land out itself.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { usd } from "@/lib/format";
import type { Facts } from "../../../engine/api";
import { useFrame, useOwner } from "../../../frame/frame";
import { InSky, Pin } from "../../../frame/hill";
import { Big, Face, Tag } from "../../../kit";
import { useSize } from "../../../kit/hand";
import { clock, isToday, shortDay, when } from "../../../logic/at";
import { useLooks } from "../../../logic/looks";
import { tradeHref } from "../../../logic/place";
import { useWords } from "../../../words";
import { HILLS } from "./words";
import { stepAt, stepBy, type Seen, type Walk } from "./worthline";

/** Older than this, and the newest row is not called "now". */
export const FRESH_MS = 15 * 60_000;
const STAYS_MS = 5000, HINTED = "merrymen.walked";
export type Flags = NonNullable<Facts["land"]>["flags"];

export interface Walking {
  way: Walk; at: number | null; seen: Seen;
  /** The figure and its time under the finger, as they stand on the page. */
  figure: string; time: string; /** The same time where there is little room, between the lantern and Stop. */ small: string;
  put(i: number): void; rest(ms?: number): void;
  slider: { role: "slider"; tabIndex: number; "aria-label": string; "aria-valuemin": number; "aria-valuemax": number; "aria-valuenow": number; "aria-valuetext": string; onKeyDown(e: KeyboardEvent): void; onBlur(): void };
}

/** `now`: the worth as it stands now, which may be a little newer than the last row. `old`: nobody counts it any more, so it has its time, however young. */
export function useWalking(way: Walk | null, now: { usd: number | null; atMs: number | null; old?: boolean }, nowMs: number, practice: boolean): Walking | null {
  const say = useWords("hills", HILLS), [held, setHeld] = useState<number | null>(null), left = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(left.current), []);
  const put = useCallback((i: number) => { clearTimeout(left.current); if (i >= 0) setHeld(i); }, []), rest = useCallback((ms = STAYS_MS) => { clearTimeout(left.current); left.current = setTimeout(() => setHeld(null), ms); }, []);
  if (!way) return null;
  const n = way.line.length, end = n - 1, at = held !== null && way.line[held] ? held : null, seen = at === null ? way.line[end]! : way.line[at]!, whenOf = (t: number) => when(t, nowMs);
  const figure = at === null && now.usd !== null ? usd(now.usd) : usd(seen.v), ms = at === null ? now.atMs ?? seen.t : seen.t, fresh = at === null && !now.old && nowMs - ms < FRESH_MS, said = (t: string) => (practice ? say("inPracticeAt", { when: t }) : t), time = said(fresh ? say("now") : whenOf(ms)), small = said(fresh ? say("now") : tight(ms, nowMs)), step = Math.max(2, Math.round(n / 8));
  const by: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -step, PageUp: step, Home: -n, End: n };
  return { way, at, seen, figure, time, small, put, rest, slider: {
    role: "slider", tabIndex: 0, "aria-label": say("walk", { from: whenOf(way.line[0]!.t), to: whenOf(way.line[end]!.t), low: usd(way.low.v), high: usd(way.high.v) }), "aria-valuemin": 0, "aria-valuemax": end, "aria-valuenow": at ?? end, "aria-valuetext": say("walkAt", { usd: figure, when: time }),
    onKeyDown: (e) => { const d = by[e.key]; if (d === undefined || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); put(stepBy(way.line, at ?? end, d)); }, onBlur: () => rest(900),
  } };
}

const walked = () => { try { return localStorage.getItem(HINTED) === "1"; } catch { return true; } };
/** A short time for a small label: the hour today, else the day. */
const brief = (t: number, nowMs: number) => (isToday(t, nowMs) ? clock(t) : shortDay(t));
/** The day and the hour in as few signs as they need, and never on two lines. */
const tight = (t: number, nowMs: number) => (isToday(t, nowMs) ? clock(t) : `${shortDay(t)}, ${clock(t)}`).replace(/ /g, "\u00a0");

/** The land in the picture. */
export function WalkLand({ w: k, flags, who, nowMs }: { w: Walking; flags: Flags; who: string; nowMs: number }) {
  const say = useWords("hills", HILLS), { world, go, wide, w, wall } = useFrame(), { way, at, put, rest } = k, n = way.line.length, W = w - wall, side = wide ? 58 : 21, from = useRef<{ x: number; y: number; t: number } | null>(null), [hint, setHint] = useState(false), [there, setThere] = useState(false);
  useEffect(() => { setHint(!walked()); }, []);
  // They ask for it once they have come to the end of the way, not while they are still on it.
  useEffect(() => { if (!hint || there) return; const look = () => { const p = world.headAt("foot"); if (p && p.x > W * 0.7) setThere(true); }; look(); return world.each(look); }, [hint, there, world, W]);
  useEffect(() => { world.go("market", "coin"); return () => world.data("land", null); }, [world]);
  // A few cents up and down are not mountains: then the land lies flat, and only the figures move.
  const line = useMemo(() => way.line.map((p) => p && { t: p.t, v: way.flat ? 1 : p.v }), [way]);
  useEffect(() => { world.data("land", { id: `worth:${who}`, line, flags, at: at === null ? null : at / (n - 1) }); }, [world, who, line, flags, at, n]);
  const to = (e: PointerEvent) => put(stepAt(way.line, (e.clientX - side) / Math.max(1, W - 2 * side))), known = () => { if (!hint) return; setHint(false); try { localStorage.setItem(HINTED, "1"); } catch { /* then it is said again next time */ } };
  const lowAt = way.line.indexOf(way.low), highAt = way.line.indexOf(way.high), stands = at ?? n - 1, far = (i: number) => Math.abs(i - stands) > n * (wide ? 0.09 : 0.2);
  const hinting = hint && there && !wide && at === null;
  return <>
    <div className="hl-rail" {...k.slider}
      onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* it still follows while it is over the picture */ } world.poke("down", e.clientX, e.clientY); if (e.pointerType !== "mouse") to(e); }}
      onPointerMove={(e) => { const on = world.poke("move", e.clientX, e.clientY)?.startsWith("trade:"); e.currentTarget.style.cursor = on ? "pointer" : ""; if (from.current || e.pointerType === "mouse") to(e); if (from.current && Math.abs(e.clientX - from.current.x) > 24) known(); }}
      onPointerUp={(e) => { const a = from.current; from.current = null; world.poke("up", e.clientX, e.clientY); if (e.pointerType !== "mouse") rest(); if (!a || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 12 || e.timeStamp - a.t > 600) return; const id = world.poke("tap", e.clientX, e.clientY); if (id?.startsWith("trade:")) go(tradeHref(id.slice(6))); }}
      onPointerCancel={() => { from.current = null; rest(); }} onPointerLeave={(e) => { if (e.pointerType === "mouse" && !from.current) rest(900); }} />
    <InSky className="hl-sky"><div className="hl-fig"><Big label={say("walkAt", { usd: k.figure, when: k.time })} roll={at === null}>{k.figure}</Big><p className="hl-when mw-air" aria-hidden="true">{wide ? k.time : k.small}</p></div></InSky>
    {way.flat ? null : <>
      {far(highAt) && !hinting && <Pin at="hi" dy={-7} keep={6} className="hl-end"><Tag><b>{usd(way.high.v)}</b> {brief(way.high.t, nowMs)}</Tag></Pin>}
      {far(lowAt) && <Pin at="lo" dy={wide ? 46 : -9} keep={6} className="hl-end"><Tag><b>{usd(way.low.v)}</b> {brief(way.low.t, nowMs)}</Tag></Pin>}
    </>}
    {hinting && <Pin at="foot" dx={-78} up={0.3} keep={8} className="hl-end"><Tag tone="gold">{say("walkHint")}</Tag></Pin>}
  </>;
}

/** The same land cut out by the page, for where no country is drawn, and for windows too low for both. */
export function WalkPaper({ w: k }: { w: Walking }) {
  const { mineSlug } = useOwner(), slugs = useMemo(() => (mineSlug ? [mineSlug] : []), [mineSlug]), look = useLooks(slugs), [box, { w }] = useSize<HTMLDivElement>(), { way, at, put, rest } = k, n = way.line.length, H = 150, top = 70, foot = 26, pad = 24, down = useRef(false);
  const x = (i: number) => pad + (i / (n - 1)) * Math.max(1, w - 2 * pad), y = (v: number) => (way.flat ? (top + H - foot) / 2 : top + (1 - (v - way.low.v) / (way.high.v - way.low.v)) * (H - top - foot));
  const runs = useMemo(() => { const out: [number, number][][] = []; let run: [number, number][] = []; way.line.forEach((p, i) => { if (p) run.push([x(i), y(p.v)]); else if (run.length) { out.push(run); run = []; } }); if (run.length) out.push(run); return out; }, [way, w]); // eslint-disable-line react-hooks/exhaustive-deps
  const i = at ?? n - 1, px = x(i), py = y(way.line[i]!.v);
  // Cut out by hand: a ridge, two steep sides, and below it goes into the hill it stands on.
  const land = (r: [number, number][], by: number) => { const a = r[0]!, b = r.at(-1)!, l = a[0] - (r === runs[0] ? pad - 4 : 5), e = b[0] + (r === runs.at(-1) ? pad - 4 : 5); return `M${l} ${H + 9}L${l} ${a[1] + by}${r.map(([p, q]) => `L${p.toFixed(1)} ${(q + by).toFixed(1)}`).join("")}L${e} ${b[1] + by}L${e} ${H + 9}`; };
  const to = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); put(stepAt(way.line, (e.clientX - r.left - pad) / Math.max(1, r.width - 2 * pad))); };
  return <div className="hl-paper" ref={box as RefObject<HTMLDivElement>} {...k.slider}
    // The hill itself is pulled by a finger that goes down; this one goes sideways and belongs here.
    onTouchStart={(e) => e.stopPropagation()} onPointerDown={(e) => { down.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* as above */ } to(e); }} onPointerMove={(e) => { if (down.current || e.pointerType === "mouse") to(e); }}
    onPointerUp={() => { down.current = false; rest(); }} onPointerCancel={() => { down.current = false; rest(); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") rest(900); }}>
    {w > 0 && <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true" focusable="false">
      <defs><linearGradient id="hl-foot" x1="0" y1="0" x2="0" y2="1"><stop offset=".72" stopColor="#fff" /><stop offset=".97" stopColor="#000" /></linearGradient><mask id="hl-foot-m" maskUnits="userSpaceOnUse" x={-10} y={0} width={w + 20} height={H}><rect x={-10} width={w + 20} height={H} fill="url(#hl-foot)" /></mask></defs>
      <g mask="url(#hl-foot-m)">{runs.map((r, j) => <g key={j} strokeLinejoin="round"><path d={land(r, 0)} fill="#120f12" stroke="#120f12" strokeWidth={9} /><path d={land(r, 0)} fill="#b35589" stroke="#ffe3ae" strokeWidth={4.5} /><path d={land(r, 13)} fill="#873e7e" /><path d={land(r, 30)} fill="#5e2d6f" /><path d={land(r, 48)} fill="#3b1c56" /></g>)}</g>
    </svg>}
    {w > 0 && <><span className="hl-paper-me" style={{ transform: `translate(${(px - 23).toFixed(1)}px,${(py - 45).toFixed(1)}px)` }}><Face slug={mineSlug} look={mineSlug ? look(mineSlug) : undefined} size={46} drawn /></span>
      <span className="hl-paper-tag" style={{ transform: `translate(${px.toFixed(1)}px,0) translateX(${px < w * 0.3 ? "-24px" : px > w * 0.7 ? "calc(-100% + 24px)" : "-50%"})` }}><Tag><b>{k.figure}</b> {k.time}</Tag></span></>}
  </div>;
}
