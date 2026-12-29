/** A smooth picture goes before a sharp one, and nothing is given up for a single hiccup. The screens here are made up; no clock runs. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Pace } from "./pace";

/** A screen that calls every `every` ms, in front of somebody whose card needs `cost(level)` ms for a picture. Whatever is not ready in time comes with a later call. */
function look(every: number, secs: number, o: { wide?: boolean; cost?: (level: number, t: number) => number; pace?: Pace } = {}) {
  const p = o.pace ?? new Pace(), wide = !!o.wide, said: [number, string, number][] = []; let t = 1000, last = t, drawn = 0, gaps = 0; const end = t + secs * 1000, seen: number[] = [];
  while (t < end) { const need = o.cost?.(p.level, (t - 1000) / 1000) ?? 4; if (p.due(t, wide)) { const gone = t - last; last = t; drawn++; seen.push(gone); if (drawn > 1) { const a = p.took(gone, wide); if (a !== "same") said.push([+((t - 1000) / 1000).toFixed(1), a, p.level]); if (a === "lost") break; } t += Math.max(1, Math.ceil(need / every - 0.001)) * every; } else t += every; if (gaps++ > 1e6) break; }
  return { p, said, drawn, rate: drawn / secs, seen };
}

test("a phone that keeps up draws every picture and gives up nothing", () => { const r = look(1000 / 60, 20); assert.deepEqual(r.said, []); assert.equal(r.p.level, 0); assert.ok(r.rate > 59); });

test("a phone with a quick screen gets an even sixty, not a hundred and twenty with gaps", () => {
  const r = look(1000 / 120, 20, { cost: () => 7 }); assert.equal(r.p.level, 0); assert.ok(r.rate > 58 && r.rate < 64, `${r.rate}`); const steady = r.seen.slice(60); assert.ok(steady.every((g) => Math.abs(g - 1000 / 60) < 0.1), "the pictures do not come evenly"); assert.deepEqual(r.said, []);
  assert.ok(look(1000 / 90, 10, { cost: () => 6 }).rate > 85, "ninety is no multiple of anything useful and stays");
});

test("a quick screen on a table gets all its pictures as long as they come in time, and half of them before anything gets softer", () => {
  const good = look(1000 / 120, 20, { wide: true, cost: () => 6 }); assert.deepEqual(good.said, []); assert.ok(good.rate > 118);
  let n = 0; const tight = look(1000 / 120, 20, { wide: true, cost: () => (n++ % 3 ? 6 : 11) }); assert.equal(tight.p.level, 0, "it got softer although every second picture was enough"); assert.ok(tight.p.half); assert.equal(tight.said.length, 1); assert.ok(tight.said[0]![0] < 4); assert.ok(tight.seen.slice(-200).every((g) => Math.abs(g - 1000 / 60) < 0.1));
});

test("where every other picture is lost it gets a little softer within three seconds, and then it is smooth", () => {
  const r = look(1000 / 60, 12, { cost: (level) => [20, 15, 10, 8][level]! }); assert.deepEqual(r.said.map((q) => q[2]), [1]); assert.ok(r.said[0]![0] < 3, `only after ${r.said[0]![0]} s`); assert.ok(r.seen.slice(-200).every((g) => g < 17));
});

test("one long wait, or a page that is put together, changes nothing", () => {
  const p = new Pace(); let t = 0; for (let i = 0; i < 600; i++) { t += i % 100 === 50 ? 400 : i % 100 > 50 && i % 100 < 60 ? 50 : 1000 / 60; if (p.due(t, false)) assert.equal(p.took(i % 100 === 50 ? 400 : i % 100 > 50 && i % 100 < 60 ? 50 : 1000 / 60, false), "same"); } assert.equal(p.level, 0);
});

test("what was given up for a hard moment comes back, but nobody is sent up and down all evening", () => {
  const p = new Pace(), hard = (from: number, to: number) => (level: number, t: number) => (t > from && t < to ? 34 - level * 2 : 5); look(1000 / 60, 40, { pace: p, cost: hard(1, 4) }); assert.equal(p.level, 0, "the sharpness never came back");
  let ups = 0, was = p.level; for (let i = 0; i < 8; i++) { look(1000 / 60, 24, { pace: p, cost: hard(1, 3.5) }); if (p.level < was) ups++; was = p.level; } assert.ok(p.level >= 1, "it goes up and down for ever"); void ups;
});

test("only when the coarsest is still a row of single pictures does it say so", () => {
  const poor = look(1000 / 60, 30, { cost: () => 90 }); assert.equal(poor.said.at(-1)![1], "lost"); assert.ok(poor.said.at(-1)![0] > 5 && poor.said.at(-1)![0] < 12, `${poor.said.at(-1)![0]} s`);
  const so = look(1000 / 60, 60, { cost: (level) => 48 - level * 5 }); assert.equal(so.p.level, 3); assert.ok(!so.said.some((q) => q[1] === "lost"), "thirty a second is still a living picture");
});

test("where softer is not sooner, as on a phone that saves its battery, it is sharp again and stays so", () => {
  const r = look(1000 / 60, 60, { cost: () => 30 }); assert.deepEqual(r.said.map((q) => q[2]), [1, 2, 3, 0]); assert.ok(r.said.at(-1)![0] < 6, `it tried for ${r.said.at(-1)![0]} s`); assert.equal(r.p.level, 0);
});
