import assert from "node:assert/strict";
import test from "node:test";
import { chalkAt, groundOf, heightAt, momentsOf, tear, under } from "./land";

const box = { top: 40, foot: 20, side: 10 };
test("growth is counted from the first moment that is shown", () => { const m = momentsOf([2, 2.2, 1.8], [1, 2, 3]); assert.deepEqual(m.map((x) => Math.round(x.v * 1000) / 1000), [0, 0.1, -0.1]); assert.equal(m[1]!.at, 2); });
test("times that do not fit are not shown at all, and nothing grows from nothing", () => { assert.equal(momentsOf([1, 2], [5])[0]!.at, null); assert.deepEqual(momentsOf([], null), []); assert.deepEqual(momentsOf([0, 1], null), []); });
test("nought is always in the picture, and whoever is above it is drawn above it", () => {
  const g = groundOf(momentsOf([1, 1.1, 0.95], null), 300, 200, box); assert.ok(g.points[1]!.y < g.zero && g.points[2]!.y > g.zero); assert.ok(g.zero > 40 && g.zero < 180); assert.equal(g.points[0]!.x, 10); assert.equal(g.points[2]!.x, 290);
});
test("a quiet week stays flat", () => { const g = groundOf(momentsOf([1, 1.001, 1], null), 300, 200, box); assert.ok(Math.abs(g.points[1]!.y - g.zero) < 5); });
test("a finger finds the nearest moment", () => { const g = groundOf(momentsOf([1, 1.1, 0.95], null), 300, 200, box); assert.equal(under(g, 155), 1); assert.equal(under(g, -50), 0); assert.equal(under(g, 900), 2); });
test("the page is torn open the same way every time, inside its own width, and down to where the land stands", () => {
  const a = tear(346, 180, 120, 7); assert.deepEqual(a, tear(346, 180, 120, 7)); assert.notEqual(a.ink, tear(346, 180, 120, 8).ink);
  const at = a.ink.slice(1).split("L").map((p) => p.split(" ").map(Number) as [number, number]), last = at.at(-1)!;
  for (const [x, y] of at) { assert.ok(x >= 1 && x <= 345 && y >= 1 && y <= 183, `${x} ${y}`); } assert.ok(at[0]![0] < 14 && at[0]![1] > 176); assert.ok(last[0] > 332 && Math.abs(last[1] - 120) < 4); assert.ok(at.length > 40);
});
test("the chalk line is written on where the land is not", () => {
  const at = (...v: number[]) => groundOf(v.map((x) => ({ v: x, at: null })), 346, 232, { top: 108, foot: 32, side: 26 });
  assert.deepEqual(chalkAt(at(0, 0.01, 0.03, 0.02, 0.02, 0.05), 92, 346), { x: 11, over: false }); assert.deepEqual(chalkAt(at(0, -0.02, -0.03, -0.01, -0.02, -0.05), 92, 346), { x: 11, over: true });
  // Up, down into a valley, up again: there is room over the valley, and nowhere before it.
  const v = at(0, 0.05, -0.1, -0.2, -0.2, -0.2, -0.1, 0.05, 0.1), here = chalkAt(v, 92, 346)!; assert.equal(here.over, true); assert.ok(here.x > 60 && here.x + 92 < 262); for (let x = here.x; x <= here.x + 92; x += 3) assert.ok(heightAt(v, x) >= v.zero - 2);
  assert.equal(chalkAt(at(0, 0.1, -0.1, 0.1, -0.1, 0.1, -0.1, 0.1, -0.1), 92, 346), null); assert.equal(heightAt(v, -50), v.points[0]!.y); assert.equal(heightAt(v, 900), v.points.at(-1)!.y);
});
