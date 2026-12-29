import assert from "node:assert/strict";
import test from "node:test";
import { layLabels, layMarks, stepOf } from "./places-of-labels";

const box = { line: 24, left: 8, right: 382, top: 100 };
test("no name lies on another, and the first one keeps its place", () => {
  const out = layLabels([{ id: "1", x: 200, y: 220, w: 70 }, { id: "2", x: 230, y: 222, w: 70 }, { id: "3", x: 60, y: 220, w: 70 }], box);
  assert.equal(out[0]!.up, 0); assert.equal(out[1]!.y, 196); assert.equal(out[1]!.up, 26); assert.equal(out[2]!.up, 0);
});
test("a name stays inside the picture, and one without room is left out", () => {
  assert.equal(layLabels([{ id: "1", x: 380, y: 220, w: 70 }], box)[0]!.x, 347);
  assert.deepEqual(layLabels([{ id: "1", x: 200, y: 124, w: 70 }, { id: "2", x: 200, y: 124, w: 70 }], box).map((l) => l.id), ["1"]);
});
test("nought is always written, then the ends", () => {
  const marks = [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10].map((at) => ({ at, x: 195 + at * 16 }));
  assert.deepEqual(layMarks(marks, 60), [-10, -6, 0, 6, 10]); assert.deepEqual(layMarks([{ at: 0, x: 5 }, { at: 2, x: 9 }], 60), [0]);
});
test("the scale is the one that the picture was drawn with", () => {
  const drawn = (step: number) => (at: number) => [1, 2, 3, 4, 5].some((k) => k * step === at);
  for (const s of [0.5, 1, 2, 5, 10]) assert.equal(stepOf(drawn(s)), s); assert.equal(stepOf(() => false), null);
});
