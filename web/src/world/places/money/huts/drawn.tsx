"use client";
/** WHAT BOTH HUTS SHARE: the plank on the door that says whose money it is, and the row of gold words. */
import { useEffect, useRef, type ReactNode } from "react";
import { useFrame } from "../../../frame/frame";
import { Pin } from "../../../frame/hill";
import { INK, useSize } from "../../../kit/hand";
import { Board } from "../../../kit/plate";
import { cx } from "../../../kit/touch";

const STRING = (w: number) => `M16 24L${w / 2} 3L${w - 16} 24`;
/** How far it swings out of the way where little of the picture is left: beside the door then, so that it never hangs before a face. Where the hill has covered nearly all of the picture it goes with it. */
const ASIDE = [58, 7] as const;
/**
 * Practice, real, or not known. It hangs on the round door by two strings, and everything in the hut is what it says.
 * Where the sky is low the number needs that room: there the plank is one line, and hangs at the foot of the sky.
 */
export function OnDoor({ children, quiet, real }: { children: string; /** Not known yet: bare wood, no paint. */ quiet?: boolean; real?: boolean }) {
  const [ref, { w, h }] = useSize<HTMLSpanElement>(), f = useFrame(), box = useRef<HTMLDivElement>(null), low = !f.wide && f.h < 720, { edge, wide } = f;
  useEffect(() => {
    const e = box.current; if (!e) return; if (wide) { e.style.translate = e.style.opacity = ""; return; } const part = (n: number) => Math.max(0, Math.min(1, n));
    const see = (y: number) => {
      const k = low ? 0 : part((286 - y) / 60), there = part(low ? (y - 116) / 34 : (y - 150) / 60);
      e.style.translate = k ? ASIDE.map((d) => `${(d * k).toFixed(1)}px`).join(" ") : ""; e.style.opacity = there < 1 ? there.toFixed(2) : "";
    };
    see(edge.y || f.h); return edge.hear(see);
  }, [edge, wide, low, f.h]);
  return <Pin at={low ? "" : "hut"} up={-0.2} keep={low ? 26 : 4} else={low ? { x: 0.5, y: 1 } : { x: 0.62, y: 0.86 }}><div ref={box} className="hut-plank-box" data-low={low || undefined}><span ref={ref} className="hut-plank" data-quiet={quiet || undefined}>
    {w > 0 && <svg className="hut-plank-strings" viewBox={`0 0 ${w} 24`} width={w} height={24} aria-hidden="true" focusable="false"><path d={STRING(w)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" /><path d={STRING(w)} fill="none" stroke="#e6c48f" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /><circle cx={w / 2} cy={4} r={3.4} fill="#565a61" stroke={INK} strokeWidth={2} /></svg>}
    <Board w={w} h={h} seed={6} nails={false} {...(quiet ? { face: "#b99a78", side: "#80623f", grain: "#a2835f" } : real ? { face: "#ffc93c", side: "#b9801c", grain: "#e5a925" } : {})} /><b>{children}</b>
  </span></div></Pin>;
}

export const Golds = ({ children, small, quiet }: { children: ReactNode; small?: boolean; quiet?: boolean }) => <p className={cx("hut-golds", small && "hut-golds-s", quiet && "hut-golds-q")}>{children}</p>;
