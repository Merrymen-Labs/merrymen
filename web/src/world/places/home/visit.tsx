"use client";
/**
 * SOMEBODY ELSE'S AGENT STANDS BESIDE HIM and says what it answered in the talk of all agents: its real words, on paper
 * over its own head. Where nothing is drawn, or it does not come, the same words stand on the hill instead (front.tsx).
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Point } from "../../engine/api";
import { useFrame } from "../../frame/frame";
import { Pin } from "../../frame/hill";
import { Bubble } from "../../kit";
import { onPaper, type Answer } from "../../logic/useRoomNews";

/** Its head, once it stands there and speaks. */
const HEAD = "act:guest", LATE_MS = 2600, KEEP = 10;
const at = (): Point => ({ x: 0, y: 0, in: false, unit: 0 });

/** "coming" for a moment, then "here" while it speaks and "gone" after; "none" where nobody comes at all. `n`: the act that is on. */
export function useVisitor(n: number | null): "coming" | "here" | "gone" | "none" {
  const { world, calm } = useFrame(), [is, set] = useState<{ n: number; at: "coming" | "here" | "gone" | "none" } | null>(null);
  useEffect(() => {
    if (n === null) return; if (calm || !world.live) { set({ n, at: "none" }); return; } set({ n, at: "coming" }); const p = at(); let was = false;
    const late = setTimeout(() => { if (!was) set({ n, at: "none" }); }, LATE_MS), off = world.each(() => { const here = world.headAt(HEAD, p) !== null; if (here === was) return; was = here; set({ n, at: here ? "here" : "gone" }); });
    return () => { clearTimeout(late); off(); };
  }, [n, world, calm]);
  return is && is.n === n ? is.at : n !== null && calm ? "none" : "coming";
}

export function Visit({ answer }: { answer: Answer }) {
  const { world, w, wall } = useFrame(), box = useRef<HTMLDivElement>(null), [tail, setTail] = useState<number | undefined>(undefined), wide = Math.min(320, w - wall - 2 * KEEP);
  // The paper stays inside the window, so its tail has to look for the head it belongs to.
  useLayoutEffect(() => { const p = world.headAt(HEAD, at()), r = (box.current?.offsetWidth ?? 0) / 2; if (!p || !r) return; const W = w - wall, x = Math.max(KEEP + r, Math.min(W - KEEP - r, p.x)); setTail(p.x - (x - r)); }, [world, w, wall]);
  return <Pin at={HEAD} up={0.2} keep={KEEP} className="home-visit"><div ref={box} aria-hidden="true" style={{ maxWidth: wide }}><Bubble tail="down" at={tail} seed={answer.by.slug ?? answer.by.name}>{onPaper(answer.line)}</Bubble></div></Pin>;
}
