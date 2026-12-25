/**
 * WHAT AN AGENT LOOKS LIKE, as plain data: what `/api/look` keeps, what every visitor may read, what the drawing is given.
 *
 * Every agent has a look before anybody chose one. `lookOf(slug)` grows it from the public address, the same for every
 * visitor and on every day, so a crowd of agents can be told apart from the first visit. That also means: whoever
 * changes a colour set, a list or the order of the dice below gives every agent alive another face overnight.
 *
 * A look from outside is never trusted. Colours are six hex digits, everything else is a word from a short list, a
 * field nobody knows is dropped, and one thing at most is worn in each of the six places.
 *
 * No drawing library in here: the server reads this file too.
 */

export const BODIES = ["robin", "wren", "john"] as const;
/** The parts that take a colour, in the drawing's own order. `light` is trim and lining, `accent` the scarf. */
export const DYED = ["hair", "tips", "skin", "cloth", "accent", "legs", "light"] as const;
/** How the eyes are cut, in the numbers the drawing works with. */
export const SHAPES = {
  round: { cut: 0.05, slant: 0.1, size: 1.06, lashes: 0.25 },
  soft: { cut: 0.15, slant: -0.2, size: 1, lashes: 0.55 },
  bright: { cut: 0.1, slant: 0.25, size: 1.05, lashes: 1 },
  almond: { cut: 0.4, slant: 0.32, size: 1, lashes: 0.2 },
  long: { cut: 0.6, slant: 0.45, size: 0.95, lashes: 0.8 },
  sharp: { cut: 0.85, slant: 0.42, size: 0.95, lashes: 0.1 },
} as const;
export const BROWS = { fine: 0.75, plain: 1, heavy: 1.5 } as const;
/** What a face has for good. A beard takes the colour of the brows. */
export const MARKS = ["none", "freckles", "beauty", "scar", "plaster", "stripes", "leaf", "dots", "beard"] as const;
/** One thing at most in each place. No crowns and no coins: nothing worn may look like a rank or like winnings. */
export const WORN = {
  head: ["feather", "bandana", "beanie", "wizard", "tophat", "helm"],
  face: ["glasses", "shades", "monocle", "visor"],
  back: ["quiver", "backpack", "wings"],
  hand: ["bow", "staff", "lantern", "mug", "sword", "shield"],
  friend: ["fox", "owl", "frog"],
  air: ["fireflies", "leaves", "embers"],
} as const;

export type BodyWord = (typeof BODIES)[number];
export type Dyed = (typeof DYED)[number];
export type ShapeWord = keyof typeof SHAPES;
export type BrowsWord = keyof typeof BROWS;
export type MarkWord = (typeof MARKS)[number];
export type Place = keyof typeof WORN;
export type WornWord = (typeof WORN)[Place][number];

export type Look = {
  v: 1;
  body: BodyWord;
  /** Whoever draws rolls their own small dice from it: when to blink, which way a strand falls. */
  seed: number;
  dyes: Record<Dyed, string>;
  face: { iris: string; brow: string; line: string; shape: ShapeWord; brows: BrowsWord; mark: MarkWord };
  worn: WornWord[];
};

const PLACES = Object.keys(WORN) as Place[];
export const placeOf = (word: string): Place | null => PLACES.find((p) => (WORN[p] as readonly string[]).includes(word)) ?? null;

// ── colours ─────────────────────────────────────────────────────────────

const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] as const; };
/** How different two colours look, roughly: 0 the same, about 765 black against white. */
export function apart(a: string, b: string): number {
  const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b), r = (r1 + r2) / 2, dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  return Math.sqrt((2 + r / 256) * dr * dr + 4 * dg * dg + (2 + (255 - r) / 256) * db * db);
}
export const lightness = (hex: string) => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
/** The red of the button that stops an agent. It means one thing only, so nobody wears it. */
export const STOP_RED = "#e8394a";
const TOO_NEAR_STOP = 30;

// ── a look from outside ─────────────────────────────────────────────────

class Bad extends Error {
  constructor(readonly field: string) { super(field); }
}

/** With `born`, a part that is not right is taken from there. Without it, the first such part ends the reading. */
function parse(raw: unknown, born?: Look): Look {
  const own = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  const take = <T,>(field: string, value: T | null, instead: T | undefined): T => { if (value !== null) return value; if (instead !== undefined) return instead; throw new Bad(field); };
  const word = <T extends string>(field: string, v: unknown, list: readonly T[], instead?: T) => take(field, typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : null, instead);
  const colour = (field: string, v: unknown, instead?: string) => take(field, typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) && apart(v, STOP_RED) >= TOO_NEAR_STOP ? v.toLowerCase() : null, instead);
  const o = own(raw), dyes = own(o.dyes), face = own(o.face);
  if (o.v !== 1 && !born) throw new Bad("v");
  return {
    v: 1,
    body: word("body", o.body, BODIES, born?.body),
    seed: take("seed", Number.isInteger(o.seed) && (o.seed as number) >= 0 && (o.seed as number) <= 0xffffffff ? (o.seed as number) : null, born?.seed),
    dyes: Object.fromEntries(DYED.map((d) => [d, colour(`dyes.${d}`, dyes[d], born?.dyes[d])])) as Look["dyes"],
    face: {
      iris: colour("face.iris", face.iris, born?.face.iris),
      brow: colour("face.brow", face.brow, born?.face.brow),
      line: colour("face.line", face.line, born?.face.line),
      shape: word("face.shape", face.shape, Object.keys(SHAPES) as ShapeWord[], born?.face.shape),
      brows: word("face.brows", face.brows, Object.keys(BROWS) as BrowsWord[], born?.face.brows),
      mark: word("face.mark", face.mark, MARKS, born?.face.mark),
    },
    worn: wornOf(o.worn, !!born),
  };
}

/** In the order of the places, so that the same clothes are always the same list. */
function wornOf(raw: unknown, forgiving: boolean): WornWord[] {
  if (!Array.isArray(raw)) { if (forgiving) return []; throw new Bad("worn"); }
  const at = new Map<Place, WornWord>();
  for (const w of raw) {
    const place = typeof w === "string" ? placeOf(w) : null;
    if (place && !at.has(place)) at.set(place, w as WornWord);
    else if (!forgiving) throw new Bad("worn");
  }
  return PLACES.flatMap((p) => at.get(p) ?? []);
}

/** A look somebody wants to keep: right in every part, or the name of the first part that is not. */
export function checkLook(raw: unknown): { ok: true; look: Look } | { ok: false; field: string } {
  try {
    return { ok: true, look: parse(raw) };
  } catch (e) {
    if (e instanceof Bad) return { ok: false, field: e.field };
    throw e;
  }
}
/** A look that was kept. A word since dropped from a list costs its owner that one part, never the whole face. */
export const keptLook = (raw: unknown, slug: string): Look => parse(raw, lookOf(slug));

// ── a look for somebody who has none ────────────────────────────────────

/** Hair and brows, tips, the ink of the face, eyes, skin, coat, scarf, trousers, trim. Put together by hand and looked at on all three bodies. */
export type ColourSet = [hair: string, tips: string, brow: string, line: string, iris: string, skin: string, cloth: string, accent: string, legs: string, light: string];
export const COLOURS: readonly ColourSet[] = [
  ["#26302f", "#1fb384", "#1c2423", "#1b1013", "#f2a51c", "#eab08c", "#2f8f4e", "#e2714f", "#5a3a5c", "#f3e2c0"],
  ["#e9e4ee", "#ff9aa6", "#b9a9bd", "#2a1a24", "#d95a80", "#ffd9c2", "#2c6b4a", "#7a2f4a", "#3d3354", "#f2e8d2"],
  ["#e0672a", "#ffb35a", "#7a2f12", "#1b1013", "#3fa58a", "#cc8f68", "#5a3b46", "#d4623c", "#4c5a3c", "#e8d2a4"],
  ["#1f2747", "#5b8fe0", "#1a1f38", "#15121f", "#4f9be6", "#f6cdb0", "#2a3a63", "#d8e4f0", "#6b4a34", "#e3b45a"],
  ["#4a2c1e", "#b8743c", "#3a2217", "#1b0f0d", "#6fae4e", "#8a5537", "#c08a2e", "#1f6a63", "#3a3540", "#f3e2c0"],
  ["#1d1a22", "#8c5a86", "#1a161d", "#140b0d", "#e6b93a", "#6d4029", "#6d2438", "#e6b045", "#2f2c3a", "#f0dcae"],
  ["#e58aa6", "#ffd0da", "#a8566f", "#3a1a24", "#4fa58a", "#fbd3b8", "#5f7d3a", "#8a3a55", "#5b4154", "#f2e8d8"],
  ["#3b2a55", "#a98be0", "#2e2142", "#1c1024", "#b58cf0", "#d6966a", "#5c3560", "#e6a84a", "#2f3450", "#e9dcc8"],
  ["#7a3b22", "#d98a4a", "#5a2b18", "#2a130e", "#3f9ac0", "#f2bf9d", "#e6d6b4", "#2f7d5a", "#5a4030", "#b98a4e"],
  ["#d9a554", "#f7dc98", "#9a6c2e", "#3a2014", "#4a9a5a", "#f6cdb0", "#1f5a3c", "#e0a83c", "#4a3528", "#f0dcae"],
  ["#2a1c18", "#7a4a30", "#241713", "#180d0b", "#c88a3a", "#a86d45", "#6b4a2f", "#7fae5a", "#3c4a34", "#ead6a8"],
  ["#1f6f78", "#7fe0cf", "#17525a", "#12181c", "#f0a83c", "#e6ac82", "#28485a", "#e5906a", "#4a3a44", "#e6efe0"],
  ["#a99ac8", "#e6dcf6", "#7c6f9c", "#2c2038", "#7a6ad0", "#ffe0cf", "#3a4468", "#d98aa0", "#6b4c52", "#eceaf4"],
  ["#8a3b22", "#e08a50", "#6a2c18", "#2a120c", "#8fae4a", "#f2bf9d", "#5d6b34", "#e0b25a", "#5a3a34", "#f0e2c0"],
  ["#17151c", "#3fae8a", "#120f14", "#0f080a", "#e8b04a", "#54301f", "#2b6b46", "#f0cf8a", "#4a2f44", "#f3e2c0"],
  ["#9fb4cc", "#eef4fa", "#6f8198", "#1c1620", "#5a8fd0", "#c08457", "#34507a", "#f2ead8", "#4a3f38", "#d8e2ea"],
  ["#5a3a24", "#c98a52", "#452b1a", "#1e100c", "#6fa84a", "#d6966a", "#9a4f2c", "#2f6a58", "#3a3446", "#f0d8a8"],
  ["#6e2340", "#e06a8c", "#541a30", "#220c16", "#d05a7a", "#e6ac82", "#3f2f4a", "#c9d08a", "#6b5340", "#efe0cc"],
  ["#2a211f", "#d9a03c", "#1e1715", "#150c0a", "#5fb0d0", "#8a5537", "#2b3558", "#d98a3c", "#55473a", "#f0dcae"],
  ["#7fcdb0", "#d6f5e6", "#4f9a80", "#1c2422", "#e08a5a", "#f6cdb0", "#4a5a3c", "#e58a7a", "#3f3a52", "#f4ecd8"],
  ["#6f6a74", "#b9b4c0", "#514c56", "#1a1216", "#c89a4a", "#c08457", "#4a3a30", "#b5603e", "#3b4a52", "#e0cfa6"],
  ["#f0d080", "#fff2c8", "#b08a40", "#3a2218", "#3f8fd0", "#fbd3b8", "#7a3f5e", "#3f8f8a", "#4a4f3a", "#f3dca0"],
  ["#3f6b34", "#a6d05a", "#2f5028", "#141a0e", "#a47ae0", "#a86d45", "#3a2c44", "#c9a03c", "#5c4a34", "#e0e6c0"],
  ["#16181f", "#4a5f94", "#14161c", "#130f14", "#9a6638", "#ffe0cf", "#7a5a34", "#2c5a4a", "#2f3040", "#f3e6cc"],
];
/** What may be borrowed from another set: one colour, or hair with the tips, brows and ink that belong to it. */
const PARTS: readonly (readonly number[])[] = [[0, 1, 2, 3], [4], [5], [6], [7], [8], [9]];

/** Do the clothes still read as separate things, and the hair as hair? True of every set above. */
export function reads([hair, , , , , skin, cloth, accent, legs, light]: ColourSet): boolean {
  return apart(cloth, accent) > 120 && apart(cloth, legs) > 60 && apart(cloth, light) > 120 && apart(accent, skin) > 60 && apart(hair, skin) > 70;
}

/** What suits whom: a word said twice comes up twice as often. */
const EYES: Record<BodyWord, readonly ShapeWord[]> = { robin: ["almond", "almond", "round", "sharp", "soft", "bright"], wren: ["bright", "bright", "long", "long", "soft", "round", "almond"], john: ["sharp", "sharp", "almond", "almond", "soft", "round"] };
const BROW: Record<BodyWord, readonly BrowsWord[]> = { robin: ["plain", "plain", "fine", "heavy"], wren: ["fine", "fine", "plain"], john: ["heavy", "heavy", "plain"] };
const FEW: readonly MarkWord[] = ["none", "none", "none", "none", "none", "none", "none", "none", "none", "none", "freckles", "freckles", "freckles", "beauty", "beauty", "scar", "plaster", "stripes", "leaf", "dots"];
const MARK: Record<BodyWord, readonly MarkWord[]> = { robin: FEW, wren: FEW, john: FEW.map((m, i) => (i < 5 ? "beard" : m)) };
/** How often somebody is born with something there, in a hundred, and what. Hands stay free: they hold what the moment needs. */
const BORN: Record<Place, { often: number; what: readonly WornWord[] }> = {
  head: { often: 14, what: WORN.head },
  face: { often: 9, what: WORN.face },
  back: { often: 34, what: ["quiver", "quiver", "quiver", "backpack", "backpack", "wings"] },
  hand: { often: 0, what: WORN.hand },
  friend: { often: 8, what: WORN.friend },
  air: { often: 12, what: WORN.air },
};

/** The same dice for the same number, on every machine. */
function diceOf(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Somebody new, from a number: one of the 24 sets with one thing borrowed from another, so that no two are quite alike
 * and none is mud. `after` is whoever stood here before: the next one never has the same body.
 */
export function lookFrom(seed: number, after?: Look): Look {
  const n = seed >>> 0, r = diceOf(n), one = <T,>(list: readonly T[]): T => list[Math.floor(r() * list.length)]!;
  const body = one(after ? BODIES.filter((b) => b !== after.body) : BODIES), own = one(COLOURS);
  let c = own;
  for (let i = 0; i < 6 && c === own; i++) {
    const other = one(COLOURS), part = one(PARTS), next = own.map((x, k) => (part.includes(k) ? other[k]! : x)) as ColourSet;
    if (part.some((k) => next[k] !== own[k]) && reads(next)) c = next;
  }
  const [hair, tips, brow, line, iris, skin, cloth, accent, legs, light] = c;
  const face = { iris, brow, line, shape: one(EYES[body]), brows: one(BROW[body]), mark: one(MARK[body]) };
  // Wren wears a hood already, so nothing but a feather goes on it.
  const worn = PLACES.flatMap((p): WornWord[] => { const word = one(BORN[p].what), there = r() * 100 < BORN[p].often; return !there ? [] : p === "head" && body === "wren" ? ["feather"] : [word]; });
  return { v: 1, body, seed: n, dyes: { hair, tips, skin, cloth, accent, legs, light }, face, worn };
}

/** The look an agent has until its owner chooses one: the same for every visitor. */
export function lookOf(slug: string): Look {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) h = Math.imul(h ^ slug.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return lookFrom((h ^ (h >>> 16)) >>> 0);
}

/** As the drawing wants it: numbers for the words. */
export function drawn(look: Look) {
  const { iris, brow, line, shape, brows, mark } = look.face;
  return {
    body: look.body,
    dyes: look.dyes,
    face: { iris, brow, line, ...SHAPES[shape], thick: BROWS[brows], mark: mark === "none" || mark === "beard" ? ("" as const) : mark, paint: look.dyes.accent, beard: mark === "beard" ? brow : undefined },
    worn: look.worn,
  };
}
