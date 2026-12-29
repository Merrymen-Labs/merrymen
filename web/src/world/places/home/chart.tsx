"use client";
/**
 * THE CHART SOMEBODY ASKED FOR: the last thirty days, and, when that was the question, where the agent would go long and
 * where short. It draws the lines itself, one after the other. What it reads out of the prices is worked out in
 * logic/chart-reading.ts and always stands beside how often the same reading was right before. Nothing here can buy or sell.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { requestJson, RequestError } from "@/terminal/request-json";
import { useFrame, useOwner } from "../../frame/frame";
import { usePose } from "../../frame/him";
import { OnHill } from "../../frame/hill";
import { Gold, Mist, Say, Trouble, Why } from "../../kit";
import { f1, ruled, useSize } from "../../kit/hand";
import { Sheet } from "../../kit/paper";
import { CHART_STEP, type Candle } from "../../logic/chart-reading";
import { chartHref } from "../../logic/place";
import { useWords } from "../../words";
import { useAtHome, useTop } from "./hills/book";
import { noSuchChart, rememberChart } from "./chart-memory";
import { chartCopy, chartPrice, chartReply, isOld, type Band, type ChartReply } from "./chart-reply";
import { ChartVoice } from "./chart-voice";
import { CHART } from "./words-chart";
import "./chart.css";

type Got = { of: string; is: ChartReply } | null;

/** Several bars become one where there is no room for all: a candle that can't be seen says nothing. */
export function together(bars: readonly Candle[], most: number): Candle[] {
  const k = Math.max(1, Math.ceil(bars.length / Math.max(1, most))), out: Candle[] = [];
  // Counted from the end, so that the newest candle is always a whole one.
  for (let end = bars.length; end > 0; end -= k) { const part = bars.slice(Math.max(0, end - k), end); out.unshift({ timeMs: part[0]!.timeMs, open: part[0]!.open, close: part.at(-1)!.close, high: Math.max(...part.map((b) => b.high)), low: Math.min(...part.map((b) => b.low)) }); }
  return out;
}

function Picture({ bars, long, short, label, say }: { bars: Candle[]; long: Band | null; short: Band | null; label: string; say: (key: "isLong" | "isShort" | "isNow") => string }) {
  const { wide } = useFrame(), [box, { w, h }] = useSize<HTMLDivElement>(), now = bars.at(-1)!.close, tells = w >= 220, side = !tells ? 0 : [chartPrice(now), long?.tag, short?.tag].some((t) => t && t.length > 8 && t.length <= 10) ? 88 : 74, W = Math.max(0, w - side - 16);
  const shown = useMemo(() => (W > 40 ? together(bars, Math.floor(W / 5)) : []), [bars, W]);
  const zones = [long, short].filter((z): z is Band => !!z), low = Math.min(...bars.map((b) => b.low), ...zones.flatMap((z) => [z.from, z.wrongAt])), high = Math.max(...bars.map((b) => b.high), ...zones.flatMap((z) => [z.to, z.wrongAt]));
  const top = 22, y = (p: number) => (high === low ? h / 2 : top + (1 - (p - low) / (high - low)) * (h - top - 24)), step = shown.length ? W / shown.length : 1, thick = Math.max(2, Math.min(9, step * 0.62));
  const path = (up: boolean) => { let wick = "", body = ""; shown.forEach((b, i) => { if ((b.close >= b.open) !== up) return; const x = 10 + (i + 0.5) * step, a = y(Math.max(b.open, b.close)), z = Math.max(1.6, y(Math.min(b.open, b.close)) - a); wick += `M${f1(x)} ${f1(y(b.high))}V${f1(y(b.low))}`; body += `M${f1(x - thick / 2)} ${f1(a)}h${f1(thick)}v${f1(z)}h${f1(-thick)}Z`; }); return { wick, body }; };
  // The words at the edge keep clear of each other, the price of now in the middle of them.
  const tags = [{ is: "now", at: y(now), word: say("isNow"), price: chartPrice(now) }, ...(long ? [{ is: "long", at: y(long.mid), word: say("isLong"), price: long.tag }] : []), ...(short ? [{ is: "short", at: y(short.mid), word: say("isShort"), price: short.tag }] : [])].sort((a, b) => a.at - b.at);
  for (let i = 1; i < tags.length; i++) tags[i]!.at = Math.max(tags[i]!.at, tags[i - 1]!.at + 36); const over = tags.at(-1)!.at - (h - 22); if (over > 0) for (let i = tags.length - 1, edge = h - 22; i >= 0; i--) { tags[i]!.at = Math.min(tags[i]!.at, edge); edge = tags[i]!.at - 36; }
  // A thin place is drawn a little higher than it is, away from the price of now and never across it.
  const area = (z: Band, is: "long" | "short") => { const tall = Math.max(5, y(z.from) - y(z.to)), a = is === "long" ? y(z.to) : y(z.from) - tall, b = a + tall; return <g key={is} className={`ch-zone ch-${is}`}><rect x={10} y={f1(a)} width={W} height={f1(tall)} rx={3} /><path className="ch-edge" pathLength={1} d={ruled(W, is === "long" ? 3 : 8, 1.4, 0)} transform={`translate(10 ${f1(is === "long" ? a : b)}) scale(${(W / (Math.floor(W / 22) * 22)).toFixed(3)} 1)`} /><path className="ch-wrong" d={`M10 ${f1(y(z.wrongAt))}H${f1(10 + W)}`} /></g>; };
  return <div ref={box} className="ch-paper" data-wide={wide ? "" : undefined} role="img" aria-label={label}><Sheet w={w} h={h} seed={23} head depth={5} />
    {W > 40 && <><svg className="ch-draw" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false">
      {long && area(long, "long")}{short && area(short, "short")}
      <g className="ch-candles">{[true, false].map((up) => { const p = path(up); return <g key={String(up)} className={up ? "ch-up" : "ch-down"}><path className="ch-wick" d={p.wick} /><path className="ch-body" d={p.body} /></g>; })}</g>
      <path className="ch-now" d={`M10 ${f1(y(now))}H${f1(10 + W)}`} />
    </svg>{tells && tags.map((t) => <span key={t.is} aria-hidden="true" className={`ch-tag ch-tag-${t.is}`} style={{ top: t.at, width: side - 8 }}><b>{t.word}</b>{t.price.length <= 10 ? t.price : null}</span>)}</>}
  </div>;
}

/** The prices of one market, asked for again by themselves whenever a candle has ended, and until the new one is there. Meanwhile the old ones stay, and so they do when asking fails. */
function useSeries(market: string): { is: ChartReply | null; again: () => void } {
  const [got, setGot] = useState<Got>(null), [turn, setTurn] = useState(0), tries = useRef(0), is = got?.of === market ? got.is : null, series = is && typeof is === "object" ? is : null;
  useEffect(() => {
    let gone = false; const put = (reply: ChartReply) => { if (!gone) setGot((g) => (reply === "unread" && g?.of === market && typeof g.is === "object" ? g : { of: market, is: reply })); };
    requestJson<unknown>(`/api/chart?market=${encodeURIComponent(market)}`).then((data) => put(chartReply(data, market, Date.now())), (e) => put(e instanceof RequestError && e.status === 404 ? "none" : "unread"));
    return () => { gone = true; };
  }, [market, turn]);
  useEffect(() => {
    if (!series) return; const old = () => isOld(series, Date.now()), end = () => Math.max(250, series.asOfMs + CHART_STEP - Date.now()); let sleeps = false, t: ReturnType<typeof setTimeout>;
    // A clock can wake too early, and a tab that nobody sees asks for nothing: it does when it is looked at again.
    const look = () => { clearTimeout(t); if (!old()) t = setTimeout(look, end()); else if (document.hidden) sleeps = true; else { tries.current++; setTurn((n) => n + 1); } };
    if (!old()) tries.current = 0; t = setTimeout(look, old() ? Math.min(300_000, 15_000 * 2 ** Math.max(0, tries.current - 1)) : end());
    const back = () => { if (!document.hidden && old() && (sleeps || !tries.current)) look(); }; document.addEventListener("visibilitychange", back); window.addEventListener("focus", back);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", back); window.removeEventListener("focus", back); };
  }, [series, turn]);
  return { is, again: () => { setGot(null); setTurn((n) => n + 1); } };
}

export default function Chart() {
  const { here } = useFrame(), { mineSlug } = useOwner(), say = useWords("chart", CHART), top = useTop(), market = here.id ?? "BTC", sides = here.open === "sides", { is, again } = useSeries(market);
  useAtHome(); usePose(sides ? "think" : null);
  const series = is && typeof is === "object" ? is : null, old = !!series && isOld(series, Date.now()), copy = useMemo(() => (series ? chartCopy(series, market, sides, say, old) : null), [series, market, sides, say, old]);
  const shown = !!series; useEffect(() => { if (shown) rememberChart(mineSlug, { market, asks: sides ? "sides" : "chart" }); else if (is === "none") noSuchChart(market); }, [shown, is === "none", mineSlug, market, sides]); // eslint-disable-line react-hooks/exhaustive-deps
  const voice = <ChartVoice key={`${market}/${sides}`} text={copy?.speech ?? null} />;
  if (!series || !copy) return <OnHill label={say("label")} top={top} className="ch">{voice}{is === "none" ? <><Say>{say("none")}</Say><Why>{say("noneWhy")}</Why></> : is === "unread" ? <Trouble onRetry={again}>{say("unread")}</Trouble> : <Mist />}</OnHill>;
  const { headline, under, note, levels } = copy;
  return <OnHill label={say("label")} top={top} className="ch">{voice}
    <Say>{headline}</Say>
    {under && <Why>{under}</Why>}{note && <Why>{note}</Why>}
    <Picture key={market} bars={series.bars} long={levels?.long ?? null} short={levels?.short ?? null} say={say} label={copy.picture} />
    {levels ? <div className="ch-read"><p>{levels.lower}</p><p>{levels.upper}</p><p className="ch-record">{levels.small}</p></div>
      : !sides && copy.reads ? <div className="ch-do"><Gold href={chartHref(market, true)}>{say("ask")}</Gold></div> : null}
  </OnHill>;
}
