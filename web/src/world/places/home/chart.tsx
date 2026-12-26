"use client";
/**
 * THE CHART SOMEBODY ASKED FOR: the last thirty days, and, when that was the question, where the agent would go long and
 * where short. It draws the lines itself, one after the other. What it reads out of the prices is worked out in
 * logic/chart-reading.ts and always stands beside how often the same reading was right before. Nothing here can buy or sell.
 */
import { useEffect, useMemo, useState } from "react";
import { usdFixed } from "@/lib/format";
import { coinPrice } from "@/terminal/live";
import { requestJson, RequestError } from "@/terminal/request-json";
import { useFrame } from "../../frame/frame";
import { usePose } from "../../frame/him";
import { OnHill } from "../../frame/hill";
import { Gold, Mist, Say, Trouble, Why } from "../../kit";
import { f1, ruled, useSize } from "../../kit/hand";
import { Sheet } from "../../kit/paper";
import { readChart, type Candle, type Zone } from "../../logic/chart-reading";
import { chartHref } from "../../logic/place";
import { useWords } from "../../words";
import { useAtHome, useTop } from "./hills/book";
import { change } from "../market/figures";
import { CHART, nameOf } from "./words-chart";
import "./chart.css";

type Answer = { market: string; stale: boolean; bars: Candle[] };
type Got = { of: string; is: Answer | "none" | "unread" } | null;

/** Cents say nothing about a Bitcoin. */
const priceOf = (n: number) => (n >= 1_000 ? usdFixed(n, 0) : coinPrice(n));
/** Several bars become one where there is no room for all: a candle that can't be seen says nothing. */
export function together(bars: readonly Candle[], most: number): Candle[] {
  const k = Math.max(1, Math.ceil(bars.length / Math.max(1, most))), out: Candle[] = [];
  // Counted from the end, so that the newest candle is always a whole one.
  for (let end = bars.length; end > 0; end -= k) { const part = bars.slice(Math.max(0, end - k), end); out.unshift({ timeMs: part[0]!.timeMs, open: part[0]!.open, close: part.at(-1)!.close, high: Math.max(...part.map((b) => b.high)), low: Math.min(...part.map((b) => b.low)) }); }
  return out;
}

function Picture({ bars, long, short, sides, label, say }: { bars: Candle[]; long: Zone | null; short: Zone | null; sides: boolean; label: string; say: (key: "isLong" | "isShort" | "isNow") => string }) {
  const { wide } = useFrame(), [box, { w, h }] = useSize<HTMLDivElement>(), side = 74, W = Math.max(0, w - side - 16), now = bars.at(-1)!.close;
  const shown = useMemo(() => (W > 40 ? together(bars, Math.floor(W / 5)) : []), [bars, W]);
  const zones = sides ? [long, short].filter((z): z is Zone => !!z) : [], low = Math.min(...bars.map((b) => b.low), ...zones.flatMap((z) => [z.from, z.wrongAt])), high = Math.max(...bars.map((b) => b.high), ...zones.flatMap((z) => [z.to, z.wrongAt]));
  const top = 22, y = (p: number) => top + (1 - (p - low) / (high - low || 1)) * (h - top - 24), step = shown.length ? W / shown.length : 1, thick = Math.max(2, Math.min(9, step * 0.62));
  const path = (up: boolean) => { let wick = "", body = ""; shown.forEach((b, i) => { if ((b.close >= b.open) !== up) return; const x = 10 + (i + 0.5) * step, a = y(Math.max(b.open, b.close)), z = Math.max(1.6, y(Math.min(b.open, b.close)) - a); wick += `M${f1(x)} ${f1(y(b.high))}V${f1(y(b.low))}`; body += `M${f1(x - thick / 2)} ${f1(a)}h${f1(thick)}v${f1(z)}h${f1(-thick)}Z`; }); return { wick, body }; };
  // The words at the edge keep clear of each other, the price of now in the middle of them.
  const tags = [{ is: "now", at: y(now), word: say("isNow"), price: now }, ...(sides && long ? [{ is: "long", at: y((long.from + long.to) / 2), word: say("isLong"), price: (long.from + long.to) / 2 }] : []), ...(sides && short ? [{ is: "short", at: y((short.from + short.to) / 2), word: say("isShort"), price: (short.from + short.to) / 2 }] : [])].sort((a, b) => a.at - b.at);
  for (let i = 1; i < tags.length; i++) tags[i]!.at = Math.max(tags[i]!.at, tags[i - 1]!.at + 36); const over = tags.at(-1)!.at - (h - 22); if (over > 0) for (let i = tags.length - 1, edge = h - 22; i >= 0; i--) { tags[i]!.at = Math.min(tags[i]!.at, edge); edge = tags[i]!.at - 36; }
  const area = (z: Zone, is: "long" | "short") => { const a = y(z.to), b = y(z.from); return <g key={is} className={`ch-zone ch-${is}`}><rect x={10} y={f1(a)} width={W} height={f1(Math.max(5, b - a))} rx={3} /><path className="ch-edge" pathLength={1} d={ruled(W, is === "long" ? 3 : 8, 1.4, 0)} transform={`translate(10 ${f1(is === "long" ? a : Math.max(b, a + 5))}) scale(${(W / (Math.floor(W / 22) * 22)).toFixed(3)} 1)`} /><path className="ch-wrong" d={`M10 ${f1(y(z.wrongAt))}H${f1(10 + W)}`} /></g>; };
  return <div ref={box} className="ch-paper" data-wide={wide ? "" : undefined} role="img" aria-label={label}><Sheet w={w} h={h} seed={23} head depth={5} />
    {W > 40 && <><svg className="ch-draw" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false">
      {sides && long && area(long, "long")}{sides && short && area(short, "short")}
      <g className="ch-candles">{[true, false].map((up) => { const p = path(up); return <g key={String(up)} className={up ? "ch-up" : "ch-down"}><path className="ch-wick" d={p.wick} /><path className="ch-body" d={p.body} /></g>; })}</g>
      <path className="ch-now" d={`M10 ${f1(y(now))}H${f1(10 + W)}`} />
    </svg>{tags.map((t) => <span key={t.is} aria-hidden="true" className={`ch-tag ch-tag-${t.is}`} style={{ top: t.at }}><b>{t.word}</b>{priceOf(t.price)}</span>)}</>}
  </div>;
}

export default function Chart() {
  const { here } = useFrame(), say = useWords("chart", CHART), top = useTop(), market = here.id ?? "BTC", sides = here.open === "sides", name = nameOf(market), [got, setGot] = useState<Got>(null), [again, setAgain] = useState(0);
  useAtHome(); usePose(sides ? "think" : null);
  useEffect(() => {
    let gone = false; setGot((g) => (g?.of === market && typeof g.is === "object" ? g : null));
    requestJson<Answer>(`/api/chart?market=${encodeURIComponent(market)}`).then((is) => { if (!gone) setGot({ of: market, is: Array.isArray(is?.bars) && is.bars.length ? is : "unread" }); }, (e) => { if (!gone) setGot({ of: market, is: e instanceof RequestError && e.status === 404 ? "none" : "unread" }); });
    return () => { gone = true; };
  }, [market, again]);
  const is = got?.of === market ? got.is : null, bars = is && typeof is === "object" ? is.bars : null, r = useMemo(() => (bars ? readChart(bars) : null), [bars]);
  if (!bars || typeof is !== "object" || !is) return <OnHill label={say("label")} top={top} className="ch">{is === "none" ? <><Say>{say("none")}</Say><Why>{say("noneWhy")}</Why></> : is === "unread" ? <Trouble onRetry={() => { setGot(null); setAgain((n) => n + 1); }}>{say("unread")}</Trouble> : <Mist />}</OnHill>;
  const now = bars.at(-1)!.close, was = bars[0]!.open, pct = Math.round((now / was - 1) * 1000) / 10, days = Math.max(1, Math.round((bars.at(-1)!.timeMs - bars[0]!.timeMs) / 86_400_000)), p = priceOf, a = r?.record;
  const picture = <Picture key={market} bars={bars} long={r?.long ?? null} short={r?.short ?? null} sides={sides && !!r} say={say} label={say("picture", { name, days, low: p(Math.min(...bars.map((b) => b.low))), high: p(Math.max(...bars.map((b) => b.high))) })} />;
  const since = pct === 0 ? say("monthEven", { days }) : say("month", { pct: change(pct), days });
  return <OnHill label={say("label")} top={top} className="ch">
    <Say>{!sides ? say("shown", { name, price: p(now) }) : !r ? say("few") : say(r.lean, { name })}</Say>
    <Why>{!sides ? since : r?.lean === "wait" ? say("waitWhy") : say("shown", { name, price: p(now) })}{is.stale ? ` ${say("old")}` : ""}</Why>
    {picture}
    {sides && r && a ? <div className="ch-read"><p>{r.long ? say("longAt", { a: p(r.long.from), b: p(r.long.to), c: p(r.long.wrongAt) }) : say("noLong")}</p><p>{r.short ? say("shortAt", { a: p(r.short.from), b: p(r.short.to), c: p(r.short.wrongAt) }) : say("noShort")}</p>
      <p className="ch-record">{a.of ? say("record", { right: a.right, of: a.of }) : say("noRecord")}{a.of > 0 && a.right / a.of < 0.6 ? ` ${say("coin")}` : ""} {say("only")}</p></div>
      : !sides && r ? <div className="ch-do"><Gold href={chartHref(market, true)}>{say("ask")}</Gold></div> : null}
  </OnHill>;
}
