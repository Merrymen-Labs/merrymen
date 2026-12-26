/** Which piece of somebody a portrait shows, which two are the same picture, and that drawing them never crowds a frame. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { lookFrom } from "../look";
import { Album, frame, keyOf, moodOf, pixels, Turns } from "./portraits";

const later = (n = 1) => new Promise<void>((ok) => { let i = 0; const f = () => (++i > n ? ok() : setImmediate(f)); f(); });

test("a picture is as sharp as the glass can show, and never larger", () => {
  assert.equal(pixels(40, 1), 40); assert.equal(pixels(62, 2), 124); assert.equal(pixels(62, 3), 186); assert.equal(pixels(62, 4.5), 186); assert.equal(pixels(62, 0.5), 62); assert.equal(pixels(1000, 3), 720);
});

test("a small picture is mostly face, a large one shows the shoulders, and the whole face is always in it", () => {
  const crown = 0.55, chin = 0.33; let was = 0;
  for (const size of [24, 40, 62, 96, 230]) { const f = frame(size, crown, chin, 0.02); assert.ok(f.y + f.tall / 2 > crown, `${size}: the hair is cut off`); assert.ok(f.y - f.tall / 2 < chin - 0.03, `${size}: the chin is cut off`); assert.ok(f.tall >= was); was = f.tall; }
  assert.ok(frame(230, crown, chin, 0.02).tall > frame(24, crown, chin, 0.02).tall * 1.25);
});

test("a tall hat moves the picture back, but the face stays large and on the picture", () => {
  const plain = frame(62, 0.55, 0.33, 0.02), hat = frame(62, 0.55, 0.33, 0.02, { min: { x: -0.17 }, max: { x: 0.17, y: 0.78 } }), huge = frame(62, 0.55, 0.33, 0.02, { min: { x: -2 }, max: { x: 0.2, y: 3 } });
  assert.ok(hat.tall > plain.tall * 1.1); assert.ok(huge.tall < plain.tall * 1.5); for (const f of [hat, huge]) { assert.ok(f.y - f.tall / 2 < 0.33 - 0.02); assert.ok(Math.abs(f.x - 0.02) < f.tall * 0.3); }
});

test("what cannot be seen in a portrait does not make another picture of the same person", () => {
  const l = lookFrom(5), k = (o: object, ...a: [string?, boolean?]) => keyOf({ ...l, ...o }, 62, 124, ...a);
  assert.equal(k({ worn: ["staff", "fox", "embers", "backpack"] }), k({ worn: [] })); assert.notEqual(k({ worn: ["helm"] }), k({ worn: [] })); assert.notEqual(k({}, "calm"), k({}, "sad")); assert.notEqual(k({}, "calm", true), k({}, "calm")); assert.equal(k({}, "nobody knows this mood"), k({}, "calm")); assert.equal(k({}, "asleep"), k({}, "sleep"));
  assert.equal(moodOf("asleep").mood, "sleep"); assert.equal(moodOf("constructor").mood, "calm"); assert.ok((moodOf("talk").say ?? 0) > 0.5);
});

test("the album keeps what was looked at last and lets go of the rest", () => {
  const gone: string[] = [], a = new Album(2, (u) => gone.push(u)); a.put("a", "1"); a.put("b", "2"); assert.equal(a.get("a"), "1"); a.put("c", "3"); assert.deepEqual(gone, ["2"]); assert.equal(a.get("b"), null); assert.equal(a.get("a"), "1"); a.put("a", "4"); assert.deepEqual(gone, ["2", "1"]); assert.equal(a.size, 2);
});

test("at most two are drawn between two frames, and only one if it took long", async () => {
  let frames = 0, now = 0, takes = 1, rested = 0; const at: number[] = [], t = new Turns(async () => { frames++; await later(); }, () => now, () => rested++), draw = (k: string) => t.ask(k, async () => { at.push(frames); now += takes; return k; });
  assert.deepEqual(await Promise.all(["a", "b", "c", "d", "e"].map(draw)), ["a", "b", "c", "d", "e"]); assert.deepEqual(at, [1, 1, 2, 2, 3]); await later(2); assert.equal(rested, 1);
  takes = 20; at.length = 0; await Promise.all(["f", "g", "h"].map(draw)); assert.equal(new Set(at).size, 3);
});

test("whoever asks for the same person twice gets the same drawing, and one that fails holds nobody up", async () => {
  let n = 0; const t = new Turns(() => later(), () => 0, () => {}), one = () => t.ask("k", async () => { n++; await later(3); return "url"; }), a = one(), b = one(); assert.equal(a, b); assert.equal(await a, "url"); assert.equal(n, 1);
  const bad = t.ask("bad", async () => { throw new Error("no card"); }), good = t.ask("good", async () => "fine"); await assert.rejects(bad, /no card/); assert.equal(await good, "fine"); await later(3); assert.equal(await t.ask("bad", async () => "now it works"), "now it works");
});
