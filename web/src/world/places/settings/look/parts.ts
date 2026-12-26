/**
 * WHAT CAN BE CHANGED ABOUT HIM. Six slips hang on the line, each owns some parts of a look, and a peg on a slip keeps
 * them while the die is thrown. Everything in here is plain data: no page and no drawing.
 *
 * What may be chosen comes from the hand-made colour sets, so whatever somebody puts together, it was looked at on all
 * three bodies. The red of Stop is in none of them, and the server refuses it.
 */
import { BODIES, BROWS, COLOURS, DYED, lookFrom, MARKS, placeOf, reads, SHAPES, WORN, type BodyWord, type BrowsWord, type ColourSet, type Dyed, type Look, type MarkWord, type Place, type ShapeWord, type WornWord } from "../../../look";

export const SLIPS = ["body", "hair", "eyes", "marks", "clothes", "worn"] as const;
export type Slip = (typeof SLIPS)[number];
export type Pins = ReadonlySet<Slip>;

/** One hair colour with the brows and the ink that belong to it. */
export type Hair = { hair: string; tips: string; brow: string; line: string };
const hairOf = (i: number): Hair => { const [hair, tips, brow, line] = COLOURS[i]!; return { hair, tips, brow, line }; };
/** Black to white, then what no head grows by itself. */
export const HAIRS: readonly Hair[] = [0, 3, 4, 8, 2, 9, 21, 1, 6, 17, 7, 12, 15, 11, 19, 22].map(hairOf);
export const TIPS = ["#1fb384", "#7fe0cf", "#5b8fe0", "#a98be0", "#ff9aa6", "#e06a8c", "#ffb35a", "#fff2c8"] as const;
export const SKINS = ["#ffe0cf", "#f6cdb0", "#eab08c", "#d6966a", "#a86d45", "#8a5537", "#6d4029", "#54301f"] as const;
export const IRISES = ["#f2a51c", "#8fae4a", "#3fa58a", "#4f9be6", "#b58cf0", "#d95a80", "#e08a5a", "#9a6638"] as const;
export const CLOTHS = ["#2f8f4e", "#5f7d3a", "#1f6a63", "#28485a", "#2a3a63", "#5fb0d0", "#5c3560", "#7a3f5e", "#6d2438", "#9a4f2c", "#e2714f", "#c08a2e", "#e6b045", "#6b4a2f", "#4a3540", "#f3e2c0"] as const;
/** The pieces that take a cloth, from the biggest to the smallest. */
export const GARMENTS = ["cloth", "legs", "accent", "light"] as const satisfies readonly Dyed[];
export type Garment = (typeof GARMENTS)[number];
export const PLACES = Object.keys(WORN) as Place[];
export const SHAPE_WORDS = Object.keys(SHAPES) as ShapeWord[], BROW_WORDS = Object.keys(BROWS) as BrowsWord[];
export { BODIES, MARKS, WORN };

// ── one part changed ────────────────────────────────────────────────────
export const withBody = (l: Look, body: BodyWord): Look => ({ ...l, body });
export const withDye = (l: Look, part: Dyed, paint: string): Look => ({ ...l, dyes: { ...l.dyes, [part]: paint } });
/** Another hair brings its own tips; whoever wants other ones chooses them after it. */
export const withHair = (l: Look, h: Hair): Look => ({ ...l, dyes: { ...l.dyes, hair: h.hair, tips: h.tips }, face: { ...l.face, brow: h.brow, line: h.line } });
export const withIris = (l: Look, iris: string): Look => ({ ...l, face: { ...l.face, iris } });
export const withShape = (l: Look, shape: ShapeWord): Look => ({ ...l, face: { ...l.face, shape } });
export const withBrows = (l: Look, brows: BrowsWord): Look => ({ ...l, face: { ...l.face, brows } });
export const withMark = (l: Look, mark: MarkWord): Look => ({ ...l, face: { ...l.face, mark } });
export const wornAt = (l: Look, place: Place): WornWord | null => l.worn.find((w) => placeOf(w) === place) ?? null;
/** One thing in each place: another one takes the place of the first, null leaves it empty. */
export const withWorn = (l: Look, place: Place, word: WornWord | null): Look => ({ ...l, worn: PLACES.flatMap((p) => { const w = p === place ? word : wornAt(l, p); return w ? [w] : []; }) });

// ── two looks ───────────────────────────────────────────────────────────
const setOf = (l: Look): ColourSet => [l.dyes.hair, l.dyes.tips, l.face.brow, l.face.line, l.face.iris, l.dyes.skin, l.dyes.cloth, l.dyes.accent, l.dyes.legs, l.dyes.light];
/** The same person to look at: the small dice behind a look are not something anybody sees. */
export const same = (a: Look, b: Look): boolean => a.body === b.body && DYED.every((d) => a.dyes[d] === b.dyes[d]) && a.face.iris === b.face.iris && a.face.shape === b.face.shape && a.face.brows === b.face.brows && a.face.mark === b.face.mark && a.face.brow === b.face.brow && a.face.line === b.face.line && a.worn.join() === b.worn.join();
/** `next` with every part that is pegged taken from `now`. */
export function keepPinned(next: Look, now: Look, pins: Pins): Look {
  const d = { ...next.dyes }, f = { ...next.face };
  if (pins.has("hair")) { d.hair = now.dyes.hair; d.tips = now.dyes.tips; d.skin = now.dyes.skin; f.brow = now.face.brow; f.line = now.face.line; }
  if (pins.has("eyes")) { f.iris = now.face.iris; f.shape = now.face.shape; f.brows = now.face.brows; }
  if (pins.has("marks")) f.mark = now.face.mark;
  if (pins.has("clothes")) for (const g of GARMENTS) d[g] = now.dyes[g];
  return { ...next, body: pins.has("body") ? now.body : next.body, dyes: d, face: f, worn: pins.has("worn") ? now.worn : next.worn };
}
/** Is there anything left for the die to change? */
export const allPinned = (pins: Pins): boolean => SLIPS.every((s) => pins.has(s));
/**
 * Somebody new. Another body than the one that stands there, unless the body is pegged; then at least another coat.
 * Parts that were kept can clash with the new ones, so the die is thrown again until skin, hair and clothes can be told apart.
 */
export function shuffled(now: Look, pins: Pins, roll: () => number): Look {
  let last = now;
  for (let i = 0; i < 16; i++) {
    const next = keepPinned(lookFrom(roll(), pins.has("body") ? undefined : now), now, pins);
    if (same(next, now)) continue; last = next;
    if (reads(setOf(next)) && (!pins.has("body") || pins.has("clothes") || next.dyes.cloth !== now.dyes.cloth)) return next;
  }
  return last;
}
/** How many looks back somebody can go. */
export const BACK = 20;
export const remember = (past: readonly Look[], look: Look): Look[] => [...past, look].slice(-BACK);

/** A hair, a cloth, an eye that is not among the ones on offer still belongs to the row: it is what he has. */
export const offered = (list: readonly string[], now: string): string[] => (list.includes(now) ? [...list] : [now, ...list]);
export const hairsOffered = (l: Look): Hair[] => (HAIRS.some((h) => h.hair === l.dyes.hair) ? [...HAIRS] : [{ hair: l.dyes.hair, tips: l.dyes.tips, brow: l.face.brow, line: l.face.line }, ...HAIRS]);
