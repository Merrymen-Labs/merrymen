import assert from "node:assert/strict";
import test from "node:test";
import { cupsAt, dip, knotAt, KNOTS, SAG } from "./string";

const still = { tight: 0, pluck: 0, t: 0, heard: false };
test("it hangs lowest in the middle, and not at all when it is tight", () => { assert.equal(dip(0.5, still), SAG); assert.equal(dip(0, still), 0); assert.equal(dip(0.5, { ...still, tight: 1 }), 0); });
test("words run from the one who speaks to the one who listens", () => {
  const top = (t: number) => { let best = 0, at = -1; for (let s = 0.08; s < 0.93; s += 0.004) { const d = dip(s, { tight: 1, pluck: 0, t, heard: true }); if (d < best) { best = d; at = s; } } return at; };
  const a = top(0.5), b = top(0.9); assert.ok(a > 0 && b > 0 && b < a, `${a} then ${b}`);
});
test("the ends stay where the cups are", () => { for (const t of [0, 0.3, 1.1, 2]) { assert.ok(Math.abs(dip(0, { tight: 1, pluck: 6, t, heard: true })) < 1e-9); assert.ok(Math.abs(dip(1, { tight: 1, pluck: 6, t, heard: true })) < 1e-6); } assert.ok(cupsAt(346, 1).y < cupsAt(346, 0).y); });
test("there is one knot for each that can be listened to", () => { const all = Array.from({ length: KNOTS }, (_, i) => knotAt(i)); assert.ok(all.every((k, i) => k > 0 && k < 1 && (i === 0 || k > all[i - 1]!))); });
