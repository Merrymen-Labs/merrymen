import assert from "node:assert/strict";
import test from "node:test";
import { readRecord, wayOf, type Rec } from "./record-read";

const acc = (worth: unknown, start = 1000) => ({ start, worth, fall: 0.012, trades: 12, cost: 0.41, funding: -0.02 }), HASH = "ab12".repeat(16);
const rec = (o: Record<string, unknown> = {}) => ({ key: "patient", number: 1, since: "2026-12-28T06:00:00.000Z", at: "2026-12-30T06:00:00.000Z", accounts: { big: acc(1003.2), small: acc(301, 300), spy: acc(1001), btc: acc(990.4) }, rest: 0.0003, rounds: 40, missed: 1, jumps: 0, dead: null, holds: [{ name: "BTC", side: "short", usd: 20 }, { name: "SPY", side: "long", usd: 120.5 }], curve: [{ at: "2026-12-29T06:00:00.000Z", big: 1001, spy: 1000.5, btc: 995 }, { at: "2026-12-30T06:00:00.000Z", big: 1003.2, spy: 1001, btc: 990.4 }], rules: "0123456789abcdef", last: { n: 214, hash: HASH }, ...o });
const on = (...records: unknown[]) => ({ on: true, at: "2026-12-30T06:00:00.000Z", records }), book = (raw: unknown): Rec[] => { const r = readRecord(raw); assert.equal(r.state, "on"); return r.state === "on" ? r.book.records : []; };

test("off is off, and whatever is no answer is unread, never empty", () => {
  assert.deepEqual(readRecord({ on: false }), { state: "off" }); for (const x of [null, {}, "", { error: "unread" }, { on: true }, on({ key: "other" }), on({ key: "patient", number: 1, accounts: {} })]) assert.equal(readRecord(x).state, "unread", JSON.stringify(x)); assert.deepEqual(book(on()), []);
});
test("a figure that is none stays unknown and never becomes nought", () => {
  const [r] = book(on(rec({ accounts: { big: { start: 1000 }, spy: null }, rest: "1", rounds: -1, missed: null, holds: [{ name: "SPY", side: "up", usd: 1 }], rules: "<b>", last: { n: 3 } })));
  assert.deepEqual(r!.big, { start: 1000, worth: null, fall: null, trades: null, cost: null, funding: null }); assert.deepEqual([r!.small, r!.spy, r!.btc, r!.rest, r!.rounds, r!.missed, r!.holds, r!.rules, r!.last], Array(9).fill(null)); assert.equal(book(on(rec({ holds: [] })))[0]!.holds!.length, 0);
});
test("its days begin with what it began with, in their order, and what it holds stands by size", () => {
  const [r] = book(on(rec({ curve: [...rec().curve].reverse() }))); assert.deepEqual(r!.curve.map((p) => [p.big, p.spy, p.btc]), [[1000, 1000, 1000], [1001, 1000.5, 995], [1003.2, 1001, 990.4]]); assert.deepEqual(r!.holds!.map((h) => h.name), ["SPY", "BTC"]); assert.equal(r!.big.funding, -0.02);
});
test("a record that ended stays, and one that a newer number took over from says which", () => {
  const all = book(on(rec({ number: 1 }), rec({ key: "day", dead: { why: "fall", at: "2026-12-29T00:00:00.000Z" } }), rec({ number: 2 }), rec({ number: 2 })));
  assert.deepEqual(all.map((r) => [r.id, r.next, r.dead?.why ?? null]), [["patient.2", null, null], ["patient.1", 2, null], ["day.1", null, "fall"]]); assert.equal(book(on(rec({ dead: { why: "?", at: "?" } })))[0]!.dead!.why, null);
});
test("how much of the time it needs is over: next to nothing at first, all of it after 40 months, 6 and 18 years, and a dead one stands still", () => {
  const of = (o: Record<string, unknown>, now: string) => wayOf(book(on(rec(o)))[0]!, Date.parse(now))!; const first = of({}, "2026-12-30T07:00:00Z"); assert.equal(first.day, 3); assert.ok(first.done < 0.002);
  assert.ok(of({}, "2030-04-20T00:00:00Z").done < 1); assert.equal(of({}, "2030-05-01T00:00:00Z").done, 1); assert.ok(of({ key: "results" }, "2032-12-20T00:00:00Z").done < 1); assert.equal(of({ key: "results" }, "2032-12-30T00:00:00Z").done, 1); assert.ok(of({ key: "day" }, "2044-12-20T00:00:00Z").done < 1);
  assert.equal(of({ dead: { why: "fall", at: "2026-12-29T07:00:00.000Z" } }, "2040-01-01T00:00:00Z").day, 2); assert.equal(wayOf(book(on(rec({ since: "?" })))[0]!, 0), null);
});
