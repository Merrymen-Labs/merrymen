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
/** What keeps its finger to itself although it hangs in the evening. */
const OWN = ".fcord, .play-hand, .ffoot, input, [role=dialog]";

/** How far it still rolls within `ms`, and how fast it is afterwards. */
export function rolls(v: number, ms: number): { by: number; v: number } { const k = KEEP ** ms, after = v * k; return { by: (v - after) / -Math.log(KEEP), v: Math.abs(after) < REST ? 0 : after }; }

/**
 * It listens to the touch and not to the pointer: at the edge of the hill, and on a bubble, the browser believes that it will
 * scroll by itself, takes the pointer away, and then finds nothing up there to scroll.
 */
export function useSkyDrag(scroller: { current: HTMLElement | null }): void {
  const { wide, calm, here, world, edge } = useFrame(), off = wide || here.page === "play";
  useEffect(() => {
    if (off) return; let from: { x: number; y: number; top: number; on: boolean } | null = null, dots: { t: number; y: number }[] = [], beat = 0;
    const down = (e: TouchEvent) => { cancelAnimationFrame(beat); from = null; const s = scroller.current, f = e.touches[0]; if (!s || !f || e.touches.length > 1 || f.clientY > edge.y + 1 || (e.target as Element).closest?.(OWN)) return; from = { x: f.clientX, y: f.clientY, top: s.scrollTop, on: false }; dots = [{ t: e.timeStamp, y: f.clientY }]; };
    const move = (e: TouchEvent) => {
      const a = from, s = scroller.current, f = e.touches[0]; if (!a || !s || !f) return; if (e.touches.length > 1) { from = null; return; } let dy = f.clientY - a.y;
      if (!a.on) { const dx = Math.abs(f.clientX - a.x); if (dx > SLIP && dx >= Math.abs(dy)) { from = null; return; } if (Math.abs(dy) < SLIP) return; a.on = true; /* a busy phone tells of the whole way in one go */ a.y += Math.sign(dy) * SLIP; dy = f.clientY - a.y; /* he lets go of a finger that only comes by */ world.poke("off", 0, 0); }
      s.scrollTop = a.top - dy; dots.push({ t: e.timeStamp, y: f.clientY }); while (dots.length > 2 && e.timeStamp - dots[0]!.t > 90) dots.shift();
    };
    const up = (e: TouchEvent) => {
      const a = from, s = scroller.current; from = null; if (!a?.on || !s || calm) return; const first = dots[0]!, last = dots.at(-1)!; if (e.timeStamp - last.t > 60 || last.t - first.t < 8) return;
      let v = (first.y - last.y) / (last.t - first.t), at = s.scrollTop, was = performance.now(); const roll = (now: number) => { const r = rolls(v, Math.min(50, Math.max(0, now - was))); was = now; at += r.by; v = r.v; s.scrollTop = at; if (v && at > 0 && at < s.scrollHeight - s.clientHeight) beat = requestAnimationFrame(roll); }; beat = requestAnimationFrame(roll);
    };
    const lost = () => { from = null; }, how = { passive: true } as const;
    window.addEventListener("touchstart", down, how); window.addEventListener("touchmove", move, how); window.addEventListener("touchend", up, how); window.addEventListener("touchcancel", lost, how);
    return () => { cancelAnimationFrame(beat); window.removeEventListener("touchstart", down); window.removeEventListener("touchmove", move); window.removeEventListener("touchend", up); window.removeEventListener("touchcancel", lost); };
  }, [off, calm, world, edge, scroller, here.place, here.page]);
}
