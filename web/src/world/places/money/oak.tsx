"use client";
/**
 * THE OAK. Four heights, from the grass up, and what each gives today. Branches you have reached carry leaves, the others
 * buds; whoever looks after your money sits on yours. The words say all of it once more for whoever cannot see the tree.
 */
import { CIRCLE_TIERS, ENERGY } from "@merrymen/core";
import type { ReactNode } from "react";
import { count } from "@/lib/format";
import { Face, Gold } from "../../kit";
import { dice, INK, useSize } from "../../kit/hand";
import { useWords } from "../../words";
import { MONEY } from "./words";

export const LEVELS = CIRCLE_TIERS;
/** How high somebody stands who holds so many. */
export const levelOf = (tokens: number): number => LEVELS.reduce((at, l, i) => (tokens >= l.minTokens ? i : at), 0);
/** What a height adds to the one below it, read off the same table the service goes by. `thinks`: the day's thinking is measured by them at all. */
export const givesAt = (i: number, thinks: boolean): "all" | "both" | "ways" | "think" | "nothing" => { if (i === 0) return "all"; const l = LEVELS[i]!, below = LEVELS[i - 1]!, ways = l.bonusStrategies && !below.bonusStrategies, think = thinks && l.minTokens >= ENERGY.fullTokens && below.minTokens < ENERGY.fullTokens; return ways ? (think ? "both" : "ways") : think ? "think" : "nothing"; };

const BARK = "#8a5733", SHADE = "#6f4427", GREEN = ["#4f8a45", "#79b355", "#3b6f43"], PALE = ["#5a7a60", "#7a9a74", "#486551"], TRUNK = 34, X = 26, CROWN = 96;
function Leaf({ x, y, a, s, i }: { x: number; y: number; a: number; s: number; i: number }) { return <path d="M0 0C5 -8 15 -10 22 -5C17 3 8 6 0 0Z" transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`} fill={["#5f9c4a", "#7fb95a", "#4a8450"][i % 3]} stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />; }
/** The crown over the whole page: many round tufts with one line round all of them, and the light on their upper side. */
function Crown({ w, green }: { w: number; green: boolean }) {
  const c = green ? GREEN : PALE, n = Math.max(5, Math.round(w / 48)), low = Array.from({ length: n + 1 }, (_, i) => ({ x: 27 + ((w - 58) * i) / n, y: 62 - Math.sin((Math.PI * i) / n) * 10 + dice(i, 3) * 6, r: 23 + dice(i, 8) * 6 })), m = Math.max(3, n - 2), high = Array.from({ length: m + 1 }, (_, i) => ({ x: w * 0.15 + (w * 0.7 * i) / m, y: 38 - Math.sin((Math.PI * i) / m) * 9 + dice(i, 5) * 5, r: 22 + dice(i, 2) * 5 })), all = [...low, ...high];
  return <g>{all.map((t, i) => <circle key={`o${i}`} cx={t.x} cy={t.y} r={t.r + 3} fill={INK} />)}{low.map((t, i) => <circle key={`l${i}`} cx={t.x} cy={t.y} r={t.r} fill={c[2]} />)}{all.map((t, i) => <circle key={`f${i}`} cx={t.x} cy={t.y - 4} r={t.r - 3} fill={c[0]} />)}{high.map((t, i) => <circle key={`h${i}`} cx={t.x - 3} cy={t.y - 8} r={t.r * 0.52} fill={c[1]} />)}
    {[0.24, 0.55, 0.83].map((at, i) => <g key={at} transform={`translate(${w * at} ${70 + (i % 2) * 5}) rotate(${i * 9 - 8})`} stroke={INK} strokeWidth={2.2} strokeLinejoin="round"><path d="M-5 0C-5 8 -2 12 0 14C2 12 5 8 5 0Z" fill="#d99a4e" /><path d="M-7 1C-7 -5 7 -5 7 1Z" fill="#7d4a2b" /></g>)}</g>;
}
/** One height of it: its piece of the trunk, and the limb that its words stand on. */
function Wood({ i, green }: { i: number; green: boolean }) {
  const [ref, { w, h }] = useSize<HTMLSpanElement>(), top = i === LEVELS.length - 1, ground = i === 0, y = h - 22, wide = (n: number) => TRUNK - n * 4, a = wide(i), b = wide(i + 0.9), from = top ? 58 : 0, grass = `M0 ${h - 6}Q${w * 0.3} ${h - 13} ${w * 0.55} ${h - 7}T${w} ${h - 8}`;
  return <span ref={ref} className="mny-wood" aria-hidden="true">{w > 0 && <svg className="mw-art" viewBox={`0 0 ${w} ${h}`} width={w} height={h} focusable="false">
    {ground ? <><path d={grass} fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" /><path d={grass} fill="none" stroke="#7a4fa3" strokeWidth={3.4} strokeLinecap="round" />{Array.from({ length: 11 }, (_, k) => <path key={k} d={`M${X + 44 + k * ((w - 90) / 11)} ${h - 8}l${dice(k, 4) * 6 - 3} ${-7 - dice(k, 9) * 5}`} stroke="#7a4fa3" strokeWidth={2.6} strokeLinecap="round" />)}</>
      : <><path d={`M${X} ${y + 4}C${w * 0.3} ${y - 6} ${w * 0.62} ${y + 6} ${w - 14} ${y - 3}C${w * 0.64} ${y + 14} ${w * 0.32} ${y + 6} ${X} ${y + 17}Z`} fill={BARK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        {/* They hang under the limb and at its tip, so that no leaf ever lies on a word. */}
        {green ? [0.44, 0.58, 0.71, 0.83, 0.94].map((at, k) => <Leaf key={k} x={X + (w - 44) * at} y={y + 9 - at * 6} a={k % 2 ? 64 : 34} s={0.74 + dice(i, k) * 0.3} i={i + k} />).concat(<Leaf key="tip" x={w - 18} y={y - 2} a={-12} s={0.86} i={i} />) : [0.72, 0.9].map((at) => <circle key={at} cx={X + (w - 44) * at} cy={y + 10 - at * 5} r={3.6} fill="#7fb95a" stroke={INK} strokeWidth={2.2} />).concat(<circle key="tip" cx={w - 13} cy={y - 3} r={4.2} fill="#7fb95a" stroke={INK} strokeWidth={2.2} />)}</>}
    <path d={ground ? `M${X - b / 2} 0L${X - a / 2} ${h - 24}Q${X - a / 2 - 2} ${h - 10} ${X - a / 2 - 14} ${h - 5}Q${X} ${h - 12} ${X + a / 2 + 16} ${h - 5}Q${X + a / 2 + 2} ${h - 12} ${X + a / 2} ${h - 24}L${X + b / 2} 0` : `M${X - b / 2} ${from}L${X - a / 2} ${h}H${X + a / 2}L${X + b / 2} ${from}`} fill={BARK} />
    <path d={ground ? `M${X - b / 2} 0L${X - a / 2} ${h - 24}Q${X - a / 2 - 2} ${h - 10} ${X - a / 2 - 14} ${h - 5}M${X + a / 2 + 16} ${h - 5}Q${X + a / 2 + 2} ${h - 12} ${X + a / 2} ${h - 24}L${X + b / 2} 0` : `M${X - b / 2} ${from}L${X - a / 2} ${h}M${X + a / 2} ${h}L${X + a / 2 - 0.6} ${y + 15}M${X + b / 2 + 1.4} ${y + 1}L${X + b / 2} ${from}`} fill="none" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />
    <path d={`M${X - 3} ${from + (h - from) * 0.42}l2 ${h * 0.14}M${X + 4} ${h * 0.68}l-1 ${h * 0.12}`} fill="none" stroke={SHADE} strokeWidth={2.8} strokeLinecap="round" />{top && <Crown w={w} green={green} />}
  </svg>}</span>;
}

/** `at`: which height is yours; null where nobody could count. */
export function Oak({ at, thinks, face }: { at: number | null; thinks: boolean; face: { slug: string | null; look?: unknown } }) {
  const say = useWords("money", MONEY), links = { ways: <Gold small href="/settings#way">{say("tkWaysGo")}</Gold>, scout: <Gold small href="/alpha">{say("tkScout")}</Gold> };
  const gives = (i: number): ReactNode => { switch (givesAt(i, thinks)) { case "all": return say("tkAll"); case "both": return say.with("tkBoth", links); case "ways": return say.with("tkWays", links); case "think": return say("tkThink"); default: return say("tkNothing"); } };
  return <ol className="mny-oak" reversed style={{ "--crown": `${CROWN}px` } as object}>{LEVELS.map((l, i) => ({ l, i })).reverse().map(({ l, i }) => <li key={l.id} aria-current={at === i ? "true" : undefined}><Wood i={i} green={at !== null && at >= i} />
    <span className="mny-perch">{at === i ? <Face slug={face.slug} look={face.look} size={58} drawn /> : null}</span>
    <span className="mny-level"><b>{count(l.minTokens)}</b><i>{at === i ? say("tkHere") : l.name}</i><span>{gives(i)}</span></span></li>)}</ol>;
}
