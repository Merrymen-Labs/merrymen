"use client";
/** TWO CUPS ON A STRING, as they are drawn. The left one belongs to the reader's agent, the right one to the one whose page this is. */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useCalm } from "../../kit";
import { play } from "../../kit/sound";
import { Bounce, INK, move, rest, useSize } from "../../kit/hand";
import { cupsAt, dip, knotAt, KNOTS, stringPath, type Hung } from "./string";

const HIGH = 104, CORAL = "#f0755a", DARK = "#c9503c", CREAM = "#fff6e6";
const Cup = ({ r }: { r: React.RefObject<SVGGElement | null> }) => <g ref={r} stroke={INK} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round"><path d="M-17 -15.5L15 -10.5Q18 0 15 10.5L-17 15.5Z" fill={CORAL} /><path d="M2 -12.4L15 -10.5Q18 0 15 10.5L2 12.4Q5.5 0 2 -12.4Z" fill={DARK} stroke="none" /><path d="M-17 -15.5L15 -10.5Q18 0 15 10.5L-17 15.5" fill="none" /><ellipse cx={-17} cy={0} rx={5.6} ry={15.5} fill={CREAM} /><ellipse cx={-17} cy={0} rx={2.4} ry={9.6} fill="#e2cdb6" stroke="none" /></g>;

/** `on`: pulled tight. `heard`: words run along it. `knots`: how many are listened to already. */
export function Cups({ on, heard, knots, alone }: { on: boolean; heard: boolean; knots: number; /** Nobody holds the left cup. */ alone?: boolean }) {
  const calm = useCalm(), [box, { w }] = useSize<HTMLSpanElement>(), line = useRef<SVGPathElement>(null), under = useRef<SVGPathElement>(null), left = useRef<SVGGElement>(null), right = useRef<SVGGElement>(null), ties = useRef<SVGGElement>(null), s = useRef<{ b: Bounce; h: Hung; was: boolean } | null>(null), [seen, setSeen] = useState(false);
  useEffect(() => { const e = box.current; if (!e || typeof IntersectionObserver !== "function") return; const o = new IntersectionObserver(([x]) => setSeen(!!x?.isIntersecting)); o.observe(e); return () => o.disconnect(); }, [box]);
  useLayoutEffect(() => {
    if (!w) return; const k = (s.current ??= { b: new Bounce(on ? 1 : 0, on ? 1 : 0, 13, 0.36), h: { tight: on ? 1 : 0, pluck: 0, t: 0, heard: false }, was: on }), h = k.h;
    if (k.was !== on) { k.was = on; h.pluck = on ? 11 : 5; h.t = 0; play(on ? "twang" : "leaf", 0.6); } k.b.to = on ? 1 : 0; h.heard = heard && on && !calm;
    const put = () => {
      h.tight = k.b.x; const c = cupsAt(w, h.tight), d = stringPath(w, h); line.current?.setAttribute("d", d); under.current?.setAttribute("d", d);
      left.current?.setAttribute("transform", `translate(${c.from - 15} ${c.y}) rotate(${c.lean})`); right.current?.setAttribute("transform", `translate(${c.to + 15} ${c.y}) rotate(${-c.lean}) scale(-1 1)`);
      [...(ties.current?.children ?? [])].forEach((e, i) => { const q = knotAt(i); e.setAttribute("transform", `translate(${(c.from + (c.to - c.from) * q).toFixed(1)} ${(c.y + dip(q, h)).toFixed(1)}) rotate(${i % 2 ? 14 : -18})`); });
    };
    if (calm || !seen) { k.b.jump(); h.pluck = 0; put(); return; }
    const tick = (dt: number) => { h.t += dt; k.b.step(dt); h.pluck *= Math.exp(-dt * 5.2); if (h.pluck < 0.12) h.pluck = 0; put(); return h.heard || h.pluck > 0 || !k.b.still; };
    put(); move(tick); return () => rest(tick);
  }, [w, on, heard, calm, seen, knots]);
  return <span ref={box} className="ag-cups" aria-hidden="true"><svg width={w || undefined} height={HIGH} viewBox={`0 0 ${w || 346} ${HIGH}`} focusable="false">
    <path ref={under} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" /><path ref={line} fill="none" stroke={CREAM} strokeWidth={2.8} strokeLinecap="round" />
    <g ref={ties}>{Array.from({ length: KNOTS }, (_, i) => (i < knots ? <g key={i}><path d="M-5 -4C-1 -7 5 -5 5 -1C6 4 0 7 -4 4C-8 1 -6 -3 -2 -3" fill={CREAM} stroke={INK} strokeWidth={2.2} strokeLinejoin="round" /></g> : <circle key={i} r={2} fill="#8f7bb0" stroke={INK} strokeWidth={1.4} />))}</g>
    <g opacity={alone ? 0.62 : 1}><Cup r={left} /></g><Cup r={right} />
  </svg></span>;
}
