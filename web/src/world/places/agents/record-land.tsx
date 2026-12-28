"use client";
/**
 * A RECORD'S DAYS AS LAND: the ridge is what its first thousand dollars were worth, the chalk line is that thousand, and on
 * two dotted paths goes the same money in SPY and in Bitcoin. All three have one scale, up as well as down. A finger or the
 * arrow keys carry the flag along, and the lines below say what each of them stands at. One sentence says all of it.
 */
import { useId, useMemo } from "react";
import { useFrame } from "../../frame/frame";
import { clamp, f1, INK, seedOf, useSize } from "../../kit/hand";
import { clock, day as inFull, shortDay } from "../../logic/at";
import { useWords } from "../../words";
import { chalkAt, groundOf, under } from "./land";
import { LandArt } from "./land-art";
import { useWalk } from "./walk";
import type { Point, Rec } from "./record-read";
import { RECORD } from "./words-record";
import { DYES, plainUsd } from "./yard-looks";

const SIDE = 26, /** Never less than these many parts of the start are seen at once. */ ROOM = 0.16, PATHS = { spy: "#fff6e6", btc: "#ffc93c" } as const, SHORT_MS = 3 * 86_400_000;
export function RecordLand({ rec: r }: { rec: Rec }) {
  const say = useWords("record", RECORD), id = useId().replace(/[^\w-]/g, ""), { wide } = useFrame(), [box, { w }] = useSize<HTMLDivElement>(), h = wide ? 232 : 198, c = r.curve, start = r.big.start, first = c[0], last = c.at(-1), { cloth, accent } = DYES[r.key];
  const of = useMemo(() => ({ big: (p: Point) => p.big / start - 1, spy: (p: Point) => (p.spy === null || !r.spy ? null : p.spy / r.spy.start - 1), btc: (p: Point) => (p.btc === null || !r.btc ? null : p.btc / r.btc.start - 1) }), [r, start]);
  const g = useMemo(() => {
    if (!w || c.length < 2) return null; const also = c.flatMap((p) => [of.spy(p), of.btc(p)]).filter((v): v is number => v !== null), big = c.map(of.big);
    return groundOf(c.map((p, i) => ({ v: big[i]!, at: p.at })), w, h, { top: 104, foot: 14, side: SIDE, also: [...also, Math.min(0, ...also, ...big) + ROOM] });
  }, [c, w, h, of]);
  const paths = useMemo(() => (g ? (["btc", "spy"] as const).map((k) => ({ k, d: c.flatMap((p, i) => { const v = of[k](p); return v === null ? [] : [`${f1(g.points[i]!.x)} ${f1(g.y(v))}`]; }).join("L") })) : []), [g, c, of]);
  const { i, hands } = useWalk(c.length, g ? (x) => under(g, x) : null, c), p = g?.points[i], now = c[i], zero = plainUsd(start), chalk = useMemo(() => (g ? chalkAt(g, zero.length * 6.9 + 4, w) : null), [g, zero, w]);
  if (!first || !last || c.length < 2) return <p className="ag-small">{say("noCurve")}</p>;
  // In its first days there are several points a day, and the day alone would not tell them apart; after years it needs its year.
  const day = (ms: number) => (last.at - first.at <= SHORT_MS ? `${shortDay(ms)}, ${clock(ms)}` : new Date(ms).getFullYear() === new Date(last.at).getFullYear() ? shortDay(ms) : inFull(ms, last.at)), beside = (x: Point) => (x.spy === null || x.btc === null ? null : { spy: plainUsd(x.spy), btc: plainUsd(x.btc) });
  const words = now && { usd: plainUsd(now.big), when: day(now.at) }, by = now ? beside(now) : null, end = beside(last), told = [say("told", { start: zero, from: day(first.at), usd: plainUsd(last.big), to: day(last.at) }), end && say("toldBeside", end)].filter(Boolean).join(" ");
  return <div className="ag-y-land" ref={box}>
    <p id={`${id}t`} className="mw-sr">{told}</p>
    {g && p && now && words ? <div className="ag-land" role="slider" tabIndex={0} aria-label={say("curve", { usd: zero })} aria-describedby={`${id}t`} aria-valuemin={0} aria-valuemax={c.length - 1} aria-valuenow={i} aria-valuetext={by ? say("thenBeside", { ...words, ...by }) : say("then", words)} {...hands} style={{ height: h }}>
      <LandArt id={id} w={w} h={h} g={g} seed={seedOf(r.key) % 97} at={p} right={p.x > w - 86} cloth={cloth} accent={accent}>
        {paths.map(({ k, d }) => d && <g key={k} fill="none" strokeDasharray=".1 8" strokeLinecap="round" strokeLinejoin="round"><path d={`M${d}`} stroke={INK} strokeWidth={6.6} /><path d={`M${d}`} stroke={PATHS[k]} strokeWidth={3.8} /></g>)}
        {paths.map(({ k }) => { const v = of[k](now); return v === null ? null : <g key={k} className="ag-land-flag" style={{ transform: `translate(${p.x}px,${g.y(v)}px)` }}><Mark k={k} /></g>; })}
      </LandArt>
      <span className="ag-land-0" data-over={chalk?.over || undefined} style={{ left: chalk?.x ?? 11, top: chalk ? g.zero : h - 32 }} aria-hidden="true">{zero}</span>
      <span className="ag-land-tag" style={{ left: clamp(p.x, 58, w - 58), top: Math.max(8, p.y - 98) }} aria-hidden="true"><b>{words.usd}</b><i>{words.when}</i></span>
    </div> : <div style={{ height: h }} />}
    <div className="ag-y-key" aria-hidden="true">{(["spy", "btc"] as const).map((k) => now?.[k] != null && <p key={k}><svg viewBox="-15 -10 30 20"><path d="M-13 0H13" stroke={INK} strokeWidth={6.2} strokeDasharray=".1 6.5" strokeLinecap="round" /><path d="M-13 0H13" stroke={PATHS[k]} strokeWidth={3.6} strokeDasharray=".1 6.5" strokeLinecap="round" /><Mark k={k} /></svg><span>{say(k === "spy" ? "keySpy" : "keyBtc", { usd: plainUsd(now[k]!) })}</span></p>)}</div>
  </div>;
}
/** A slip of paper for the shares, a coin for Bitcoin. */
const Mark = ({ k }: { k: keyof typeof PATHS }) => (k === "spy" ? <path d="M-6 -6.4L6.4 -5.6L5.8 6.2L-6.4 5.6Z" fill={PATHS.spy} stroke={INK} strokeWidth={2.6} strokeLinejoin="round" /> : <g strokeLinejoin="round"><circle r={6.6} fill={PATHS.btc} stroke={INK} strokeWidth={2.6} /><path d="M-1.8 -3.2C-4 -1.6 -4 1.6 -1.8 3.2" fill="none" stroke="#fff1c4" strokeWidth={1.8} strokeLinecap="round" /></g>);
