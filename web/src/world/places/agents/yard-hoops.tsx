"use client";
/**
 * FOUR HOOPS IN A ROW, one for each question, and an arrow that flies through those that hold. It falls before the first one
 * that does not and stays there. A hoop further on still shows whether it would hold, because that has been answered too.
 * Who wants things calm sees at once where the arrow lies.
 */
import { useEffect, type CSSProperties } from "react";
import { decimalAmount, count } from "@/lib/format";
import { play, useCalm } from "../../kit";
import { f1, INK, useSize } from "../../kit/hand";
import { cx } from "../../kit/touch";
import { useWords } from "../../words";
import { YARD } from "./words";
import { signedUsd } from "./yard-looks";
import { holdsOf, through, type Way, type Yard } from "./yard-read";

const WILLOW = { yes: "#ffc93c", no: "#b48a5c", open: "#8f7aad" }, H = 97, MID = 31, RY = 25, RX = 12.5, EARTH = 79;
const ring = (d: string, c: string) => <><path d={d} stroke={INK} strokeWidth={8.8} /><path d={d} stroke={c} strokeWidth={4.4} className="ag-y-willow" /></>;
/** Seen from behind the archer: the left half of a hoop is the far one, and the arrow passes before it and behind the right one. */
const Far = ({ x, c }: { x: number; c: string }) => <g><path d={`M${x} ${MID + RY}V${EARTH + 2}`} stroke={INK} strokeWidth={8.4} /><path d={`M${x} ${MID + RY}V${EARTH + 1}`} stroke="#a9713f" strokeWidth={3.8} />{ring(`M${x} ${MID - RY}A${RX} ${RY} 0 0 0 ${x} ${MID + RY}`, c)}</g>;
const Near = ({ x, c, broken }: { x: number; c: string; broken: boolean }) => <g>{broken ? <>{ring(`M${x} ${MID - RY}C${x + 7} ${MID - RY} ${x + 11} ${MID - 17} ${x + 12} ${MID - 9}`, c)}{ring(`M${x} ${MID + RY}C${x + 7} ${MID + RY} ${x + 11} ${MID + 18} ${x + 12} ${MID + 11}`, c)}<path d={`M${x + 12} ${MID - 9}l5.4 -3.4M${x + 12} ${MID - 9}l3.6 5.4M${x + 12} ${MID + 11}l5.6 2.6M${x + 12} ${MID + 11}l2.6 -5.8`} stroke={INK} strokeWidth={2.8} /></> : ring(`M${x} ${MID - RY}A${RX} ${RY} 0 0 1 ${x} ${MID + RY}`, c)}</g>;

export function FourHoops({ way, yard }: { way: Way; yard: Yard }) {
  const say = useWords("yard", YARD), calm = useCalm(), [box, { w }] = useSize<HTMLDivElement>(), W = w || 340, col = W / 4, a = way.asked, holds = a ? holdsOf(a) : [null, null, null, null] as const, n = a ? through(a) : -1, xs = [0, 1, 2, 3].map((i) => Math.round(col * (i + 0.5)));
  useEffect(() => { if (!calm && n > 0) { const t = setTimeout(() => play("whoosh"), 260); return () => clearTimeout(t); } return undefined; }, [n, calm]);
  // Of the days and the trades the ones that are still missing are written; both, once there are enough.
  const need = yard.need, both = ([["trades", a?.long.trades ?? null, need.trades], ["days", a?.long.days ?? null, need.days]] as const).flatMap(([key, have, of]) => (have === null ? [] : [{ short: of !== null && have < of, words: say(key, { n: of !== null && have < of ? say("of", { n: count(have), of: count(of) }) : count(have) }) }])), long = (both.some((x) => x.short) ? both.filter((x) => x.short) : both).map((x) => x.words);
  const facts: [string, string[]][] = [[say("long"), long], [say("luck"), a && a.luck.ok !== null ? [a.luck.ok ? (need.sure !== null ? say("sure", { n: decimalAmount(need.sure) }) : "") : say("unsure")] : []], [say("flips"), a?.flips.ahead != null && yard.flippers !== null ? [say("of", { n: count(a.flips.ahead), of: count(yard.flippers) })] : []], [say("rest"), a?.rest.dollars != null ? [signedUsd(a.rest.dollars)] : []]];
  const colour = (i: number) => (holds[i] === true ? WILLOW.yes : holds[i] === false ? WILLOW.no : WILLOW.open), k = Math.min(0.78, col / 112), done = n === 4, tip = done ? W - 5 : n >= 0 ? xs[n]! - RX - 9 : 0;
  const grass = xs.flatMap((x, i) => [x - col * 0.34, x + col * 0.27].map((q, j) => `M${f1(q)} ${EARTH + 1}l-3.4 -${6 + ((i + j) % 3) * 2}M${f1(q + 1)} ${EARTH + 1}l.6 -${8 + ((i * 2 + j) % 3) * 2}M${f1(q + 2)} ${EARTH + 1}l4 -${5 + ((i + j * 2) % 3) * 2}`)).join("");
  return <div className="ag-y-hoops" ref={box}>
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={`M2 ${EARTH + 3}C${W * 0.2} ${EARTH - 1} ${W * 0.36} ${EARTH + 6} ${W * 0.52} ${EARTH + 2}S${W * 0.86} ${EARTH - 1} ${W - 2} ${EARTH + 3}C${W * 0.9} ${H - 2} ${W * 0.1} ${H - 2} 2 ${EARTH + 3}Z`} fill="#6b4296" stroke={INK} strokeWidth={2.8} />
      {xs.map((x, i) => <g key={i} className={cx(holds[i] === true && "ag-y-lit")} style={{ "--i": i } as CSSProperties}><Far x={x} c={colour(i)} /></g>)}
      {n >= 0 && <g className="ag-y-fly" data-done={done || undefined} style={{ "--x": `${tip}px`, "--mid": `${MID}px`, "--foot": `${done ? MID : EARTH + 2}px`, "--lean": done ? "0deg" : "57deg", "--t": `${0.42 + Math.max(0, n) * 0.2}s` } as CSSProperties}><g className="ag-y-fall"><g className="ag-y-lean"><Shaft k={k} /></g></g></g>}
      {xs.map((x, i) => <g key={i} className={cx(holds[i] === true && "ag-y-lit")} style={{ "--i": i } as CSSProperties}><Near x={x} c={colour(i)} broken={holds[i] === false} /></g>)}
      <path d={grass} stroke={INK} strokeWidth={5} /><path d={grass} stroke="#8a56b8" strokeWidth={2.2} />
    </svg>
    <ol aria-label={say("hoops")}>{facts.map(([label, under], i) => <li key={label} data-holds={holds[i] === true ? "yes" : holds[i] === false ? "no" : "open"}><b>{label}</b>{under.filter(Boolean).map((u) => <span key={u}><span className="mw-sr">, </span>{u}</span>)}<span className="mw-sr">, {say(holds[i] === true ? "through" : holds[i] === false ? "notThrough" : "notAsked")}</span></li>)}</ol>
  </div>;
}
/** The arrow of the house, lying: its point is at nought, and it is turned about that. */
const Shaft = ({ k }: { k: number }) => <g transform={`scale(${k.toFixed(3)}) translate(-30.5 0)`}><path d="M-25 0H17" stroke={INK} strokeWidth={7.6} /><path d="M-25 0H17" stroke="#c98f55" strokeWidth={3.2} /><path d="M-11 1.5L-18.5 9.5H-29.5L-22 1.5Z" fill="#e8394a" stroke={INK} strokeWidth={2.8} /><path d="M-11 -1.5L-18.5 -9.5H-29.5L-22 -1.5Z" fill="#fff6e6" stroke={INK} strokeWidth={2.8} /><path d="M30.5 0L12 7.5L16.5 0L12 -7.5Z" fill="#dfe6ee" stroke={INK} strokeWidth={2.8} /></g>;
