import assert from "node:assert/strict";
import test from "node:test";
import { hang } from "./hang";

const box = { w: 350, h: 268, top: 104, name: 114, size: 42 };
test("what went up hangs over the rope and what fell hangs under it, the more the further", () => {
  const ups = [0.42, 0.064, 0.002, -0.004, -0.2, 1.4], { line, at } = hang(ups.map((up, i) => ({ id: String(i), up })), box); assert.ok(line !== null && line > box.top && line < box.h);
  for (const a of at) { const up = ups[Number(a.id)]!; assert.ok(up > 0 ? a.y < line : a.y > line, `${up} hangs on the wrong side`); for (const b of at) if (up > ups[Number(b.id)]!) assert.ok(a.y <= b.y + 0.01, `${up} hangs lower than ${ups[Number(b.id)]}`); }
});
test("no name is covered by the next one", () => { for (const w of [280, 350, 860]) for (const n of [1, 3, 6, 14]) { const { at } = hang(Array.from({ length: n }, (_, i) => ({ id: String(i), up: i % 3 ? i / 10 : -i / 20 })), { ...box, w }); for (const a of at) for (const b of at) if (a !== b) assert.ok(Math.abs(a.x - b.x) >= Math.min(box.name, w / 4) - 1 || Math.abs(a.y - b.y) >= box.size, `${w} ${n}: ${JSON.stringify([a, b])}`); } });
test("nobody knows a change: no rope, and nobody is higher because of it", () => { const { line, at } = hang([1, 2, 3].map((i) => ({ id: String(i), up: null })), box); assert.equal(line, null); assert.equal(new Set(at.map((a) => a.y)).size, 1); });
test("everything has a place in the picture", () => { for (const w of [280, 350, 860]) for (const n of [1, 3, 6, 14]) for (const known of [true, false]) for (const a of hang(Array.from({ length: n }, (_, i) => ({ id: String(i), up: known ? (i % 3 ? i / 10 : -i / 20) : null })), { ...box, w }).at) assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y) && a.x > 0 && a.x < w && a.y > 60 && a.y < box.h, `${w} ${n} ${JSON.stringify(a)}`); });
test("a strip of sky has one row, no rope, and still the higher the better", () => {
  const strip = { w: 576, h: 116, top: 4, name: 92, size: 34 }, ups = [0.42, 0.01, 0, -0.03, -0.6, 1.4], { line, at } = hang(ups.map((up, i) => ({ id: String(i), up })), strip); assert.equal(line, null); assert.equal(at.length, 6);
  for (const a of at) { assert.ok(a.y > strip.top + 20 && a.y + 45 <= strip.h, JSON.stringify(a)); for (const b of at) { if (a !== b) assert.ok(Math.abs(a.x - b.x) >= strip.name); if (ups[Number(a.id)]! > ups[Number(b.id)]!) assert.ok(a.y < b.y); } }
});
