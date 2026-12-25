"use client";
/** A QUESTION ON A SLIP OF PAPER. Pressed, it flies up to whoever is asked, and the next ones come out of the grass. */
import { useRef, type ReactNode } from "react";
import { useFrame } from "../../../frame/frame";
import { useCalm } from "../../../kit";
import { seedOf, useSize } from "../../../kit/hand";
import { Sheet } from "../../../kit/paper";
import { Touch } from "../../../kit/touch";

const FLIGHT_MS = 380;
/** What flies is a picture of the slip: the page goes on at once and nobody waits for paper. */
function send(el: HTMLElement, to: { x: number; y: number }): void {
  const home = el.closest(".f"); if (!home || !el.animate) return; const r = el.getBoundingClientRect(), ghost = el.cloneNode(true) as HTMLElement; ghost.setAttribute("aria-hidden", "true"); ghost.inert = true; ghost.className += " is-off"; Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` }); home.append(ghost);
  const x = to.x - (r.left + r.width / 2), y = to.y - (r.top + r.height / 2), end = () => ghost.remove();
  const go = ghost.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${x * 0.35}px,${y * 0.62}px) rotate(-9deg) scale(.72)`, opacity: 1, offset: 0.5 }, { transform: `translate(${x}px,${y}px) rotate(14deg) scale(.12)`, opacity: 0.2 }], { duration: FLIGHT_MS, easing: "cubic-bezier(.35,.1,.3,1)", fill: "forwards" }); go.onfinish = end; go.oncancel = end; setTimeout(end, FLIGHT_MS * 3);
}

export function Slip({ children, at = 0, onPress, href }: { children: string; /** Its place in the row: the first comes first. */ at?: number; onPress?: () => void; /** Asked from another page: the answer stands there. */ href?: string }): ReactNode {
  const [ref, { w, h }] = useSize<HTMLSpanElement>(), box = useRef<HTMLSpanElement>(null), calm = useCalm(), { world } = useFrame(), n = seedOf(children) % 40;
  const press = () => { const head = world.headAt("me"); if (!calm && head?.in && box.current) send(box.current, head); onPress?.(); };
  return <span ref={box} className="fi-slip-box" style={{ rotate: `${((n % 5) - 2) * 0.35}deg`, animationDelay: `${60 + at * 55}ms` }}>
    <Touch className="fi-slip" href={href} onPress={press} sound="paper"><span ref={ref} className="fi-slip-in"><Sheet w={w} h={h} seed={n} depth={3} tint="#fff6e6" /><span className="fi-slip-lab">{children}</span></span></Touch>
  </span>;
}
