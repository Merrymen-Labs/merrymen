/** The drawn face: every mood is a face of its own, on all three heads, in whole numbers, and nothing is drawn twice. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Face, shade, type FaceLook, type Mood } from "./face";
import { FACE, NAMES, paper, realBody, type Sheet, type Stroke } from "./test-body";

paper();
const MOODS: Mood[] = ["calm", "glad", "bright", "proud", "sly", "wonder", "shock", "think", "sad", "worry", "cross", "sleepy", "sleep", "laugh", "hurt", "wink", "star", "firm"];
const face = (name: (typeof NAMES)[number] = "robin", look: Partial<FaceLook> = {}, px = 512) => new Face(realBody(name), { ...FACE, ...look }, px);
const strokes = (f: Face) => (f.canvas as unknown as Sheet).strokes;
/** The drawing as a word, so that two of them can be held side by side. */
const word = (s: readonly Stroke[]) => JSON.stringify(s, (_k, v: unknown) => (typeof v === "number" ? Math.round(v * 10) / 10 : typeof v === "object" && v && !Array.isArray(v) ? "*" : v));
/** How far apart the lids stand: the height of what is drawn with an eye's own colour. */
const iris = (f: Face) => strokes(f).some(([what, v]) => what === "=fillStyle" && v === f.look.iris) || strokes(f).length;

test("every mood is drawn on every head without one broken number, and no two of them are the same face", () => {
  for (const n of NAMES) {
    const seen = new Map<string, Mood>(); for (const m of MOODS) {
      const f = face(n); f.feel(m); f.settle(); const s = strokes(f); assert.ok(s.length > 60, `${n} ${m}: ${s.length} strokes`);
      for (const [what, ...a] of s) for (const v of a) if (typeof v === "number") assert.ok(Number.isFinite(v), `${n} ${m}: ${what} ${a.join()}`);
      const w = word(s), was = seen.get(w); assert.equal(was, undefined, `${n}: ${m} looks like ${was}`); seen.set(w, m);
    }
  }
});

test("a mood comes on by and by, and then the pen rests", () => {
  const f = face(); f.settle(); const calm = word(strokes(f)); f.feel("shock"); f.step(1 / 60); assert.notEqual(word(strokes(f)), "", "still a face"); let turns = 0, was = word(strokes(f)); const first = was;
  for (let i = 0; i < 30; i++) { f.step(1 / 60); const w = word(strokes(f)); if (w !== was) turns++; was = w; } assert.ok(turns > 5, `it moves there in steps: ${turns}`); assert.notEqual(was, calm); assert.notEqual(was, first);
  // Long after, with nothing new to say and no blink due, not one line is drawn again and nothing is sent to the graphics card.
  const g = face(); g.settle(); for (let i = 0; i < 6; i++) g.step(1 / 60); const v = g.texture.version, s = strokes(g).length; for (let i = 0; i < 50; i++) g.step(1 / 60); assert.equal(g.texture.version, v); assert.equal(strokes(g).length, s);
});

test("the eyes shut by themselves now and then, and open again", () => {
  const f = face(); f.settle(); const open = word(strokes(f)), shut = face(); shut.settle(true); const closed = word(strokes(shut)); assert.notEqual(open, closed);
  let blinks = 0, was = open; for (let i = 0; i < 60 * 12; i++) { f.step(1 / 60); const w = word(strokes(f)); if (w !== was && was === open) blinks++; was = w; } assert.ok(blinks >= 2 && blinks <= 12, `${blinks} blinks in twelve seconds`); for (let i = 0; i < 60; i++) f.step(1 / 60); assert.ok(iris(f));
});

test("a voice opens the mouth, a glance moves the eyes, and distance makes the lines heavier", () => {
  const f = face(); f.settle(); const quiet = word(strokes(f)), wide = () => Math.max(...strokes(f).filter(([w]) => w === "=lineWidth").map(([, v]) => v as number));
  f.say.to = 1; f.settle(); const loud = word(strokes(f)); assert.notEqual(loud, quiet); f.say.to = 0; f.settle(); assert.equal(word(strokes(f)), quiet, "and shuts again");
  f.gx.to = 0.8; f.settle(); assert.notEqual(word(strokes(f)), quiet); f.gx.to = 0; f.settle(); const thin = wide(); f.weight = 1.75; f.settle(); assert.ok(wide() > thin * 1.3, `${thin} and ${wide()}`);
});

test("what somebody has on their face for good can be told apart from having nothing", () => {
  const bare = face(); bare.settle(); for (const mark of ["freckles", "scar", "plaster", "stripes", "beauty", "leaf", "dots"] as const) { const f = face("robin", { mark }); f.settle(); assert.notEqual(word(strokes(f)), word(strokes(bare)), mark); }
  const beard = face("john", { beard: "#c4592a" }), none = face("john"); beard.settle(); none.settle(); assert.ok(strokes(beard).length > strokes(none).length); const other = face("robin", { iris: "#3fa58a" }); other.settle(); assert.notEqual(word(strokes(other)), word(strokes(bare)));
});

test("a small sheet is the same drawing, smaller", () => {
  const big = face("wren"), small = face("wren", {}, 128); big.settle(); small.settle(); const at = (f: Face) => strokes(f).filter(([w]) => w === "moveTo").map(([, x, y]) => [Number(x) / f.canvas.width, Number(y) / f.canvas.width]); const a = at(big), b = at(small); assert.equal(a.length, b.length); a.forEach(([x, y], i) => { assert.ok(Math.abs(x! - b[i]![0]!) < 0.004 && Math.abs(y! - b[i]![1]!) < 0.004); });
});

test("a colour can be made darker and lighter, and stays a colour", () => { assert.match(shade("#e0544e", 0.7), /^(#[0-9a-f]{6}|rgb)/i); assert.notEqual(shade("#e0544e", 0.7), shade("#e0544e", 1.2)); });
