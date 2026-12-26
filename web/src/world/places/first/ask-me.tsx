"use client";
/** A SIGN IN THE GRASS, IN FRONT OF THE CHEST: whatever somebody wants to know, on whichever page of the first visit they are. It belongs to the ground: it stands still while they move, and it is as large as the picture makes it. */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useFrame } from "../../frame/frame";
import { Touch } from "../../kit/touch";
import { useWords } from "../../words";
import { FIRST } from "./words";

const useIt = typeof window === "undefined" ? useEffect : useLayoutEffect, WIDE = 92, TALL = 96;
/** How large it is where a body is `unit` pixels high: never so small that it can't be read or touched. */
const grown = (unit: number) => Math.min(1.06, Math.max(0.74, unit / 330));

export function AskMe({ onPress }: { onPress: () => void }): ReactNode {
  const say = useWords("first", FIRST), { world, w, h, wide, wall, ground, edge } = useFrame(), el = useRef<HTMLDivElement>(null);
  useIt(() => {
    const e = el.current; if (!e) return; const p = { x: 0, y: 0, in: false, unit: 0 }, W = w - wall; let last = "";
    const put = () => {
      const a = world.headAt("money", p), H = wide ? h - ground : edge.y || h; if (!a) { e.style.visibility = "hidden"; last = ""; return; }
      const k = grown(a.unit), x = Math.min(W - 6 - (WIDE * k) / 2, a.x - a.unit * 0.17), foot = Math.min(H - 4, a.y + a.unit * 0.17), s = `translate(${(x - WIDE / 2).toFixed(1)}px,${(foot - TALL).toFixed(1)}px) scale(${k.toFixed(3)})`;
      if (s === last) return; last = s; e.style.transform = s; e.style.visibility = "visible";
    };
    put(); return world.each(put);
  }, [world, w, h, wide, wall, ground, edge]);
  return <div ref={el} className="fi-sign-at" style={{ visibility: "hidden" }}>
    <Touch className="fi-sign" onPress={onPress} sound="wood"><svg viewBox="0 0 92 96" aria-hidden="true" focusable="false">
      <path d="M43 44L46 94" stroke="#120f12" strokeWidth="11" strokeLinecap="round" /><path d="M43 44L46 93" stroke="#a8703c" strokeWidth="5.4" strokeLinecap="round" />
      <path d="M5 11L79 5L89 25L80 45L8 47L3 30Z" fill="#c98f55" stroke="#120f12" strokeWidth="3.4" strokeLinejoin="round" /><path d="M12 19C30 16 52 17 74 13M11 39C32 37 56 39 77 37" fill="none" stroke="#a8703c" strokeWidth="2.2" strokeLinecap="round" /><circle cx="12" cy="28" r="2.2" fill="#120f12" /><circle cx="80" cy="25" r="2.2" fill="#120f12" />
    </svg><span>{say("askMe")}</span></Touch>
  </div>;
}
