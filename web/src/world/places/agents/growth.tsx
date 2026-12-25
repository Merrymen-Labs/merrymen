"use client";
/**
 * ITS GROWTH AS LAND: the ridge is its return over time, the chalk line is nought, and its flag stands at today. A finger
 * or the arrow keys carry the flag back along the ridge, and it says what the return was there. Whether there is a history
 * that may be drawn at all, and which periods it reaches, is decided in useAgentProfile and useGrowthChart.
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { pctBps } from "@/terminal/live";
import type { ProfileAgent } from "@/terminal/profile-view";
import { useFrame } from "../../frame/frame";
import { Words } from "../../kit";
import { clamp, cut, INK, seedOf, useSize } from "../../kit/hand";
import { play } from "../../kit/sound";
import { shortDay, when } from "../../logic/at";
import { useGrowthChart } from "../../logic/useGrowthChart";
import type { Look } from "../../look";
import { useWords } from "../../words";
import { farHill, groundOf, momentsOf, tufts, under } from "./land";
import { plain } from "./plain";
import { AGENTS } from "./words";

const STAYS = 4200, bps = (v: number) => pctBps(Math.round(v * 10_000));
export function Growth({ agent, look, nowMs }: { agent: ProfileAgent; look: Look; nowMs: number }) {
  const say = useWords("agents", AGENTS), chart = useGrowthChart({ agent }), id = useId().replace(/[^\w-]/g, ""), { wide } = useFrame(), [box, { w }] = useSize<HTMLDivElement>(), h = wide ? 250 : 232, seed = seedOf(agent.slug) % 97;
  const drawn = chart.phase === "plain" ? { values: chart.values, times: null } : chart.slice.state === "ok" ? { values: chart.slice.values, times: agent.growthPoints!.filter((p) => p.at >= (chart.slice as { from: number }).from).map((p) => p.at * 1000) } : null, key = drawn ? `${drawn.values.length}.${drawn.values[0]}.${drawn.values.at(-1)}` : "";
  const m = useMemo(() => (drawn ? momentsOf(drawn.values, drawn.times) : []), [key]), g = useMemo(() => (w && m.length > 1 ? groundOf(m, w, h, { top: 104, foot: 36, side: 26 }) : null), [m, w, h]); // eslint-disable-line react-hooks/exhaustive-deps

  const [at, setAt] = useState<number | null>(null), i = at === null ? m.length - 1 : clamp(at, 0, m.length - 1), p = g?.points[i], now = m[i], hold = useRef<{ x: number; on: boolean } | null>(null), t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => { setAt(null); }, [m]); useEffect(() => () => clearTimeout(t.current), []);
  const leave = () => { clearTimeout(t.current); t.current = setTimeout(() => setAt(null), STAYS); }, to = (n: number) => { clearTimeout(t.current); const k = clamp(n, 0, m.length - 1); if (k !== i) play("tick", 0.2); setAt(k); };
  const pull = (e: PointerEvent<HTMLDivElement>) => { if (g) to(under(g, e.clientX - e.currentTarget.getBoundingClientRect().left)); };
  const hands = { onPointerDown: (e: PointerEvent<HTMLDivElement>) => { hold.current = { x: e.clientX, on: false }; pull(e); }, onPointerMove: (e: PointerEvent<HTMLDivElement>) => { if (e.pointerType === "mouse" || hold.current) { if (hold.current && !hold.current.on && Math.abs(e.clientX - hold.current.x) > 5) { hold.current.on = true; e.currentTarget.setPointerCapture(e.pointerId); } pull(e); } }, onPointerUp: () => { hold.current = null; leave(); }, onPointerCancel: () => { hold.current = null; leave(); }, onPointerLeave: () => { if (!hold.current) leave(); } };
  const keys = (e: KeyboardEvent) => { const by = ({ ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 } as Record<string, number>)[e.key], end = e.key === "Home" ? 0 : e.key === "End" ? m.length - 1 : null; if (by === undefined && end === null) return; e.preventDefault(); to(end ?? i + by!); leave(); };

  const words = now ? bps(now.v) : "", time = now?.at ? when(now.at, nowMs) : null, one = look.dyes.cloth, two = look.dyes.accent, right = !!p && p.x > w - 86;
  return <div className="ag-growth" ref={box}>
    {chart.phase === "windows" && <Words label={say("period")} value={chart.active} onPick={(x) => chart.setPicked(x as typeof chart.active)} items={chart.windows.map((x) => ({ id: x.id, label: say(`win${x.id}` as "winALL") }))} />}
    {g && p && now ? <div className="ag-land" role="slider" tabIndex={0} aria-label={say("growth")} aria-valuemin={0} aria-valuemax={m.length - 1} aria-valuenow={i} aria-valuetext={time ? `${words}, ${time}` : words} onKeyDown={keys} {...hands} style={{ height: h }}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false">
        <defs><linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#47307f" /><stop offset=".45" stopColor="#8f4a8f" /><stop offset=".74" stopColor="#ea7f78" /><stop offset="1" stopColor="#ffc27a" /></linearGradient><linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4b2f63" /><stop offset="1" stopColor="#241733" /></linearGradient><clipPath id={`${id}c`}><path d={cut(w - 4, h - 4, seed, 18)} transform="translate(2 2)" /></clipPath></defs>
        <g clipPath={`url(#${id}c)`}><rect width={w} height={h} fill={`url(#${id}s)`} /><circle cx={w * (0.2 + (seed % 7) * 0.09)} cy={h * 0.56} r={46} fill="#ffe3a6" opacity={0.2} /><circle cx={w * (0.2 + (seed % 7) * 0.09)} cy={h * 0.56} r={27} fill="#ffe3a6" /><path d={farHill(w, h, seed, h * 0.62, 11)} fill="#8a4a86" opacity={0.75} /><path d={farHill(w, h, seed + 4, h * 0.73, 9)} fill="#643a78" />
          <path d={g.land} fill={`url(#${id}g)`} /><path d={tufts(g, seed, 9)} fill="none" stroke="#5c3a7d" strokeWidth={2.6} strokeLinecap="round" /><path d={g.ridge} fill="none" stroke={INK} strokeWidth={8} strokeLinejoin="round" /><path d={g.ridge} fill="none" stroke="#fff6e6" strokeWidth={3.6} strokeLinejoin="round" />
          <path d={`M4 ${g.zero}H${w - 4}`} fill="none" stroke={INK} strokeWidth={5} strokeDasharray="13 9" strokeLinecap="round" opacity={0.42} /><path d={`M4 ${g.zero}H${w - 4}`} fill="none" stroke="#fff6e6" strokeWidth={2.4} strokeDasharray="13 9" strokeLinecap="round" />
        </g><path d={cut(w - 4, h - 4, seed, 18)} transform="translate(2 2)" fill="none" stroke={INK} strokeWidth={3.4} />
        <g className="ag-land-flag" style={{ transform: `translate(${p.x}px,${p.y}px)` }} strokeLinejoin="round" strokeLinecap="round"><path d="M0 2V-46" stroke={INK} strokeWidth={6.4} /><path d="M0 2V-46" stroke="#e8cfae" strokeWidth={2.8} /><g transform={right ? "scale(-1 1)" : undefined}><path d="M1 -46C12 -51 20 -40 38 -43L33 -34L38 -25C22 -22 13 -32 1 -27Z" fill={one} stroke={INK} strokeWidth={2.8} /><path d="M1 -46C5 -47.8 9 -47.6 12.4 -46.6V-27.4C9 -28.6 5 -28.6 1 -27Z" fill={two} stroke="none" /></g><circle r={5.4} fill="#fff6e6" stroke={INK} strokeWidth={2.8} /></g>
      </svg>
      <span className="ag-land-0" style={{ top: g.zero }} aria-hidden="true">0%</span>
      <span className="ag-land-tag" style={{ left: clamp(p.x, 58, w - 58), top: Math.max(8, p.y - 98) }} data-tone={now.v > 0.00005 ? "more" : now.v < -0.00005 ? "less" : undefined} aria-hidden="true"><b>{words}</b><i>{time ?? say("lastRead")}</i></span>
      {m[0]!.at && <span className="ag-land-from" aria-hidden="true">{shortDay(m[0]!.at)}</span>}
    </div> : <p className="ag-long">{chart.phase === "windows" ? plain(chart.says) : null}</p>}
    {g && <p className="ag-small">{plain(chart.phase === "plain" ? chart.words : chart.says)}</p>}
  </div>;
}
