/**
 * WHAT THE YARD'S ANSWER IS READ AS, by itself. The four questions stand in the order in which they are asked, the arrow
 * falls before the first one that does not hold, and each of them has a sentence of its own. What nobody told stays unread.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dayMs, readYard, standOf, through, type Way, type Yard } from "./yard-read";

type Bag = Record<string, unknown>;
const HOLDS = { asked: "2026-12-15", may: true, long: { ok: true, days: 111, trades: 118 }, luck: { ok: true, low: 0.004 }, flips: { ok: true, ahead: 995 }, rest: { ok: true, dollars: 12.5 } };
const way = (over: Bag = {}) => ({ key: "learner", since: "2026-09-01", days: 111, trades: 118, open: 0, stake: 25, dollars: 138.02, middle: 0.06, ahead: 995, gate: HOLDS, curve: [], ...over });
const answer = (ways: unknown[], over: Bag = {}) => ({ on: true, at: 1797811200, since: "2026-09-01", start: 100, flippers: 1000, coins: 73, gate: { days: 30, trades: 100, ahead: 990, sure: 99.9, every: 7 }, ways, ...over });
const read = (ways: unknown[], over: Bag = {}): Yard => { const r = readYard(answer(ways, over)); assert.equal(r.state, "on"); return (r as { yard: Yard }).yard; };
const one = (over: Bag = {}): [Way, Yard] => { const y = read([way(over)]); return [y.ways[0]!, y]; };
const fails = (over: Bag) => ({ gate: { ...HOLDS, may: false, ...over } });

test("off is off, and whatever is no answer is unread: neither is a yard", () => {
  assert.equal(readYard({ on: false }).state, "off");
  for (const x of [null, undefined, "", 7, [], {}, { on: "true" }, { on: true }, answer([]), answer([way()], { start: 0 }), answer([way()], { start: "100" }), answer([way()], { ways: null }), answer([{ key: "somebody-new" }])]) assert.equal(readYard(x).state, "unread", JSON.stringify(x) ?? "undefined");
});
test("a figure that is none is never nought", () => {
  const [w, y] = one({ days: null, trades: "118", open: undefined, stake: NaN, dollars: null, ahead: -3, gate: null }); assert.deepEqual([w.days, w.trades, w.open, w.stake, w.dollars, w.ahead, w.asked], [null, null, null, null, null, null, null]);
  const none = read([way()], { flippers: null, coins: undefined, at: null, gate: null }); assert.deepEqual([none.flippers, none.coins, none.at, none.need], [null, null, null, { days: null, trades: null, ahead: null, sure: null, every: null }]); assert.equal(y.at, 1797811200000);
});
test("the best stands first, whoever has no figure last, and nobody twice or without a name", () => {
  const y = read([way({ key: "trencher", dollars: 2.36 }), way({ key: "coin-flip", dollars: null }), way({ key: "learner", dollars: 174.21 }), way({ key: "learner", dollars: 9999 }), way({ key: "somebody-new" }), way({ key: "nothing", dollars: 100 }), way({ key: "sharp-fall", dollars: 138.02 })]);
  assert.deepEqual(y.ways.map((w) => [w.key, w.dollars]), [["learner", 174.21], ["sharp-fall", 138.02], ["trencher", 2.36], ["coin-flip", null]]);
});
test("its days begin where everybody began, in their order, and half a mist is none", () => {
  const [w] = one({ curve: [{ day: "2026-09-04", way: 90, low: 80, mid: 85, high: 88 }, { day: "2026-09-02", way: 86.26, low: 86.29, mid: 87.03, high: 87.9 }, { day: "2026-09-04", way: 1, low: 1, mid: 1, high: 1 }, { day: "2026-02-31", way: 50 }, { day: "2026-09-06", way: 91, low: 80, mid: null, high: 88 }, { day: "2026-09-08", way: null, low: 1, mid: 2, high: 3 }, { day: "2026-09-10", way: 92, low: 9, mid: 5, high: 1 }] });
  assert.deepEqual(w.curve.map((c) => [new Date(c.at).toISOString().slice(0, 10), c.way, c.flips && [c.flips.low, c.flips.mid, c.flips.high]]), [["2026-09-01", 100, [100, 100, 100]], ["2026-09-02", 86.26, [86.29, 87.03, 87.9]], ["2026-09-04", 90, [80, 85, 88]], ["2026-09-06", 91, null], ["2026-09-10", 92, null]]);
  assert.equal(dayMs("2026-12-21"), Date.UTC(2026, 11, 21, 12)); for (const x of ["2026-13-01", "21.12.2026", 1797811200, null]) assert.equal(dayMs(x), null);
});

test("each of the four questions, failing alone, has a sentence of its own", () => {
  const said = (over: Bag) => { const [w, y] = one(over); return standOf(w, y); };
  assert.deepEqual(said(fails({ long: { ok: false, days: 111, trades: 93 } })), { key: "sTrades", n: 93, of: 100 });
  assert.deepEqual(said(fails({ long: { ok: false, days: 12, trades: 118 } })), { key: "sDays", n: 12, of: 30 });
  assert.deepEqual(said(fails({ long: { ok: false, days: 12, trades: 9 } })), { key: "sBoth", days: 30, trades: 100 });
  assert.deepEqual(said(fails({ luck: { ok: false } })), { key: "sLuck" });
  assert.deepEqual(said(fails({ flips: { ok: false, ahead: 931 } })), { key: "sAhead", n: 931, need: 990, of: 1000 });
  assert.deepEqual(said(fails({ rest: { ok: false, dollars: -1.16 } })), { key: "sRest", usd: 1.16 });
  assert.deepEqual(said(fails({ rest: { ok: false, dollars: 0 } })), { key: "sRestGone" });
});
test("the arrow falls before the first that does not hold, whatever the ones behind it do", () => {
  const at = (over: Bag) => through(one(fails(over))[0].asked!); assert.deepEqual([at({}), at({ long: { ok: false } }), at({ luck: { ok: false } }), at({ flips: { ok: false } }), at({ rest: { ok: false } }), at({ luck: { ok: false }, flips: { ok: false } }), at({ luck: {} })], [4, 0, 1, 2, 3, 1, 1]);
});
test("whoever has less than at the start is told that, not that a few trades are missing", () => {
  const [w, y] = one({ dollars: 2.36, ...fails({ long: { ok: false, days: 111, trades: 78 } }) }); assert.deepEqual(standOf(w, y), { key: "sLost" });
  const [flat, z] = one({ dollars: 100, ...fails({ luck: { ok: false } }) }); assert.deepEqual(standOf(flat, z), { key: "sFlat" }, "there is no gain that could be luck");
});
test("only four that hold, and the word of the yard itself, may ask for real money", () => {
  const key = (over: Bag) => { const [w, y] = one(over); return [standOf(w, y).key, w.asked?.may ?? null]; };
  assert.deepEqual(key({}), ["sMay", true]); assert.deepEqual(key({ gate: { ...HOLDS, may: false } }), ["sAgain", false]); assert.deepEqual(key({ gate: { ...HOLDS, rest: { ok: null, dollars: null } } }), ["sUnread", false]);
  assert.deepEqual(key({ gate: { ...HOLDS, luck: { ok: "true" } } }), ["sUnread", false], "a word is no yes"); assert.deepEqual(key({ gate: { ...HOLDS, long: { ok: false, days: 111, trades: 93 } } }), ["sTrades", false]); assert.deepEqual(key({ dollars: 99.99 }), ["sLost", true]); assert.deepEqual(key({ gate: null }), ["sNew", null]);
});
