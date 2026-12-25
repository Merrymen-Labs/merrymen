import assert from "node:assert/strict";
import { test } from "node:test";
import { breathOf, shortOf } from "./air";

test("the lower the window, the shorter the breath, round the fire and on the path", () => {
  for (const where of ["fire", "path"] as const) { const all = [1000, 789, 640].map((h) => breathOf(where, true, h)); assert.deepEqual(all, [...all].sort((a, b) => b - a), where); assert.ok(all.at(-1)! >= 40, "a short sentence still fits in one"); }
});
test("a phone is never measured as a low laptop", () => { for (const h of [390, 568, 664, 844]) assert.equal(shortOf(false, h), 0); assert.equal(breathOf("path", false, 664), 62); });
