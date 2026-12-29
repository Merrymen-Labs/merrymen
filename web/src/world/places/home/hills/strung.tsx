"use client";
/**
 * WHAT WAITS FOR ONE SIGNATURE, hung on a string between two sticks. A coin that was just said yes to hops there from its
 * own line, turning over once in the air, and the string gives under it. One string, one signature for everything on it.
 */
import { useLayoutEffect, useRef, type PointerEvent, type RefObject } from "react";
import { play, useCalm } from "../../../kit";
import { f1, ruled, useSize } from "../../../kit/hand";
import { short } from "../lines";
import { Token } from "./token";

export interface Hung { id: string; text: string; picture: string | null }
/** Where a coin lay when its yes was given, measured from the head of the page, which scrolls along with it. */
export type Spots = Map<string, { x: number; y: number; w: number }>;
export function spotOf(el: Element) { const page = (el.closest(".hl") ?? document.body).getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left + r.width / 2 - page.left, y: r.top + r.height / 2 - page.top, w: r.width }; }

const SIZE = 48, HIGH = 16, FLIES_MS = 680;
/** Pushed once, it swings out: `by` degrees first, `drop` how far the string gives. */
const swing = (by: number, drop: number): Keyframe[] => [[0, 0, 0], [0.16, drop, by], [0.4, -drop * 0.4, -by * 0.7], [0.64, drop * 0.15, by * 0.4], [0.84, 0, -by * 0.16], [1, 0, 0]].map(([offset, y, a]) => ({ offset, transform: `translateY(${f1(y!)}px) rotate(${f1(a!)}deg)` }));
/** A finger or a mouse that comes along pushes the coin the way it was going. */
const push = (e: PointerEvent<HTMLElement>) => { const c = e.currentTarget; if (c.getAnimations().length) return; c.animate(swing(e.movementX < 0 ? 16 : -16, 3), { duration: 1300, easing: "ease-in-out" }); play("tick", 0.4); };
export function Strung({ coins, from, named }: { coins: readonly Hung[]; from: RefObject<Spots>; /** Their names under them, when the sentence over them does not say them. */ named: boolean }) {
  const [box, { w }] = useSize<HTMLDivElement>(), rope = useRef<SVGGElement>(null), calm = useCalm(), n = coins.length, apart = Math.min(78, (w - 60) / Math.max(1, n)), sag = 9 + n * 3, H = HIGH + sag + SIZE + (named ? 32 : 16);
  const at = (i: number) => w / 2 + (i - (n - 1) / 2) * apart, hangs = (x: number) => HIGH + sag * (1 - ((2 * x - w) / Math.max(1, w - 22)) ** 2), ids = coins.map((c) => c.id).join(" ");
  useLayoutEffect(() => {
    const el = box.current; if (!el || !w) return; const all = [...el.querySelectorAll<HTMLElement>("[data-hung]")]; let late = 0;
    for (const c of all) {
      const a = from.current.get(c.dataset.hung!); if (!a) continue; from.current.delete(c.dataset.hung!); if (calm) continue;
      const b = spotOf(c), dx = a.x - b.x, dy = a.y - b.y, k = a.w / Math.max(1, b.w), high = 74 + Math.abs(dy) * 0.12, steps = 16;
      c.animate(Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps, left = 1 - t; return { transform: `translate(${f1(dx * left)}px, ${f1(dy * left - high * 4 * t * left)}px) scale(${(1 + (k - 1) * left).toFixed(3)}) scaleX(${Math.max(0.06, Math.abs(Math.cos(t * 2 * Math.PI))).toFixed(3)})` }; }), { duration: FLIES_MS, delay: late, fill: "backwards" });
      c.animate(swing(13, 7), { duration: 1500, delay: late + FLIES_MS, easing: "ease-in-out" });
      c.querySelector("i")?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: late + FLIES_MS, fill: "backwards" }); // nothing holds it before it hangs
      late += 110;
    }
    if (!late) return; const lands = FLIES_MS + late - 110; // the string and whoever hung there before feel it
    rope.current?.animate([1, 1.5, 0.82, 1.12, 1].map((y) => ({ transform: `scaleY(${y})` })), { duration: 900, delay: FLIES_MS, easing: "ease-out" });
    const t = setTimeout(() => play("creak", 0.5), lands); return () => clearTimeout(t);
  }, [ids, w, calm, from, box]);
  return <div className="hl-strung" ref={box as RefObject<HTMLDivElement>} style={{ height: H }} role="img" aria-label={coins.map((c) => short(c.text)).join(", ")}>
    {w > 0 && <>
      <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} focusable="false">
        <path d={ruled(w, 31)} transform={`translate(0 ${H - 9})`} fill="#120f12" />
        {[0, 1].map((k) => <path key={k} transform={k ? `translate(${w} 0) scale(-1 1)` : undefined} d={`M7 ${H - 4}L4 12C3 7 5 4 8 4C11 4 13 7 12.500 12L15 ${H - 4}Z`} fill="#8c5a3c" stroke="#120f12" strokeWidth={2.6} strokeLinejoin="round" />)}
        <g ref={rope} style={{ transformOrigin: `0 ${HIGH}px` }}><path d={`M9 ${HIGH}Q${w / 2} ${HIGH + sag * 2} ${w - 9} ${HIGH}`} fill="none" stroke="#120f12" strokeWidth={6} strokeLinecap="round" /><path d={`M9 ${HIGH}Q${w / 2} ${HIGH + sag * 2} ${w - 9} ${HIGH}`} fill="none" stroke="#e0b070" strokeWidth={2.8} strokeLinecap="round" /></g>
      </svg>
      {coins.map((c, i) => { const x = at(i); return <span key={c.id} className="hl-hung" data-hung={c.id} onPointerEnter={calm ? undefined : push} style={{ left: x - SIZE / 2, top: hangs(x) + 6, width: SIZE }}><i /><Token text={c.text} picture={c.picture} size={SIZE} />{named && <b>{short(c.text)}</b>}</span>; })}
    </>}
  </div>;
}
