"use client";
/**
 * ALONG A RIDGE WITH A FINGER OR WITH THE ARROW KEYS: at which moment the flag stands. Once it is let go it stands there a
 * few seconds longer, to be read, and then goes back to the last one.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { clamp } from "../../kit/hand";
import { play } from "../../kit/sound";

const STAYS = 4200, STEP: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };
/** `count` moments; `near` says which one lies under a place, and is null while nothing is drawn; with another `of` it begins again. */
export function useWalk(count: number, near: ((x: number) => number) | null, of: unknown) {
  const [at, setAt] = useState<number | null>(null), i = at === null ? count - 1 : clamp(at, 0, count - 1), hold = useRef<{ x: number; on: boolean } | null>(null), t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => { setAt(null); }, [of]); useEffect(() => () => clearTimeout(t.current), []);
  const leave = () => { clearTimeout(t.current); t.current = setTimeout(() => setAt(null), STAYS); }, to = (n: number) => { clearTimeout(t.current); const k = clamp(n, 0, count - 1); if (k !== i) play("tick", 0.2); setAt(k); };
  const pull = (e: PointerEvent<HTMLElement>) => { if (near) to(near(e.clientX - e.currentTarget.getBoundingClientRect().left)); };
  return { i, hands: {
    onPointerDown: (e: PointerEvent<HTMLElement>) => { hold.current = { x: e.clientX, on: false }; pull(e); },
    onPointerMove: (e: PointerEvent<HTMLElement>) => { if (e.pointerType === "mouse" || hold.current) { if (hold.current && !hold.current.on && Math.abs(e.clientX - hold.current.x) > 5) { hold.current.on = true; e.currentTarget.setPointerCapture(e.pointerId); } pull(e); } },
    onPointerUp: () => { hold.current = null; leave(); }, onPointerCancel: () => { hold.current = null; leave(); }, onPointerLeave: () => { if (!hold.current) leave(); },
    onKeyDown: (e: KeyboardEvent) => { const by = STEP[e.key], end = e.key === "Home" ? 0 : e.key === "End" ? count - 1 : null; if (by === undefined && end === null) return; e.preventDefault(); to(end ?? i + by!); leave(); },
  } };
}
