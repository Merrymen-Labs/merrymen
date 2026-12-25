"use client";
/** WHAT JUST OPENED COMES INTO SIGHT, as far as the hill lets it: its foot stands over the row, and if it is taller than the room, its head stands at the top. Only the hill moves, never the page behind it, and nothing waits for it. */
import { useEffect, useRef, type RefObject } from "react";
import { isCalm } from "../../../kit/calm";

const HEAD = 112, AIR = 14;
export function bring(el: HTMLElement | null): void {
  const hill = el?.closest<HTMLElement>(".fhill"); if (!el || !hill || typeof hill.scrollBy !== "function") return;
  const r = el.getBoundingClientRect(), row = document.querySelector(".ffoot"), wall = hill.dataset.lay === "wall", floor = (wall || !row ? window.innerHeight : row.getBoundingClientRect().top) - AIR, head = wall ? 24 : HEAD;
  const by = r.top < head ? r.top - head : r.bottom > floor ? Math.min(r.bottom - floor, r.top - head) : 0;
  if (Math.abs(by) > 2) hill.scrollBy({ top: by, behavior: isCalm() ? "auto" : "smooth" });
}
const lost = () => { const a = document.activeElement; return !a || a === document.body; };
/**
 * Each time `on` becomes something else that is there. Who goes by keyboard or by ear comes along: where the plate they
 * pressed is gone, the new part has the focus, and when that is gone too, the `place` it stood in.
 */
export function useBring(ref: RefObject<HTMLElement | null>, on: unknown, place?: RefObject<HTMLElement | null>): void {
  const was = useRef(false);
  useEffect(() => {
    if (!on) { if (was.current && lost()) place?.current?.focus({ preventScroll: true }); was.current = false; return; }
    was.current = true; const t = setTimeout(() => { bring(ref.current); if (lost()) ref.current?.focus({ preventScroll: true }); }, 30); return () => clearTimeout(t);
  }, [on, ref, place]);
}
