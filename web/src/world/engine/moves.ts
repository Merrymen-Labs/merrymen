/**
 * EVERY MOVEMENT, ONCE, for all the bodies there are.
 *
 * The library holds 60 clips as turns of 52 bones on one neutral skeleton. A body has slightly different
 * bone directions, so its own small corrections (`fix`) are worked in the first time it plays a clip, and
 * the result is kept as plain frames, thirty a second. Reading a frame is then two lookups and a blend.
 *
 * The movements come from the Universal Animation Library 1 and 2 by Quaternius (CC0) and from motions made
 * for us; see art/CREDITS.txt.
 */
import { open } from "./unpack";
import { invMul, mix, mul, unit, type Nums } from "./turn";

export type Move =
  | "idle" | "talk" | "think" | "ponder" | "walk" | "stroll" | "jog" | "sprint" | "jumpUp" | "air" | "land" | "flip" | "tuck" | "flipLand"
  | "throw" | "catch" | "showcoin" | "holdout" | "putback" | "palms" | "aim" | "loose" | "wave" | "yes" | "no" | "sitDown" | "sit" | "sitTalk" | "sitUp"
  | "fold" | "listen" | "lantern" | "torch" | "lean" | "call" | "stretch" | "laugh" | "startle" | "peer" | "proud" | "thumb" | "dance" | "chest"
  | "pickup" | "plant" | "water" | "mend" | "carry" | "eat" | "push" | "roll" | "ouch" | "bonk" | "fall" | "getUp" | "reach" | "take" | "crouch" | "sneak" | "chop";

export const FPS = 30;
type Notes = { v: number; fps: number; bones: string[]; clips: { n: Move; o: number; l: number; d: number; loop: 0 | 1 }[] };
/** One clip as whole frames: four numbers a bone, three for the hips. */
export type Frames = { name: Move; n: number; secs: number; loop: boolean; turns: Float32Array; hips: Float32Array };

export class Moves {
  readonly bones: string[];
  private readonly at = new Map<Move, Notes["clips"][number]>();
  private readonly raw = new Map<Move, Frames>();
  private readonly view: DataView;
  private readonly from: number;
  constructor(file: ArrayBuffer) {
    const { notes, from } = open<Notes>(file, "MOV1");
    this.bones = notes.bones;
    this.from = from;
    this.view = new DataView(file);
    for (const c of notes.clips) this.at.set(c.n, c);
  }
  has(name: string): name is Move { return this.at.has(name as Move); }
  get names(): Move[] { return [...this.at.keys()]; }
  secs(name: Move) { return this.at.get(name)?.d ?? 0; }

  /** The clip on the neutral skeleton. */
  neutral(name: Move): Frames {
    const kept = this.raw.get(name);
    if (kept) return kept;
    const c = this.at.get(name);
    if (!c) throw new Error(`no movement called ${name}`);
    const v = this.view, B = this.bones.length, n = Math.round(c.d * FPS) + 1;
    const turns = new Float32Array(n * B * 4), hips = new Float32Array(n * 3), key = new Float32Array(8);
    let p = this.from + c.o;
    const read = (at: number, o: number) => {
      const a = v.getUint16(at, true), b = v.getUint16(at + 2, true), d = v.getUint16(at + 4, true), big = (a >> 15) | ((b >> 15) << 1);
      const s = [a & 0x7fff, b & 0x7fff, d & 0x7fff].map((x) => ((x / 32767) * 2 - 1) / Math.SQRT2);
      let k = 0;
      for (let i = 0; i < 4; i++) key[o + i] = i === big ? Math.sqrt(Math.max(0, 1 - s[0]! * s[0]! - s[1]! * s[1]! - s[2]! * s[2]!)) : s[k++]!;
    };
    for (let b = 0; b < B; b++) {
      const m = v.getUint16(p, true), when = p + 2, what = when + m * 2;
      p = what + m * 6;
      for (let i = 0; i < m; i++) {
        const f0 = v.getUint16(when + i * 2, true), last = i === m - 1, f1 = last ? n : v.getUint16(when + i * 2 + 2, true);
        read(what + i * 6, 0);
        if (!last) read(what + i * 6 + 6, 4);
        for (let f = f0; f < f1; f++) {
          const o = (f * B + b) * 4;
          if (last) { turns.set(key.subarray(0, 4), o); unit(turns, o); } else mix(turns, o, key, 0, key, 4, (f - f0) / (f1 - f0));
        }
      }
    }
    const m = v.getUint16(p, true), when = p + 2, what = when + m * 2, h = (i: number, k: number) => v.getInt16(what + i * 6 + k * 2, true) / 8000;
    for (let i = 0; i < m; i++) {
      const f0 = v.getUint16(when + i * 2, true), last = i === m - 1, f1 = last ? n : v.getUint16(when + i * 2 + 2, true);
      for (let f = f0; f < f1; f++) for (let k = 0; k < 3; k++) hips[f * 3 + k] = last ? h(i, k) : h(i, k) + ((h(i + 1, k) - h(i, k)) * (f - f0)) / (f1 - f0);
    }
    const out = { name, n, secs: c.d, loop: !!c.loop, turns, hips };
    this.raw.set(name, out);
    return out;
  }
}

/** A body's own copies of the clips, made the first time each is played. */
export class Fitted {
  private readonly kept = new Map<Move, Frames>();
  /** For each bone of the library: its own correction and its parent's, or null where there is none. */
  constructor(private readonly moves: Moves, private readonly own: (Nums | null)[], private readonly above: (Nums | null)[], private readonly leg: number) {}
  get(name: Move): Frames {
    const kept = this.kept.get(name);
    if (kept) return kept;
    const c = this.moves.neutral(name), B = this.moves.bones.length, turns = c.turns.slice(), hips = c.hips.slice(), t = new Float32Array(4);
    for (let b = 0; b < B; b++) {
      const own = this.own[b], above = this.above[b];
      if (!own && !above) continue;
      for (let f = 0; f < c.n; f++) {
        const o = (f * B + b) * 4;
        if (above) { invMul(t, 0, above, 0, turns, o); turns.set(t, o); }
        if (own) { mul(t, 0, turns, o, own, 0); turns.set(t, o); }
      }
    }
    for (let i = 0; i < hips.length; i++) hips[i]! *= this.leg;
    const out = { ...c, turns, hips };
    this.kept.set(name, out);
    return out;
  }
}

/** The pose at a moment, written into flat arrays. Past the end of a clip that does not repeat it holds the last frame. */
export function sample(c: Frames, secs: number, turns: Nums, hips: Nums, bones: number) {
  const len = c.n - 1;
  let f = secs * FPS;
  if (c.loop) f = ((f % len) + len) % len; else f = f < 0 ? 0 : f > len ? len : f;
  const a = Math.min(Math.floor(f), len - 1), t = f - a, i = a * bones * 4, j = i + bones * 4;
  for (let b = 0; b < bones * 4; b += 4) mix(turns, b, c.turns, i + b, c.turns, j + b, t);
  for (let k = 0; k < 3; k++) hips[k] = c.hips[a * 3 + k]! * (1 - t) + c.hips[a * 3 + 3 + k]! * t;
}
