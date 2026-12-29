/** What the page is told of the proving ground (answer.ts). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { provingAnswer } from "./answer";
import type { DayRow } from "./book";
import { RULES, wayId } from "./rules";

const DAY = 20_800, NOW = DAY * 86_400 + 3_600;
const row = (way: string, day: number, over: Partial<DayRow> = {}): DayRow => ({ way, day, trades: 3, open: 1, stake: 25, dollars: 100 - (day - DAY) / 10, middle: -0.02, ahead: 480, low: 80, mid: 95, high: 120, gate: null, ...over });
const newest = { at: NOW - 200, choice: 134 };

test("off: no tables, no rows, or nobody at work for two days", () => {
  const days = [row(wayId(RULES[0]!), DAY)];
  for (const [read, now] of [[null, NOW], [{ days: [], newest }, NOW], [{ days, newest: null }, NOW], [{ days, newest }, NOW + 2 * 86_400]] as const) assert.deepEqual(provingAnswer(read as never, now), { on: false });
  assert.equal(provingAnswer({ days, newest }, NOW).on, true);
});
test("every way in its order, buying nothing last, and the numbers as they stand", () => {
  const days = [...RULES].reverse().flatMap((r) => [row(wayId(r), DAY - 2), row(wayId(r), DAY - 1), row(wayId(r), DAY)]), a = provingAnswer({ days, newest }, NOW);
  assert.ok(a.on);
  assert.deepEqual(a.ways.map((w) => w.key), ["trencher", "trencher-thrift", "sharp-fall", "learner", "coin-flip", "nothing"]);
  assert.deepEqual([a.at, a.coins, a.start, a.flippers, a.gate], [NOW - 200, 134, 100, 1_000, { days: 30, trades: 100, ahead: 990, sure: 99.9, every: 7 }]);
  const w = a.ways[0]!, none = a.ways[5]!;
  assert.deepEqual([w.days, w.trades, w.open, w.dollars, w.middle, w.ahead, w.gate], [2, 3, 1, 100, -0.02, 480, null]);
  assert.deepEqual(w.curve.at(-1), { day: new Date(DAY * 86_400_000).toISOString().slice(0, 10), way: 100, low: 80, mid: 95, high: 120 });
  assert.deepEqual([none.dollars, none.ahead, none.gate, none.curve.length, none.curve[0]!.mid], [100, null, null, 3, null]);
});
test("a long curve is drawn with sixty points, the last day always among them", () => {
  const way = wayId(RULES[2]!), days = Array.from({ length: 200 }, (_, k) => row(way, DAY - 199 + k)), a = provingAnswer({ days, newest }, NOW);
  assert.ok(a.on);
  const { curve, days: age } = a.ways[0]!;
  assert.ok(curve.length <= 60 && curve.length >= 40);
  assert.equal(curve.at(-1)!.day, new Date(DAY * 86_400_000).toISOString().slice(0, 10));
  assert.equal(age, 199);
});
test("a rule that was changed is another way under the same name: the one that is at work is shown, from its own first day", () => {
  const mine = wayId(RULES[0]!), old = "trencher.0123456789", days = [row(old, DAY - 9), row(old, DAY - 1, { dollars: 12 }), row(mine, DAY - 1), row(mine, DAY, { dollars: 101 })], a = provingAnswer({ days, newest }, NOW);
  assert.ok(a.on);
  assert.deepEqual([a.ways[0]!.dollars, a.ways[0]!.days], [101, 1]);
});
test("two that began on one day: the one that is written down now is shown, whichever name sorts first", () => {
  const mine = wayId(RULES[0]!);
  for (const other of ["trencher.0000000000", "trencher.ffffffffff"]) for (const days of [[row(other, DAY, { dollars: 12 }), row(mine, DAY, { dollars: 101 })], [row(mine, DAY, { dollars: 101 }), row(other, DAY, { dollars: 12 })]]) {
    const a = provingAnswer({ days, newest }, NOW);
    assert.ok(a.on);
    assert.equal(a.ways[0]!.dollars, 101, other);
  }
  // Whoever answers may be older than what is at work: then the one that is at work is shown all the same.
  const a = provingAnswer({ days: [row(mine, DAY - 1), row("trencher.0000000000", DAY, { dollars: 12 })], newest }, NOW);
  assert.ok(a.on);
  assert.equal(a.ways[0]!.dollars, 12);
});
test("the gate's last word stays until it is asked again", () => {
  const way = wayId(RULES[0]!), said = { asked: "2026-12-01", may: false } as never, a = provingAnswer({ days: [row(way, DAY - 1, { gate: said }), row(way, DAY)], newest }, NOW);
  assert.ok(a.on);
  assert.equal(a.ways[0]!.gate, said);
});
