/**
 * HOW THE HILL MOVES BY ITSELF. Always in one movement: what unfolds is brought into sight while it unfolds, what closes
 * lets the hill sink back instead of jump, and after a bow the picture comes back. A finger, a wheel or a key takes it over at once.
 */
import { move, rest } from "../../kit/hand";

const hill = (): HTMLElement | null => document.querySelector<HTMLElement>(".fhill"), HOLDS = ["pointerdown", "touchstart", "wheel", "keydown"] as const, LONG = 0.46;
let stop: (() => void) | null = null;
export function glide(by: number, calm: boolean, s: Pick<HTMLElement, "scrollTop"> | null = hill()): void {
  stop?.(); if (!s || Math.abs(by) < 2) return; const from = s.scrollTop; if (calm) { s.scrollTop = from + by; return; } let k = 0;
  const step = (dt: number): boolean => { k = Math.min(1, k + dt / LONG); s.scrollTop = from + by * (1 - (1 - k) ** 3); if (k < 1) return true; end(); return false; };
  const end = () => { rest(step); stop = null; for (const n of HOLDS) window.removeEventListener(n, end, true); };
  stop = end; for (const n of HOLDS) window.addEventListener(n, end, { capture: true, passive: true }); move(step);
}
/** Some things are read from the server only after the page stands, and push the rest down then. What lies open is brought into sight again, until somebody moves the page. */
export function whileItGrows(e: HTMLElement | null, again: () => void): () => void {
  if (!e || typeof ResizeObserver === "undefined") return () => {}; let tall = e.offsetHeight, soon: ReturnType<typeof setTimeout> | undefined;
  const o = new ResizeObserver(() => { const now = e.offsetHeight; if (now === tall) return; tall = now; clearTimeout(soon); soon = setTimeout(again, 60); });
  const end = () => { o.disconnect(); clearTimeout(soon); clearTimeout(late); for (const n of HOLDS) window.removeEventListener(n, end, true); }, late = setTimeout(end, 6000);
  for (const n of HOLDS) window.addEventListener(n, end, { capture: true, passive: true }); o.observe(e); return end;
}
/** After a bow the picture is what counts: a page that was read down goes back up, so that the gate is seen opening. */
export const lookUp = (calm: boolean): void => glide(-(hill()?.scrollTop ?? 0), calm);
/** So much of the picture is out of sight that it has to come back first. It takes this many milliseconds. */
export const lookedAway = (): number => ((hill()?.scrollTop ?? 0) > 60 ? LONG * 900 : 0);

/** Where the page gets shorter than it was read down, a browser jumps. Here the hill sinks. */
export function sinks(calm: () => boolean, wall: boolean): () => void {
  const s = hill(), b = s?.querySelector<HTMLElement>(".fhill-in"); if (!s || !b || typeof ResizeObserver === "undefined") return () => {};
  // The wall of a wide window stays where it is; there only what is written on it moves.
  const moved = wall ? b : s.querySelector<HTMLElement>(".fhill-land") ?? b; let was = s.scrollTop, tall = b.offsetHeight; const read = () => { was = s.scrollTop; };
  const o = new ResizeObserver(() => { const t = b.offsetHeight, by = was - s.scrollTop; if (t < tall && by > 2 && !calm()) moved.animate([{ transform: `translateY(${-by}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.25,1)" }); tall = t; read(); });
  s.addEventListener("scroll", read, { passive: true }); o.observe(b); return () => { s.removeEventListener("scroll", read); o.disconnect(); };
}

/** How high the hill stands on a phone that lies on its side: this much of the evening is left however low the window is, because with any less the picture stands still. */
export const LYING = (h: number): number => (158 * 844) / h;
