"use client";
/** WHAT JUST OPENED COMES INTO SIGHT, as far as the hill lets it: its foot stands over the row, and if it is taller than the room, its head stands at the top. Only the hill moves, never the page behind it, and nothing waits for it. */
import { useEffect, type RefObject } from "react";
import { isCalm } from "../../../kit/calm";

const HEAD = 112, AIR = 14;
export function bring(el: HTMLElement | null): void {
  const hill = el?.closest<HTMLElement>(".fhill"); if (!el || !hill || typeof hill.scrollBy !== "function") return;
  const r = el.getBoundingClientRect(), row = document.querySelector(".ffoot"), wall = hill.dataset.lay === "wall", floor = (wall || !row ? window.innerHeight : row.getBoundingClientRect().top) - AIR, head = wall ? 24 : HEAD;
  const by = r.top < head ? r.top - head : r.bottom > floor ? Math.min(r.bottom - floor, r.top - head) : 0;
  if (Math.abs(by) > 2) hill.scrollBy({ top: by, behavior: isCalm() ? "auto" : "smooth" });
}
/** Each time `on` becomes something else that is there. */
export function useBring(ref: RefObject<HTMLElement | null>, on: unknown): void {
  useEffect(() => { if (!on) return; const t = setTimeout(() => bring(ref.current), 30); return () => clearTimeout(t); }, [on, ref]);
}
