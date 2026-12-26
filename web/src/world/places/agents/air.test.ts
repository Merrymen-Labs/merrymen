import assert from "node:assert/strict";
import { test } from "node:test";
import { breathOf, brow, shortOf } from "./air";

test("the lower the window, the shorter the breath, round the fire and on the path", () => {
  for (const where of ["fire", "path"] as const) { const all = [1000, 789, 640].map((h) => breathOf(where, true, h)); assert.deepEqual(all, [...all].sort((a, b) => b - a), where); assert.ok(all.at(-1)! >= 40, "a short sentence still fits in one"); }
});
test("a phone is never measured as a low laptop", () => { for (const h of [390, 568, 664, 844]) assert.equal(shortOf(false, h), 0); assert.ok(breathOf("path", false, 844) > breathOf("path", false, 664)); });
test("where the hill begins leaves room for a head and a paper above it, and never takes more than two thirds of a phone", () => { for (const h of [640, 664, 740, 800, 844, 932]) { assert.ok(brow(h) >= 402, `${h}`); assert.ok(brow(h) / h < 0.64, `${h}`); } });
