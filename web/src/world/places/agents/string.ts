/** THE STRING BETWEEN TWO CUPS: how it hangs, how it sounds when it is plucked, and the words that run along it. Pure. */
export interface Hung { /** 0: hangs down, 1: pulled tight. More than 1 while it still swings. */ tight: number; /** How hard it still trembles, in pixels. */ pluck: number; /** Seconds since it began. */ t: number; /** Words run along it. */ heard: boolean }
export const KNOTS = 8, SAG = 34;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Where the string leaves each cup. Slack, the cups hang low and lean; tight, they are up at the ear and at the mouth. */
export function cupsAt(w: number, tight: number): { y: number; lean: number; from: number; to: number } { return { y: lerp(66, 46, tight), lean: lerp(24, 0, tight), from: 100, to: w - 100 }; }
/** How far under a straight line the string is at `s` (0 at the left cup, 1 at the right one). */
export function dip(s: number, h: Hung): number {
  const sag = SAG * Math.max(0, 1 - h.tight) * 4 * s * (1 - s), swing = h.pluck * Math.sin(Math.PI * 3 * s) * Math.cos(h.t * 34);
  // Words run from right to left, from the one who speaks to the one who listens, and never the other way.
  let said = 0; if (h.heard) for (let i = 0; i < 3; i++) { const at = 1.12 - ((h.t * 0.62 + i * 0.13) % 1.7), d = (s - at) / 0.028; said -= 6.5 * Math.exp(-d * d) * (1 - i * 0.22); }
  return sag + swing + said * Math.min(1, s * 14, (1 - s) * 14);
}
export function stringPath(w: number, h: Hung): string {
  const c = cupsAt(w, h.tight), n = Math.max(12, Math.round((c.to - c.from) / 4)), out: string[] = [];
  for (let i = 0; i <= n; i++) { const s = i / n; out.push(`${(lerp(c.from, c.to, s)).toFixed(1)} ${(c.y + dip(s, h)).toFixed(1)}`); } return "M" + out.join("L");
}
/** The knots stand evenly on it, one for each that can be listened to. */
export const knotAt = (i: number) => (i + 1) / (KNOTS + 1);
