"use client";
/**
 * WHAT IT COST AND WHAT CAME BACK: two heaps of coins, true to scale, falling into place one by one. What came back beyond
 * the cost is green on top; what is missing is an empty outline up to where it should reach. Both are drawn in the same
 * place, as large and as fast, because a loss is not a smaller thing to say. The figure is in the sentence over it, in the
 * same colour, and is not said twice.
 */
import { useMemo, type CSSProperties, type RefObject } from "react";
import { usd } from "@/lib/format";
import { dice, ruled, useSize } from "../../../kit/hand";
import { useWords } from "../../../words";
import { coinsBetween, heightsOf, type Stacks as Figures } from "./one";
import { HILLS } from "./words";

const TALL = 112, THICK = 10, RY = 11.5, TOP = 16, BASE = TOP + TALL, H = BASE + 19;
type Skin = "paid" | "back" | "more"; interface Disc { x: number; y: number; h: number; skin: Skin; i: number; turn: number }

const pile = (cx: number, from: number, to: number, skin: Skin, seed: number, first: number): Disc[] => coinsBetween(from, to, THICK).map((c, k) => ({ x: cx + (dice(seed, k) - 0.5) * 4, y: BASE - c.at, h: c.h, skin, i: first + k, turn: dice(seed + 9, k) }));

export function Stacks({ s }: { s: Figures }) {
  const say = useWords("hills", HILLS), [box, { w }] = useSize<HTMLDivElement>(), rx = Math.min(46, w * 0.13), a = w * 0.25, b = w * 0.72;
  const { discs, cost, got } = useMemo(() => {
    const { cost, got, both } = heightsOf(s, TALL), paid = pile(a, 0, cost, "paid", 3, 0), back = pile(b, 0, both, "back", 5, paid.length);
    return { cost, got, discs: [...paid, ...back, ...pile(b, both, got, "more", 7, paid.length + back.length)] };
  }, [s, a, b]);
  const late = { "--i": discs.length } as CSSProperties, short = got < cost - 0.05;
  return <div className="hl-heaps" ref={box as RefObject<HTMLDivElement>}>
    {w > 0 && <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true" focusable="false">
      <path d={ruled(w, 23)} transform={`translate(0 ${BASE + 6})`} fill="#120f12" />
      <path className="hl-heaps-line" style={late} d={`M${a + rx + 7} ${BASE - cost}H${b - rx - 7}`} />
      {discs.map((d) => <Coin key={d.i} d={d} rx={rx} />)}
      {short && <g className="hl-heaps-gone" style={late}><path d={`M${b - rx} ${BASE - got}V${BASE - cost}A${rx} ${RY} 0 0 1 ${b + rx} ${BASE - cost}V${BASE - got}`} /><path d={`M${b - rx} ${BASE - cost}A${rx} ${RY} 0 0 0 ${b + rx} ${BASE - cost}`} /></g>}
    </svg>}
    <p style={{ left: a }}>{say("stackCost")} <b>{usd(s.costUsd)}</b></p><p style={{ left: b }}>{say("stackGot")} <b>{usd(s.gotUsd)}</b></p>
  </div>;
}

const TINT: Record<Skin, readonly [side: string, face: string, ring: string]> = { paid: ["#8e76b4", "#c9b7e4", "#8069a6"], back: ["#dd9d1f", "#ffd257", "#c98a1b"], more: ["#5fa838", "#a6e77d", "#569a33"] };
function Coin({ d, rx }: { d: Disc; rx: number }) {
  const [side, face, ring] = TINT[d.skin], l = d.x - rx, r = d.x + rx, top = d.y - d.h, thin = d.h < 5;
  return <g className="hl-heaps-c" style={{ "--i": d.i, "--turn": `${((d.turn - 0.5) * 26).toFixed(1)}deg` } as CSSProperties}>
    <path d={`M${l} ${top}V${d.y}A${rx} ${RY} 0 0 0 ${r} ${d.y}V${top}Z`} fill={side} stroke="#120f12" strokeWidth={2.4} strokeLinejoin="round" />
    {!thin && [-0.62, -0.3, 0.06, 0.42, 0.72].map((k) => <path key={k} d={`M${(d.x + rx * k).toFixed(1)} ${(top + RY * Math.sqrt(1 - k * k) + 2.4).toFixed(1)}v${(d.h - 4).toFixed(1)}`} stroke="#120f12" strokeOpacity={0.42} strokeWidth={1.7} strokeLinecap="round" />)}
    <ellipse cx={d.x} cy={top} rx={rx} ry={RY} fill={face} stroke="#120f12" strokeWidth={2.4} /><ellipse cx={d.x} cy={top} rx={rx * 0.72} ry={RY * 0.62} fill="none" stroke={ring} strokeWidth={2} />
  </g>;
}
