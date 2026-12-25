"use client";
/**
 * WHAT STANDS IN THE GRASS before him: the die on the left, and on the right a signpost that comes out of the ground as
 * soon as he has something on that others do not see yet. Both hang on the hill's edge and go up and down with it.
 */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { Art, Plate } from "../../../kit";
import { INK } from "../../../kit/hand";
import { Touch } from "../../../kit/touch";
import { useFrame } from "../../../frame/frame";
import type { Speak } from "../figures";

const useIt = typeof window === "undefined" ? useEffect : useLayoutEffect;
export function Ledge({ children }: { children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null), { edge, wide, h, ground } = useFrame();
  useIt(() => { const put = (y: number) => { const e = el.current; if (!e) return; const at = wide ? h - ground : y || h; e.style.transform = `translateY(${at.toFixed(1)}px)`; e.toggleAttribute("inert", at < Math.min(250, h * 0.36)); }; put(edge.y); return edge.hear(put); }, [edge, wide, h, ground]);
  return <div className="s-ledge" ref={el}>{children}</div>;
}

/** The die. Thrown it flies up, tumbles and lands; when every part is held it only shakes its head. */
export function Die({ say, thrown, stuck, onThrow, onBack }: { say: Speak; thrown: number; stuck: boolean; onThrow(): void; onBack: (() => void) | null }) {
  const cube = useRef<HTMLSpanElement>(null), dust = useRef<HTMLSpanElement>(null), { calm, wide } = useFrame(), seen = useRef(thrown);
  useEffect(() => {
    if (thrown === seen.current) return; seen.current = thrown; if (calm) return; const e = cube.current; if (stuck) { e?.animate?.([0, -7, 7, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340 }); return; }
    const way = thrown % 2 ? 1 : -1; e?.animate?.([{ transform: "none" }, { transform: "scale(1.16,.74)", offset: 0.07 }, { transform: `translate(${8 * way}px,-84px) rotate(${200 * way}deg) scale(1.06)`, offset: 0.36, easing: "cubic-bezier(.5,0,.9,.6)" }, { transform: `translate(${14 * way}px,0) rotate(${352 * way}deg) scale(1.14,.8)`, offset: 0.62, easing: "cubic-bezier(.1,.6,.5,1)" }, { transform: `translate(${10 * way}px,-22px) rotate(${394 * way}deg)`, offset: 0.76, easing: "ease-in" }, { transform: `translate(${3 * way}px,0) rotate(${361 * way}deg) scale(1.06,.93)`, offset: 0.9 }, { transform: `rotate(${360 * way}deg)` }], { duration: 820, easing: "cubic-bezier(.1,.7,.4,1)" });
    dust.current?.animate?.([{ opacity: 0, transform: "scale(.3)" }, { opacity: 0, transform: "scale(.3)", offset: 0.6 }, { opacity: 0.8, transform: "scale(.8)", offset: 0.66 }, { opacity: 0, transform: "scale(1.5)" }], { duration: 1000, easing: "ease-out" });
  }, [thrown, stuck, calm]);
  return <div className="s-throw">
    {onBack ? <Touch className="s-back" sound="paper" onPress={onBack}><Art name="back" size={wide ? 30 : 26} /><span className="s-air-w">{say("mir_back")}</span></Touch> : null}
    <Touch className="s-die" sound="knock" onPress={onThrow}><span className="s-air-w s-die-n">{say("mir_die")}</span><span className="s-dust" ref={dust} aria-hidden="true" /><span className="s-die-a" ref={cube}><Art name="die" size={wide ? 78 : 62} /></span></Touch>
  </div>;
}

/** The signpost with its two boards. */
export function Signpost({ say, busy, onWear, onOld }: { say: Speak; busy: boolean; onWear(): void; onOld(): void }) {
  return <div className="s-post"><svg className="s-post-w" viewBox="0 0 20 150" width={20} height={150} aria-hidden="true" focusable="false"><path d="M5 6C8 2 12 2 15 6L16.5 150H3.5Z" fill="#a9713c" stroke={INK} strokeWidth={3.2} strokeLinejoin="round" /><path d="M8.4 20C8 50 8.6 90 8 140" fill="none" stroke="#8a5a2c" strokeWidth={2} strokeLinecap="round" /></svg>
    <div className="s-post-1"><Plate onPress={onWear} busy={busy} sound="cloth">{say("mir_wear")}</Plate></div><div className="s-post-2"><Plate small onPress={onOld} disabled={busy} sound="paper">{say("mir_old")}</Plate></div></div>;
}

/** The ring on the ground: he can be turned. It is the way for a keyboard, too, and it fades once somebody has done it. */
export function Ring({ say, x, seen, onTurn }: { say: Speak; /** Degrees, for the ear. */ x: number; seen: boolean; onTurn(by: number): void }) {
  return <div className="s-ring" data-seen={seen || undefined} role="slider" tabIndex={0} aria-label={say("mir_turn")} aria-valuemin={-180} aria-valuemax={180} aria-valuenow={x} onKeyDown={(e) => { const by = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0; if (!by) return; e.preventDefault(); e.stopPropagation(); onTurn(by); }}>
    <svg viewBox="0 0 220 64" aria-hidden="true" focusable="false"><path d="M34 20C6 32 18 52 70 57M186 20C214 32 202 52 150 57" className="s-ring-i" /><path d="M34 20C6 32 18 52 70 57M186 20C214 32 202 52 150 57" className="s-ring-g" /><path d="M58 47L72 57.4L56 62.6M162 47L148 57.4L164 62.6" className="s-ring-i" /><path d="M58 47L72 57.4L56 62.6M162 47L148 57.4L164 62.6" className="s-ring-g" /></svg></div>;
}
