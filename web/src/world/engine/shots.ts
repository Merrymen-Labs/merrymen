/**
 * FROM WHERE EVERY CORNER IS LOOKED AT: the sums of all cameras in one place, and nothing of three among them. The drawn
 * world moves its camera by them, the painted one lays its picture by them, so nobody changes in size when one takes over
 * from the other. `still-view.test.ts` holds both against each other in many windows.
 */
import type { Low } from "./api";
import type { Shot } from "./stage";

/** The piece of the window that is free for the picture. */
export type Pane = { w: number; h: number; wide: boolean; low: Low; /** How far down the words in the sky reach. */ words: number };
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), MID = (): [number, number, number] => [0, 0.5, 0];

// ── Home ────────────────────────────────────────────────────────────────────
export function homeShot(spot: string, { w, h, wide, low, words }: Pane): Shot {
  const feet = h - 15;
  if (spot === "glass") return wide ? { at: MID(), tall: h / 372, pitch: 0.09, low: 0.8, eager: 6 } : { at: MID(), tall: h / 276, pitch: 0.085, low: Math.min(0.94, 1 - 154 / h + 0.17), eager: 6 };
  if (spot === "talk") return wide ? { at: [0, 0.62, 0], tall: h / 560, pitch: 0.06, low: 0.6 } : bust(h);
  // Where he is played with he stands large and near, with room over his head to be lifted into.
  if (spot === "play") { if (wide) return whole(h, 420, 52, 0.075); const u = Math.min(330, h * 0.6); return { at: MID(), tall: h / u, pitch: 0.075, low: 1 - (22 + u / 2) / h }; }
  if (wide) return whole(h, Math.max(372, w / 5.16), Math.min(64, h * 0.13), 0.09);
  // In a low window the number has no room over him: he stands beside it, under the rope; in a very low one between the lantern and the rope. (frame.css has the same sums for the first picture.)
  if (low) { const by = Math.min(312, Math.max(low === 2 ? 120 : 150, (feet - (low === 2 ? 14 : 82)) / 1.09)); return { at: MID(), tall: h / by, pitch: 0.085, low: (feet - by / 2) / h, side: low === 2 ? 0.59 : 0.7 }; }
  const u = Math.min(312, Math.max(148, (feet - Math.max(words, h * 0.36) - 5) / 1.09)); return { at: MID(), tall: h / u, pitch: 0.085, low: (feet - u / 2) / h };
}
/** On a wide window: this large (and larger where the window is wider than the painted picture that stood there first), or as large as leaves his hood inside a picture that is not high. */
function whole(h: number, most: number, foot: number, pitch: number): Shot { const u = Math.min(most, (h - foot - 14) / 1.09); return { at: MID(), tall: h / u, pitch, low: 1 - (foot + u / 2) / h }; }
/** He listens: from his chest to the tip of his hood, never cut off at the top, however little room there is. */
function bust(h: number): Shot { const u = Math.min(400, (h - 14) / 0.54), y = Math.max(h - 118, 0) - 0.41 * u < 14 ? 14 + 0.41 * u : h - 118; return { at: [0, 0.68, 0], tall: h / u, pitch: 0.05, low: y / h }; }

// ── The market ──────────────────────────────────────────────────────────────
export const MARKET = { floor: 8, coin: 10.5 } as const;
export function marketShot(spot: string, { w, h, wide }: Pane): Shot {
  const { floor, coin } = MARKET; if (spot === "coin") { const px = wide ? clamp(h * 0.17, 100, 150) : clamp(h * 0.245, 62, 96); return { at: [coin, floor + (0.6 * h) / px, 0], tall: h / px, pitch: 0, low: 0.4 }; }
  // Over a list on a phone: a low strip. They lean on the rail between the frame's lantern and Stop.
  if (spot === "list" && !wide) { const q = clamp(h / 0.8, 84, 260); return { at: [((0.5 - 0.55) * w) / q, floor + 0.5, 0], tall: h / q, pitch: 0.02, low: 1 - (0.06 * q) / h }; }
  const px = wide ? clamp(h * 0.275, 120, 225) : clamp(h * 0.46, 86, 150), foot = Math.min(wide ? h * 0.265 : 26 + Math.max(0, h - 300) * 0.36, wide ? 230 : 104), him = wide ? Math.max(150, w * 0.235) : clamp(w * 0.2, 56, 80); return { at: [(w / 2 - him) / px, floor + 0.5, 0], tall: h / px, pitch: 0.04, low: 1 - foot / h };
}

// ── The fire, the path to it, somebody's page and the field ─────────────────
export const FIRE = { x: -9, z: -0.55, ground: 0.3 } as const, PATH_X = -14.6, PAGE_X = -20.4, FIELD_X = -27.4;
/** How far the ring reaches to both sides of the fire until somebody says who sits there. */
export const RING = { wide: [-1.546, 1.334], slim: [-1.05, 1.05] } as const;
export function fireShot(spot: string, { w, h, wide }: Pane, ring?: readonly [number, number], /** How high the ground is where somebody's page is. */ hill = 0.646): Shot {
  const G = FIRE.ground;
  if (spot === "path") { const px = Math.min(w / (wide ? 3.05 : 2.0), h / 1.62), foot = Math.min(wide ? 96 : 34, h * 0.12); return { at: [PATH_X - (wide ? 0.05 : 0.08), G + 0.5, 0.1], tall: h / px, pitch: 0.19, low: 1 - (foot + px * 0.5) / h }; }
  if (spot === "page") { const px = Math.min(w / (wide ? 3.2 : 2.1), h / 1.7), foot = Math.min(wide ? 120 : 44, h * 0.14); return { at: [PAGE_X, hill + 0.5, -0.1], tall: h / px, pitch: 0.1, low: 1 - (foot + px * 0.5) / h }; }
  if (spot === "field") { const px = Math.min(w / 4.55, h / 1.62), foot = Math.min(46, h * 0.09); return { at: [FIELD_X, G + 0.2, -0.4], tall: h / px, pitch: 0.3, low: 1 - (foot + px * 0.42) / h }; }
  // Never smaller than the painted picture that stood there first is wide.
  const [l, r] = ring ?? (wide ? RING.wide : RING.slim), room = r - l + (wide ? 1.05 : 0.68), px = Math.min(w / room, wide ? Math.max(300, w / 4.66) : Math.max(205, w / 3.39), (h - 16) / 1.2), foot = wide ? 84 : 20;
  return { at: [FIRE.x + (l + r) / 2, G + 0.42, FIRE.z], tall: h / px, pitch: 0.27, low: 1 - (foot + px * (wide ? 0.55 : 0.5)) / h };
}

// ── The money ───────────────────────────────────────────────────────────────
/** Him there: the middle of his body over the floor of the burrow. */
export const SOIL = -6.35;
/** Where each stop is looked at, how many bodies wide the room has to be and what part of the height one body takes: on a phone, and where there is room. */
export const DEEP: Record<string, { c: number; need: readonly [number, number]; tall: readonly [number, number] }> = {
  "": { c: 0.04, need: [2.26, 3.1], tall: [0.42, 0.38] }, in: { c: 0.22, need: [1.9, 2.6], tall: [0.5, 0.46] }, out: { c: 0.74, need: [2, 2.6], tall: [0.5, 0.46] }, sign: { c: 0.12, need: [1.8, 2.6], tall: [0.54, 0.48] },
  wall: { c: -1.72, need: [1.85, 2.5], tall: [0.53, 0.48] }, belt: { c: -1.42, need: [1.6, 2.2], tall: [0.6, 0.54] }, keys: { c: 1.24, need: [1.7, 2.4], tall: [0.56, 0.5] }, hut: { c: 1.92, need: [1.8, 2.5], tall: [0.53, 0.48] },
};
export function moneyShot(spot: string, { w, h, wide }: Pane): Shot {
  // A phone on its side is as wide as a wall and lower than any window: the floor lies at the foot of the picture there, or one looks under it.
  // The first still picture of the front is this many of him wide and always covers the window. With him any smaller here, the page would zoom out when the living one takes its place; but never so large that he or the lid reaches up to the lantern.
  const front = !DEEP[spot], p = DEEP[front ? "" : spot]!, room = wide && h > 420, i = room ? 1 : 0, least = (front || !spot) && wide === room ? Math.min(w / (room ? 3.38 : 3.24), h * (room ? 0.5 : 0.56)) : 0, unit = Math.max(Math.min(h * p.tall[i]!, w / p.need[i]!), least), foot = room ? 74 : 18;
  return { at: [p.c, SOIL, 0], tall: h / unit, yaw: 0, pitch: wide ? 0.09 : 0.085, low: (h - foot - unit * 0.5) / h, eager: 4.6 };
}

// ── The tent and the row of things before it ────────────────────────────────
export const TENT_X = 8.2, USWARD = 0.52;
/** Where he stands before the glass, seen from it: the whole of him, dressed by hand, and his face alone. */
export const BEFORE: Record<string, readonly [number, number]> = { mirror: [-0.2, 0.06], dress: [-0.24, 0.115], face: [-0.165, 0.125] };
/** One thing of the row: where it stands, where it is looked at, where he is, and from which side. */
export type Stop = { id: string; x: number; mid: number; him: number; yaw: number; need?: number | undefined; up?: number | undefined };
/** So many body lengths wide is the picture that stands before the mirror until the living one comes. He is never smaller than it needs to fill the piece, so nothing jumps. */
const STILL = 2.79;
export function tentShot(spot: string, { w, h, wide, low }: Pane, s: Stop | null): Shot {
  if (!spot || !s) return wide ? { at: [TENT_X + 0.42, 0.62, -0.42], tall: 3.05, yaw: -1.14, pitch: 0.13, low: 0.61, eager: 4 } : { at: [TENT_X + 0.2, 0.6, -0.4], tall: 2.5, yaw: -1.12, pitch: 0.12, low: 0.62, eager: 4 };
  if (spot === "face") return { at: [s.him + 0.012, 0.855, 0.08], tall: Math.max(wide ? 0.58 : 0.5, (0.44 * h) / w), yaw: USWARD - 0.02, pitch: 0.02, low: wide ? 0.55 : 0.52, eager: 4.6 };
  if (spot === "dress") { const big = h * (wide ? 0.7 : 0.75), half = w / big / 2, under = wide ? 60 : 15; return { at: [clamp(s.x + (wide ? 0.95 : 0.56) - half, s.him, s.him + half - 0.34), 0.5, 0], tall: h / big, yaw: s.yaw, pitch: wide ? 0.08 : 0.07, low: (h - under - big * 0.5) / h, eager: 4.6 }; }
  // A phone that lies on its side has no height for the whole of him: he comes close, at the right, and his word has the left.
  if (w > h * 2.4) { const unit = Math.min(h * 0.9, w / 3.2); return { at: [s.mid, 0.5, 0], tall: h / unit, yaw: s.yaw, pitch: 0.085, low: (12 + unit * 0.6) / h, side: 0.66, eager: 4.4 }; }
  const up = 0.5 + (s.up ?? 0);
  // Beside a wall he and his things are as large as the word in the sky over them allows; only the bell and the tree over the letter reach higher.
  if (wide) { const foot = Math.min(84, h * 0.16), word = h < 449 ? 62 : clamp(h * 0.2 - 8, 98, 154), fits = Math.min(Math.max(w / 2.5, Math.min(w / 2.08, 290)), (h - foot - word) / (s.id === "bell" ? 1.52 : s.id === "letter" ? 1.46 : 1.3)), unit = s.id === "mirror" ? Math.max(fits, w / STILL) : fits; return { at: [s.mid, 0.5, 0], tall: h / unit, yaw: s.yaw, pitch: 0.09, low: (h - foot - unit * up) / h, eager: 4.4 }; }
  // In a low window he and his things keep below the lantern and the rope, but never smaller than the still picture that stands there first is wide.
  const unit = Math.min(low ? Math.max(h * (low === 1 ? 0.52 : 0.48), Math.min(w / 2.58, h * 0.56)) : h * 0.56, w / (s.need ?? 2.08));
  return { at: [s.mid, 0.5, 0], tall: h / unit, yaw: s.yaw, pitch: 0.085, low: (h - 15 - unit * up) / h, eager: 4.4 };
}
