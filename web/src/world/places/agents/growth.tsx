"use client";
/**
 * ITS GROWTH AS LAND: the ridge is its return over time, the chalk line is nought, and its flag stands at today. A finger
 * or the arrow keys carry the flag back along the ridge, and it says what the return was there. Whether there is a history
 * that may be drawn at all, and which periods it reaches, is decided in useAgentProfile and useGrowthChart.
 */
import { useId, useMemo } from "react";
import { pctBps } from "@/terminal/live";
import type { ProfileAgent } from "@/terminal/profile-view";
import { useFrame } from "../../frame/frame";
import { Words } from "../../kit";
import { clamp, seedOf, useSize } from "../../kit/hand";
import { shortDay, when } from "../../logic/at";
import { useGrowthChart } from "../../logic/useGrowthChart";
import type { Look } from "../../look";
import { useWords } from "../../words";
import { chalkAt, groundOf, momentsOf, under } from "./land";
import { LandArt } from "./land-art";
import { plain } from "./plain";
import { useWalk } from "./walk";
import { AGENTS } from "./words";

const bps = (v: number) => pctBps(Math.round(v * 10_000));
export function Growth({ agent, look, nowMs }: { agent: ProfileAgent; look: Look; nowMs: number }) {
  const say = useWords("agents", AGENTS), chart = useGrowthChart({ agent }), id = useId().replace(/[^\w-]/g, ""), { wide } = useFrame(), [box, { w }] = useSize<HTMLDivElement>(), h = wide ? 250 : 232, seed = seedOf(agent.slug) % 97;
  const drawn = chart.phase === "plain" ? { values: chart.values, times: null } : chart.slice.state === "ok" ? { values: chart.slice.values, times: agent.growthPoints!.filter((p) => p.at >= (chart.slice as { from: number }).from).map((p) => p.at * 1000) } : null, key = drawn ? `${drawn.values.length}.${drawn.values[0]}.${drawn.values.at(-1)}` : "";
  const m = useMemo(() => (drawn ? momentsOf(drawn.values, drawn.times) : []), [key]), g = useMemo(() => (w && m.length > 1 ? groundOf(m, w, h, { top: 108, foot: 32, side: 26 }) : null), [m, w, h]); // eslint-disable-line react-hooks/exhaustive-deps

  const { i, hands } = useWalk(m.length, g ? (x) => under(g, x) : null, m), p = g?.points[i], now = m[i];

  const words = now ? bps(now.v) : "", time = now?.at ? when(now.at, nowMs) : null, right = !!p && p.x > w - 86, half = time && time.length > 14 ? 84 : 54; const zero = m[0]?.at ? say("zeroOn", { day: shortDay(m[0].at) }) : "0%", chalk = useMemo(() => (g ? chalkAt(g, zero.length * 6.9 + 4, w) : null), [g, zero, w]);
  return <div className="ag-growth" ref={box}>
    {chart.phase === "windows" && <Words label={say("period")} value={chart.active} onPick={(x) => chart.setPicked(x as typeof chart.active)} items={chart.windows.map((x) => ({ id: x.id, label: say(`win${x.id}` as "winALL") }))} />}
    {g && p && now ? <div className="ag-land" role="slider" tabIndex={0} aria-label={say("growth")} aria-valuemin={0} aria-valuemax={m.length - 1} aria-valuenow={i} aria-valuetext={time ? `${words}, ${time}` : words} {...hands} style={{ height: h }}>
      <LandArt id={id} w={w} h={h} g={g} seed={seed} at={p} right={right} cloth={look.dyes.cloth} accent={look.dyes.accent} />
      <span className="ag-land-0" data-over={chalk?.over || undefined} style={{ left: chalk?.x ?? 11, top: chalk ? g.zero : h - 32 }} aria-hidden="true">{zero}</span>
      <span className="ag-land-tag" style={{ left: clamp(p.x, half, w - half), top: Math.max(8, p.y - 98) }} data-tone={now.v > 0.00005 ? "more" : now.v < -0.00005 ? "less" : undefined} aria-hidden="true"><b>{words}</b><i>{time ?? say("lastRead")}</i></span>
    </div> : <p className="ag-long">{chart.phase === "windows" ? plain(chart.says, say) : null}</p>}
    {g && <p className="ag-small">{plain(chart.phase === "plain" ? chart.words : chart.says, say)}</p>}
  </div>;
}
