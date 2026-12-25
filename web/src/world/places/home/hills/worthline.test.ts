import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seenIn, standsAt, stepAt, stepBy, walkOf, type Seen } from "./worthline";

const M = 60_000, T0 = Date.UTC(2026, 11, 23, 10), rows = (n: number, f: (i: number) => number, every = 4): Seen[] => Array.from({ length: n }, (_, i) => ({ t: T0 + i * every * M, v: f(i) }));

describe("what it was all worth, as a way to walk", () => {
  it("reads only rows with a figure and a time, oldest first, one for a moment", () => {
    assert.deepEqual(seenIn({ equity: [{ at: "2026-12-23 10:04:00", equity_usdg: 6 }, { at: "2026-12-23 10:00:00", equity_usdg: "5" }, { at: "2026-12-23 10:04:00", equity_usdg: 7 }, { at: "x", equity_usdg: 1 }, { at: "2026-12-23 10:08:00", equity_usdg: null }, null] }), [{ t: T0, v: 5 }, { t: T0 + 4 * M, v: 7 }]);
    assert.deepEqual(seenIn(null), []); assert.deepEqual(seenIn({}), []);
  });
  it("needs two rows", () => { assert.equal(walkOf([], 60), null); assert.equal(walkOf(rows(1, () => 5), 60), null); assert.equal(walkOf(rows(2, () => 5), 60)!.line.length, 2); });
  it("every step is a row of the books with its own time, and both ends, the highest and the lowest are among them", () => {
    const seen = rows(900, (i) => 20 + 3 * Math.sin(i / 37) + (i === 411 ? 9 : 0) - (i === 412 ? 9 : 0)), w = walkOf(seen, 61)!; assert.equal(w.line.length, 61);
    for (const p of w.line) assert.ok(p && seen.includes(p)); assert.equal(w.line[0], seen[0]); assert.equal(w.line.at(-1), seen.at(-1));
    assert.ok(w.line.includes(w.high)); assert.equal(w.high, seen[411]); assert.ok(w.low === seen[412]); assert.equal(w.flat, false);
    for (let i = 1; i < w.line.length; i++) assert.ok(w.line[i]!.t >= w.line[i - 1]!.t, "time only goes on");
  });
  it("leaves a hole where nothing was written, and none where a row came a little late", () => {
    const seen = [...rows(100, () => 20), ...rows(100, () => 25).map((p) => ({ ...p, t: p.t + 20 * 60 * M }))], w = walkOf(seen, 61)!; assert.ok(w.line.filter((p) => !p).length > 20); assert.ok(w.line[0] && w.line.at(-1));
    const late = rows(60, (i) => 20 + i / 10).map((p, i) => ({ ...p, t: p.t + (i % 7 === 3 ? 3 * M : 0) })); assert.ok(walkOf(late, 61)!.line.every(Boolean));
    assert.ok(walkOf(rows(8, () => 20), 61)!.line.every(Boolean), "few rows, far apart, are not holes");
  });
  it("lies flat when next to nothing happened, so a cent is not a mountain", () => { assert.equal(walkOf(rows(50, (i) => 20 + (i % 2) * 0.01), 61)!.flat, true); assert.equal(walkOf(rows(50, () => 0), 61)!.flat, true); assert.equal(walkOf(rows(50, (i) => 20 + i / 10), 61)!.flat, false); });
  it("a finger over a hole finds the nearer side, and the arrow keys jump it", () => {
    const p = (v: number) => ({ t: v, v }), line = [p(1), p(2), null, null, null, p(6), p(7)];
    assert.deepEqual([0, 0.4, 0.6, 1, -3, 9].map((at) => stepAt(line, at)), [0, 1, 5, 6, 0, 6]);
    assert.equal(stepBy(line, 1, 1), 5); assert.equal(stepBy(line, 5, -1), 1); assert.equal(stepBy(line, 6, 1), 6); assert.equal(stepBy(line, 0, 10), 6); assert.equal(stepAt([null, null], 0.5), -1);
  });
  it("a flag has ground under it, or it is not planted", () => {
    const a = { t: 10, v: 1 }, b = { t: 20, v: 2 }, c = { t: 50, v: 3 }, d = { t: 60, v: 3 }, line = [a, b, null, null, c, d];
    assert.ok(standsAt(line, 15)); assert.equal(standsAt(line, 30), false); assert.equal(standsAt(line, 49), false); assert.ok(standsAt(line, 55)); assert.ok(standsAt(line, 61), "a minute newer than the last row"); assert.ok(standsAt(line, 20), "on the last row before the hole");
  });
});
