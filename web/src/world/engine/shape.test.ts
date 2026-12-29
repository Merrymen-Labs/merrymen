/**
 * EVERY PLACE IS BUILT BY HAND WHENEVER THE PAGE OPENS, some hundred thousand corners of it. How that is done may become
 * quicker, what comes out may not change by a hair: the nudge of a corner hangs on the last digit of where it stands.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Color, Matrix4, Vector3 } from "three";
import { blend, noise, seeded, Shape, tint } from "./shape";

const near = (a: ArrayLike<number>, b: ArrayLike<number>, much: number) => { assert.equal(a.length, b.length); for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i]! - b[i]!) <= much, `${i}: ${a[i]} and ${b[i]}`); };

test("a written colour is read as the drawing library reads it, and mixed as it mixes", () => {
  const r = seeded(4), hex = () => `#${Math.floor(r() * 0x1000000).toString(16).padStart(6, "0")}`, a = new Color(), b = new Color(), c = new Color();
  for (let i = 0; i < 600; i++) { const x = hex(), y = hex(), k = r() * 1.4 - 0.2; assert.deepEqual(tint(x, c).toArray(), a.set(x).toArray(), x); assert.equal(blend(x, y, k), `#${a.set(x).lerp(b.set(y), Math.max(0, Math.min(1, k))).getHexString()}`, `${x} ${y} ${k}`); }
  for (const w of ["#ABCDEF", "#abc", "white", "rgb(10, 20, 30)"]) assert.deepEqual(tint(w, c).toArray(), a.set(w).toArray(), w); assert.deepEqual(tint(new Color(0.1, 0.2, 0.3), c).toArray(), [0.1, 0.2, 0.3]);
});

test("what is put together is where the hand was, in the colour and the wind that were asked for", () => {
  const s = new Shape(0); s.box(1, 2, 3, "#ff0000"); s.down(4, 5, 6, 0, Math.PI / 2, 0, 2).add(new BoxGeometry(1, 1, 1), (at) => (at.y > 0 ? "#00ff00" : new Color(0, 0, 1)), { sway: (at) => at.y + 1 }).up().down(0, 0, 0, 0, 0, 0, -1, 1, 1).ball(0.5, "#ffffff", 5, 4).up(); const g = s.geometry(), p = g.getAttribute("position"), n = p.count;
  assert.equal(s.count, n); for (const k of ["normal", "color", "aSoft"]) assert.equal(g.getAttribute(k).count, n); assert.equal(g.getAttribute("aSway").count, n);
  const box = new BoxGeometry(1, 1, 1).getAttribute("position"), m = new Matrix4().makeRotationY(Math.PI / 2).scale(new Vector3(2, 2, 2)).setPosition(4, 5, 6), v = new Vector3(), c = g.getAttribute("color"), w = g.getAttribute("aSway");
  for (let i = 0; i < 24; i++) { v.fromBufferAttribute(box, i); const high = v.y > 0; assert.equal(w.getX(24 + i), v.y + 1); near([c.getX(24 + i), c.getY(24 + i), c.getZ(24 + i)], high ? [0, 1, 0] : [0, 0, 1], 1e-6); v.applyMatrix4(m); near([p.getX(24 + i), p.getY(24 + i), p.getZ(24 + i)], v.toArray(), 1e-6); }
  // Turned inside out by a mirror, a thing is still seen from outside.
  const ix = g.index!, a = new Vector3(), b = new Vector3(), d = new Vector3(); for (let i = 24 * 3; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); d.fromBufferAttribute(p, ix.getX(i + 2)); const out = b.clone().sub(a).cross(d.clone().sub(a)); if (out.length() > 1e-6) assert.ok(out.dot(a.clone().add(b).add(d)) > 0); }
});

test("where faces meet, the ink goes the middle way; where they do not, each its own", () => {
  const g = new Shape(0).box(1, 1, 1, "#ffffff").down(3, 0, 0).box(1, 1, 1, "#ffffff").up().geometry(), p = g.getAttribute("position"), soft = g.getAttribute("aSoft"); for (let i = 0; i < p.count; i++) { const side = p.getX(i) > 1.5 ? 3 : 0, k = 1 / Math.sqrt(3); near([soft.getX(i), soft.getY(i), soft.getZ(i)], [Math.sign(p.getX(i) - side) * k, Math.sign(p.getY(i)) * k, Math.sign(p.getZ(i)) * k], 1e-6); }
  // Rough or not, no corner tears open: what lay in one place lies in one place.
  const r = new Shape(0.02).box(1, 1, 1, "#ffffff", 3).geometry(), at = r.getAttribute("position"), way = r.getAttribute("aSoft"), seen = new Map<string, string>(); for (let i = 0; i < at.count; i++) { const k = [at.getX(i), at.getY(i), at.getZ(i)].join(), q = [way.getX(i), way.getY(i), way.getZ(i)].join(), had = seen.get(k); if (had) assert.equal(q, had); seen.set(k, q); } assert.ok(seen.size < at.count / 1.5);
});

test("the same hand makes the same thing: these numbers were written down before it became quicker", () => {
  const s = new Shape(0.01); s.down(0.3, 0.2, -0.1, 0.4, 0.2, 0.1, 1.2, 0.8, 1).stick(0.2, 0.1, 0.9, (at) => blend("#4a2b52", "#9a5f62", 0.5 + 0.5 * noise(at.x * 3, at.y * 2)), 7, 3).up().rope([[0, 0, 0], [0.2, 0.5, 0.1], [0, 1, 0]], (t) => 0.1 - t * 0.05, "#80506a", 6, 9).plate((o) => { o.moveTo(0, 0); o.lineTo(1, 0); o.lineTo(0.5, 0.8); }, 0.1, "#ffd66b", 0.02);
  const g = s.geometry(), sum = (k: string) => { const a = g.getAttribute(k).array; let x = 0; for (let i = 0; i < a.length; i++) x += a[i]! * ((i % 97) + 1); return +x.toFixed(3); }; assert.deepEqual([s.count, g.index!.count, sum("position"), sum("normal"), sum("color"), sum("aSoft")], WAS);
});
const WAS = [192, 552, 6425.065, -264.975, 7807.476, -437.71];
