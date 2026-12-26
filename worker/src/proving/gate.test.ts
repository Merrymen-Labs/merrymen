/** The gate: what comes through it and what does not (gate.ts). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { askedOn, flip, flipped, flippersBehind, GATE, verdict, type Done } from "./gate";

const trades = (days: number, aDay: number, result: (r: () => number, day: number) => number, others = (r: () => number): number[] => [-0.03, 0.02, -0.05, r() - 0.55]): Done[] => {
  let k = 0;
  const r = () => flip(1, k++), out: Done[] = [];
  for (let day = 0; day < days; day++) for (let i = 0; i < aDay; i++) { const x = result(r, day); out.push({ no: out.length, day, result: x, calc: x, others: others(r) }); }
  return out;
};
const at = (t: Done[], today: number, tries = 6) => verdict({ trades: t, started: 0, today, tries });

test("too young, however good", () => {
  const v = at(trades(20, 6, () => 0.05), 20);
  assert.deepEqual([v.long, v.may, v.days, v.trades], [false, false, 20, 120]);
});
test("a steady gain that the others do not have comes through", () => {
  const v = at(trades(40, 4, (r) => 0.03 + (r() - 0.5) * 0.1), 40);
  assert.deepEqual([v.long, v.luck, v.flips, v.still, v.may], [true, true, true, true, true]);
});
test("a loss does not, and three of the four say so", () => {
  const v = at(trades(60, 5, (r) => -0.03 + (r() - 0.5) * 0.1), 60);
  assert.deepEqual([v.long, v.luck, v.still, v.may], [true, false, false, false]);
});
test("one jackpot is not a way of trading", () => {
  const t = trades(60, 3, () => -0.01);
  t[50]!.result = t[50]!.calc = 40;
  const v = at(t, 60);
  assert.equal(v.still, false);
  assert.equal(v.may, false);
});
test("a good time for everybody is no skill", () => {
  const v = at(trades(60, 5, (r) => 0.03 + (r() - 0.5) * 0.05, (r) => Array.from({ length: 30 }, () => 0.03 + (r() - 0.5) * 0.05)), 60);
  assert.deepEqual([v.luck, v.flips, v.may], [true, false, false]);
});
test("days without a trade count as days, and today does not count yet", () => {
  const t = trades(40, 5, (r) => 0.03 + (r() - 0.5) * 0.1).filter((x) => x.day < 25);
  assert.equal(at(t, 40).days, 40);
  assert.equal(at(t, 24).trades, 24 * 5);
});
test("the more ways were ever entered, the higher the bar", () => {
  const t = trades(40, 3, (r) => 0.012 + (r() - 0.5) * 0.1);
  assert.ok(at(t, 40, 100).low < at(t, 40, 1).low);
});
test("the same purchase always meets the same flippers, whatever else was bought", () => {
  const t = trades(30, 4, (r) => r() - 0.5);
  assert.equal(flippersBehind(t), flippersBehind([...t].reverse()));
  assert.equal(flipped(17, 5, [1, 2, 3, 4, 5]), flipped(17, 5, [1, 2, 3, 4, 5]));
  assert.ok(new Set(Array.from({ length: 200 }, (_, f) => flipped(f, 5, [1, 2, 3, 4, 5]))).size === 5, "each flips for itself");
});
test("a coin is fair", () => {
  const all = Array.from({ length: 20_000 }, (_, k) => flip(4_663, k));
  assert.ok(all.every((x) => x >= 0 && x < 1));
  assert.ok(Math.abs(all.reduce((a, x) => a + x, 0) / all.length - 0.5) < 0.01);
});
test("asked once a week, not on the first day, and its numbers are the ones that were tried on invented gamblers", () => {
  assert.deepEqual([0, 1, 6, 7, 8, 14].map((d) => askedOn(100 + d, 100)), [false, false, false, true, false, true]);
  assert.deepEqual(GATE, { days: 30, trades: 100, sure: 3.09, ahead: 990, everyDays: 7 });
});
