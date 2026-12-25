import assert from "node:assert/strict";
import test from "node:test";
import { groundOf, momentsOf, under } from "./land";

const box = { top: 40, foot: 20, side: 10 };
test("growth is counted from the first moment that is shown", () => { const m = momentsOf([2, 2.2, 1.8], [1, 2, 3]); assert.deepEqual(m.map((x) => Math.round(x.v * 1000) / 1000), [0, 0.1, -0.1]); assert.equal(m[1]!.at, 2); });
test("times that do not fit are not shown at all, and nothing grows from nothing", () => { assert.equal(momentsOf([1, 2], [5])[0]!.at, null); assert.deepEqual(momentsOf([], null), []); assert.deepEqual(momentsOf([0, 1], null), []); });
test("nought is always in the picture, and whoever is above it is drawn above it", () => {
  const g = groundOf(momentsOf([1, 1.1, 0.95], null), 300, 200, box); assert.ok(g.points[1]!.y < g.zero && g.points[2]!.y > g.zero); assert.ok(g.zero > 40 && g.zero < 180); assert.equal(g.points[0]!.x, 10); assert.equal(g.points[2]!.x, 290);
});
test("a quiet week stays flat", () => { const g = groundOf(momentsOf([1, 1.001, 1], null), 300, 200, box); assert.ok(Math.abs(g.points[1]!.y - g.zero) < 5); });
test("a finger finds the nearest moment", () => { const g = groundOf(momentsOf([1, 1.1, 0.95], null), 300, 200, box); assert.equal(under(g, 155), 1); assert.equal(under(g, -50), 0); assert.equal(under(g, 900), 2); });
