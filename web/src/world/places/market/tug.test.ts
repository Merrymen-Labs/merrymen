import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { drag, grab, type Tug } from "./tug";

const go = (...way: [number, number][]): Tug => way.reduce((t, [x, y]) => drag(t, x, y), grab(300, 400));

describe("a line that is pulled", () => {
  it("does not move before a finger says what it wants", () => { const t = go([296, 402], [293, 404]); assert.equal(t.on, null); assert.equal(t.x, 0); assert.equal(t.far, false); });
  it("is left alone by a finger that scrolls, also when it goes left afterwards", () => { const t = go([298, 380], [120, 376]); assert.equal(t.on, false); assert.equal(t.x, 0); assert.equal(t.far, false); });
  it("is left alone by a slanting finger and by one that goes right", () => { assert.equal(go([288, 390], [100, 390]).on, false); assert.equal(go([320, 400], [60, 400]).on, false); });
  it("goes along to the left, heavier and heavier, and never as far as the finger", () => {
    const a = go([260, 400]).x, b = go([260, 400], [220, 400]).x, c = go([260, 400], [180, 400]).x; assert.ok(a < 0 && b < a && c < b); assert.ok(a - b > b - c); assert.ok(c > -120); assert.ok(go([280, 400], [-900, 400]).x >= -132);
  });
  it("means it only past the point, and a finger that comes back has not asked", () => {
    assert.equal(go([260, 400], [220, 400]).far, false); assert.equal(go([260, 400], [210, 400]).far, true);
    assert.equal(go([260, 400], [210, 400], [230, 400]).far, true); assert.equal(go([260, 400], [210, 400], [240, 400]).far, false); assert.equal(go([260, 400], [210, 400], [340, 400]).far, false); assert.equal(go([260, 400], [210, 400], [340, 400]).x, 0);
  });
});
