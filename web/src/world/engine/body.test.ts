/** The three bodies: what they weigh, that every point hangs on something, and that whoever stands far away is the same person as close by. */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { Box3, Texture, Vector3, type BufferGeometry } from "three";
import { Body, REGIONS } from "./body";
import { file, NAMES, realBody, realMoves } from "./test-body";

const ART = new URL("../art/", import.meta.url), weighs = (name: string) => readFileSync(new URL(name, ART)).byteLength, KB = 1024;
const light = (name: (typeof NAMES)[number]) => new Body(name, file(`${name}-lite.bin`), new Texture(), new Texture(), realMoves());
const box = (g: BufferGeometry) => new Box3().setFromBufferAttribute(g.getAttribute("position") as never);

test("a body stays within what a phone can carry", () => {
  for (const n of NAMES) {
    const b = realBody(n); assert.ok(b.full.index!.count / 3 <= 26_000, `${n}: ${b.full.index!.count / 3} triangles`); assert.ok(b.lite.index!.count / 3 <= 8_000, `${n}: ${b.lite.index!.count / 3} triangles in the light one`);
    assert.ok(weighs(`${n}.bin`) <= 350 * KB, `${n}.bin`); assert.ok(weighs(`${n}-lite.bin`) <= 120 * KB, `${n}-lite.bin`); assert.ok(weighs(`${n}.webp`) <= 280 * KB, `${n}.webp`); assert.ok(weighs(`${n}-parts.webp`) <= 40 * KB, `${n}-parts.webp`); assert.ok(weighs(`${n}-s.webp`) <= 125 * KB && weighs(`${n}-s.webp`) < weighs(`${n}.webp`) * 0.75, `${n}-s.webp: what a phone is sent`);
  }
  assert.ok(weighs("moves.bin") <= 240 * KB, "every movement there is, once");
  // The painted world, for those who can least afford to wait.
  const stills = readdirSync(ART).filter((f) => f.startsWith("still-")); assert.equal(stills.length, 29); assert.ok(stills.reduce((sum, f) => sum + weighs(f), 0) <= 600 * KB);
});

test("every point hangs on bones that are there, by weights that add up", () => {
  for (const n of NAMES) for (const g of [realBody(n).full, realBody(n).lite]) {
    const ji = g.getAttribute("skinIndex").array, jw = g.getAttribute("skinWeight").array, p = g.getAttribute("position").array, bones = realBody(n).names.length;
    for (let i = 0; i < ji.length; i += 4) { let sum = 0; for (let k = 0; k < 4; k++) { sum += jw[i + k]!; if (jw[i + k]) assert.ok(ji[i + k]! < bones, `${n}: point ${i / 4} asks for bone ${ji[i + k]}`); } assert.ok(Math.abs(sum - 255) <= 2, `${n}: point ${i / 4} is held by ${sum} of 255`); }
    // One body height tall with the middle of it at zero, and nobody wider than high.
    const b = box(g); assert.ok(b.min.y > -0.52 && b.min.y < -0.48, `${n} stands on the ground: ${b.min.y}`); assert.ok(b.max.y > 0.47 && b.max.y < 0.56, `${n}: ${b.max.y}`); for (const v of p) assert.ok(Number.isFinite(v));
  }
});

test("the light body is the same person: the same bones, the same face, the same outline", () => {
  for (const n of NAMES) {
    const whole = realBody(n), few = light(n); assert.deepEqual(few.names, whole.names); assert.deepEqual(few.face, whole.face); assert.deepEqual([...few.pos], [...whole.pos]); assert.deepEqual(few.swing, whole.swing); assert.equal(few.leg, whole.leg);
    const a = box(whole.full), b = box(few.lite); for (const k of ["x", "y", "z"] as const) { assert.ok(Math.abs(a.min[k] - b.min[k]) < 0.012, `${n} ${k}: ${a.min[k]} and ${b.min[k]}`); assert.ok(Math.abs(a.max[k] - b.max[k]) < 0.012, `${n} ${k}: ${a.max[k]} and ${b.max[k]}`); }
  }
});

test("whoever sits at the fire of a phone has the same head and the same hair, and fewer folds in their clothes", () => {
  for (const n of NAMES) {
    const b = light(n), up = new Set(b.names.flatMap((x, i) => (/^(head|hair|hood|neck)/.test(x) ? [i] : []))), ji = b.lite.getAttribute("skinIndex"), jw = b.lite.getAttribute("skinWeight"), on = (i: number) => { let k = 0; for (let j = 1; j < 4; j++) if (jw.getComponent(i, j) > jw.getComponent(i, k)) k = j; return up.has(ji.getComponent(i, k)); };
    const heads = (g: BufferGeometry) => { const a = g.index!.array, out = new Set<string>(); for (let t = 0; t < a.length; t += 3) { const q = [a[t]!, a[t + 1]!, a[t + 2]!]; if (q.some(on)) { const m = q.indexOf(Math.min(...q)); out.add([q[m], q[(m + 1) % 3], q[(m + 2) % 3]].join()); } } return out; };
    const all = heads(b.lite), kept = heads(b.far); for (const t of all) assert.ok(kept.has(t), `${n} has lost something of the head`); assert.ok(b.far.index!.count / 3 <= 5_500, `${n}: ${b.far.index!.count / 3} triangles`); assert.equal(b.far.getAttribute("position"), b.lite.getAttribute("position"), "the card keeps the points once");
    const x = box(b.lite), y = new Box3(), v = new Vector3(); for (const i of b.far.index!.array) y.expandByPoint(v.fromBufferAttribute(b.far.getAttribute("position"), i)); for (const k of ["x", "y", "z"] as const) assert.ok(Math.abs(x.min[k] - y.min[k]) < 0.02 && Math.abs(x.max[k] - y.max[k]) < 0.02, `${n} is not as large as before along ${k}`);
    assert.equal(realBody(n).far, realBody(n).lite, "the file with the whole body has no third one, and does without");
  }
});

test("whoever was light grows into the whole one and stays who they are", () => {
  const b = light("wren"), was = b.lite; assert.equal(b.full, b.lite, "until the rest has come there is one shape for both"); assert.ok(b.full.index!.count <= 24_000);
  assert.equal(b.grow(file("wren.bin")), b); assert.equal(b.lite, was); assert.equal(b.full.index!.count, realBody("wren").full.index!.count); const grown = b.full; b.grow(file("wren.bin")); assert.equal(b.full, grown, "once is enough");
});

test("every body can do every movement, has all it needs to be dyed, and knows where its eyes are", () => {
  for (const n of NAMES) {
    const b = realBody(n); b.map.forEach((i, k) => assert.ok(i >= 0, `${n} has no ${realMoves().bones[k]}`)); assert.equal(b.ref.length, REGIONS.length); for (const r of b.ref) assert.ok(r.every((v) => Number.isFinite(v) && v >= 0 && v <= 255));
    b.par.forEach((p, i) => assert.ok(p < i, `${n}: ${b.names[i]} comes after what it hangs on`)); assert.throws(() => b.at("wing"), /no bone called wing/);
    const f = b.face; assert.ok(f.eL[0] > f.cx && f.eR[0] < f.cx, `${n}: their left is on the right of the picture`); assert.ok(f.chin < f.m[1] && f.m[1] < f.nose && f.nose < f.eye && f.eye < f.top, `${n}: chin, mouth, nose, eyes, crown, from below`);
    for (const c of b.swing) assert.ok(b.names.some((x) => x.replace(/\d+$/, "") === c.b), `${n}: nothing is called ${c.b}`); assert.ok(b.leg > 0.35 && b.leg < 0.55); assert.ok(new Vector3(...f.eL, 0).x - f.eR[0] > 0.02);
  }
});
