"use client";
/**
 * A WAY'S DAYS AS LAND: the ridge is what its first hundred dollars were worth, the chalk line is that hundred, and the mist
 * is where nine in ten coin-flippers stood on the same day, with the middle one as a coin on a dotted path. A finger or the
 * arrow keys carry flag and coin along, and the two lines below say what they stand at. One sentence says all of it.
 */
import { useId, useMemo } from "react";
import { useFrame } from "../../frame/frame";
import { clamp, f1, INK, seedOf, useSize } from "../../kit/hand";
import { shortDay } from "../../logic/at";
import { useWords } from "../../words";
import { chalkAt, groundOf, under, type Ground } from "./land";
import { LandArt } from "./land-art";
import { useWalk } from "./walk";
import { YARD } from "./words";
import { DYES, plainUsd } from "./yard-looks";
import type { Then, Way } from "./yard-read";

const SIDE = 26, /** Never less than these many parts of the start are seen at once. */ ROOM = 0.16, over = (v: number, start: number) => v / start - 1;
/** The mist between two heights: `k` of its way from the edges to the middle. It ends where the page is torn. */
export function mistOf(curve: readonly Then[], g: Ground, w: number, start: number, k: number): string {
  const at = curve.flatMap((c, i) => (c.flips ? [{ x: g.points[i]!.x, top: g.y(over(c.flips.high + (c.flips.mid - c.flips.high) * k, start)), foot: g.y(over(c.flips.low + (c.flips.mid - c.flips.low) * k, start)) }] : [])); if (at.length < 2) return "";
  const a = at[0]!, b = at.at(-1)!, all = [{ ...a, x: Math.min(a.x, 4) }, ...at, { ...b, x: Math.max(b.x, w - 4) }]; return `M${all.map((p) => `${f1(p.x)} ${f1(p.top)}`).join("L")}L${[...all].reverse().map((p) => `${f1(p.x)} ${f1(p.foot)}`).join("L")}Z`;
}
export function YardLand({ way, start }: { way: Way; start: number }) {
  const say = useWords("yard", YARD), id = useId().replace(/[^\w-]/g, ""), { wide } = useFrame(), [box, { w }] = useSize<HTMLDivElement>(), h = wide ? 232 : 198, c = way.curve, first = c[0], last = c.at(-1), { cloth, accent } = DYES[way.key];
  const g = useMemo(() => {
    if (!w || c.length < 2) return null; const ways = c.map((x) => ({ v: over(x.way, start), at: x.at })), flips = c.flatMap((x) => (x.flips ? [over(x.flips.low, start), over(x.flips.high, start)] : [])), low = Math.min(0, ...flips, ...ways.map((m) => m.v));
    // What stands lowest lies at the foot of the picture, and quiet days get their room over the land.
    return groundOf(ways, w, h, { top: 104, foot: 14, side: SIDE, also: [...flips, low + ROOM] });
  }, [c, w, h, start]);
  const mist = useMemo(() => (g ? [mistOf(c, g, w, start, 0), mistOf(c, g, w, start, 0.45)] : []), [g, c, w, start]), path = useMemo(() => (g ? c.flatMap((x, i) => (x.flips ? [`${f1(g.points[i]!.x)} ${f1(g.y(over(x.flips.mid, start)))}`] : [])).join("L") : ""), [g, c, start]);
  const { i, hands } = useWalk(c.length, g ? (x) => under(g, x) : null, c), p = g?.points[i], now = c[i], zero = plainUsd(start), chalk = useMemo(() => (g ? chalkAt(g, zero.length * 6.9 + 4, w) : null), [g, zero, w]);
  if (!first || !last || c.length < 2) return <p className="ag-small">{say("noCurve")}</p>;
  const told = [say("told", { start: plainUsd(start), from: shortDay(first.at), usd: plainUsd(last.way), to: shortDay(last.at) }), last.flips && say("toldFlips", { low: plainUsd(last.flips.low), high: plainUsd(last.flips.high), mid: plainUsd(last.flips.mid) })].filter(Boolean).join(" ");
  const flips = now?.flips ?? null, words = now ? { usd: plainUsd(now.way), day: shortDay(now.at) } : null, coin = g && p && flips ? { x: p.x, y: g.y(over(flips.mid, start)) } : null;
  return <div className="ag-y-land" ref={box}>
    <p id={`${id}t`} className="mw-sr">{told}</p>
    {g && p && words ? <div className="ag-land" role="slider" tabIndex={0} aria-label={say("curve", { usd: plainUsd(start) })} aria-describedby={`${id}t`} aria-valuemin={0} aria-valuemax={c.length - 1} aria-valuenow={i} aria-valuetext={flips ? say("thenFlips", { ...words, low: plainUsd(flips.low), high: plainUsd(flips.high) }) : say("then", words)} {...hands} style={{ height: h }}>
      <LandArt id={id} w={w} h={h} g={g} seed={seedOf(way.key) % 97} at={p} right={p.x > w - 86} cloth={cloth} accent={accent}>
        {mist[0] && <><defs><linearGradient id={`${id}m`} x1="0" x2="1"><stop offset="0" stopColor="#f3e9ff" stopOpacity={0} /><stop offset=".09" stopColor="#f3e9ff" /><stop offset=".91" stopColor="#f3e9ff" /><stop offset="1" stopColor="#f3e9ff" stopOpacity={0} /></linearGradient></defs>
          <path className="ag-y-mist" d={mist[0]} fill={`url(#${id}m)`} opacity={0.34} strokeLinejoin="round" /><path className="ag-y-mist" d={mist[1]} fill={`url(#${id}m)`} opacity={0.3} strokeLinejoin="round" />
          <path d={`M${path}`} fill="none" stroke={INK} strokeWidth={5.4} strokeDasharray=".1 9" strokeLinecap="round" opacity={0.7} /><path d={`M${path}`} fill="none" stroke="#fff6e6" strokeWidth={3} strokeDasharray=".1 9" strokeLinecap="round" /></>}
        {coin && <g className="ag-land-flag" style={{ transform: `translate(${coin.x}px,${coin.y}px)` }}><Coin /></g>}
      </LandArt>
      <span className="ag-land-0" data-over={chalk?.over || undefined} style={{ left: chalk?.x ?? 11, top: chalk ? g.zero : h - 32 }} aria-hidden="true">{zero}</span>
      <span className="ag-land-tag" style={{ left: clamp(p.x, 54, w - 54), top: Math.max(8, p.y - 98) }} aria-hidden="true"><b>{words.usd}</b><i>{words.day}</i></span>
    </div> : <div style={{ height: h }} />}
    {flips && <div className="ag-y-key" aria-hidden="true">
      <p><svg viewBox="0 0 30 20"><path d="M1 11C5 4 10 8 14 6C19 3 25 5 29 9C27 16 20 14 15 16C9 18 4 16 1 11Z" fill="#f3e9ff" opacity=".5" /><path d="M7 11C11 8 19 8 23 10C20 13 11 14 7 11Z" fill="#f3e9ff" opacity=".45" /></svg><span>{say("mist", { low: plainUsd(flips.low), high: plainUsd(flips.high) })}</span></p>
      <p><svg viewBox="-15 -10 30 20"><path d="M-13 0H13" stroke="#fff6e6" strokeWidth={3} strokeDasharray=".1 6.5" strokeLinecap="round" /><Coin /></svg><span>{say("coin", { mid: plainUsd(flips.mid) })}</span></p>
    </div>}
  </div>;
}
/** A coin in the air. */
const Coin = () => <g strokeLinejoin="round"><circle r={6.6} fill="#ffc93c" stroke={INK} strokeWidth={2.6} /><path d="M-1.8 -3.2C-4 -1.6 -4 1.6 -1.8 3.2" fill="none" stroke="#fff1c4" strokeWidth={1.8} strokeLinecap="round" /></g>;
