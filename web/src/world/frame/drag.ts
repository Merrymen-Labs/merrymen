/**
 * A FINGER THAT SETS OFF IN THE EVENING MOVES THE HILL TOO. The page scrolls in the hill, and the picture above it is no
 * part of that, so a thumb that began up there moved nothing at all. Up and down belongs to the hill from everywhere; to
 * the side is whatever the place makes of it, and a touch that stays where it is remains a touch. On the page with the toys
 * the whole finger is his.
 */
import { useEffect } from "react";
import { useFrame } from "./frame";

/** From here on it is a drag and no touch. */
const SLIP = 9;
/** What is left of the speed after a millisecond, as a phone does it by itself; and below which speed it has stopped. */
const KEEP = 0.9978, REST = 0.03;
/** Where a finger may set off: the glass over the picture, and what lies over that glass in the tent. */
const FROM = ".fglass, .s-pull";

/** How far it still rolls within `ms`, and how fast it is afterwards. */
export function rolls(v: number, ms: number): { by: number; v: number } { const k = KEEP ** ms, after = v * k; return { by: (v - after) / -Math.log(KEEP), v: Math.abs(after) < REST ? 0 : after }; }

export function useSkyDrag(scroller: { current: HTMLElement | null }): void {
  const { wide, calm, here, world } = useFrame(), off = wide || here.page === "play";
  useEffect(() => {
    if (off) return; let from: { id: number; x: number; y: number; top: number; on: boolean } | null = null, dots: { t: number; y: number }[] = [], beat = 0;
    const still = () => { cancelAnimationFrame(beat); beat = 0; };
    const down = (e: PointerEvent) => { still(); from = null; const s = scroller.current; if (e.pointerType === "mouse" || !e.isPrimary || !s || !(e.target instanceof Element) || !e.target.closest(FROM)) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY, top: s.scrollTop, on: false }; dots = [{ t: e.timeStamp, y: e.clientY }]; };
    const move = (e: PointerEvent) => {
      const a = from, s = scroller.current; if (!a || !s || e.pointerId !== a.id) return; const dy = e.clientY - a.y;
      if (!a.on) { const dx = Math.abs(e.clientX - a.x); if (dx > SLIP && dx >= Math.abs(dy)) { from = null; return; } if (Math.abs(dy) < SLIP) return; a.on = true; a.y = e.clientY; /* he lets go of a finger that only comes by */ world.poke("off", 0, 0); return; }
      s.scrollTop = a.top - dy; dots.push({ t: e.timeStamp, y: e.clientY }); while (dots.length > 2 && e.timeStamp - dots[0]!.t > 90) dots.shift();
    };
    const up = (e: PointerEvent) => {
      const a = from, s = scroller.current; if (!a || e.pointerId !== a.id) return; from = null; if (!a.on || !s || calm) return; const first = dots[0]!, last = dots.at(-1)!; if (e.timeStamp - last.t > 60 || last.t - first.t < 8) return;
      let v = (first.y - last.y) / (last.t - first.t), at = s.scrollTop, was = performance.now(); const roll = (now: number) => { const r = rolls(v, Math.min(50, Math.max(0, now - was))); was = now; at += r.by; v = r.v; s.scrollTop = at; if (v && at > 0 && at < s.scrollHeight - s.clientHeight) beat = requestAnimationFrame(roll); else beat = 0; }; beat = requestAnimationFrame(roll);
    };
    const lost = () => { from = null; };
    window.addEventListener("pointerdown", down, { passive: true }); window.addEventListener("pointermove", move, { passive: true }); window.addEventListener("pointerup", up, { passive: true }); window.addEventListener("pointercancel", lost, { passive: true });
    return () => { still(); window.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", lost); };
  }, [off, calm, world, scroller, here.place, here.page]);
}
