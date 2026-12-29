/** WHAT MAY BE SAID ABOUT MONEY THAT WAS SENT. A rise is called a deposit only where nothing else can have moved the number. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { arrivalOf } from "@/lib/deposit-arrival";
import { readOwnerFeed } from "../../logic/owner-feed";
import { ANY, cameOf, isStraight, movedByTrade, sureOf } from "./came";
import { bought, DAY, FEED, NOW } from "./stand-in";
import { firstOf } from "./wait";

const watch = { baseline: 11_400_000n, minOut: ANY, openedAt: NOW - 60_000 }, relay = { ...watch, minOut: 24_600_000n };
const at = (units: bigint | null, w = watch, more: Partial<Parameters<typeof cameOf>[0]> = {}, now = NOW) => cameOf({ arrival: arrivalOf(w, units, now), watch: w, traded: false, sure: true, booked: null, ...more });
const feed = (trades: unknown[], more = {}) => readOwnerFeed({ ...FEED, trades, ...more } as never);

describe("what came", () => {
  it("is exact where nothing else moved the cash", () => { assert.deepEqual(at(36_200_000n), { kind: "in", usd: 24.8 }); assert.deepEqual(at(36_200_000n, relay), { kind: "in", usd: 24.8 }); });
  it("is only a rise once a trade landed meanwhile", () => assert.deepEqual(at(36_200_000n, watch, { traded: true }), { kind: "rose", usd: 24.8 }));
  it("is looked at twice before it is said, because a sale is in the books a little later than on the chain", () => assert.deepEqual(at(16_400_000n, watch, { sure: false }), { kind: "maybe", usd: 5 }));
  it("less than Relay promised is said to be less", () => assert.deepEqual(at(16_400_000n, relay), { kind: "part", usd: 5 }));
  it("a read that failed is neither nothing nor an arrival", () => { assert.deepEqual(at(null), { kind: "unread" }); assert.deepEqual(at(36_200_000n, { ...watch, baseline: null as never }), { kind: "blind", usd: 36.2 }); assert.deepEqual(at(null, { ...watch, baseline: null as never }), { kind: "blind", usd: null }); });
  it("nothing yet is waiting, and after a quarter of an hour a place to look", () => { assert.deepEqual(at(11_400_000n), { kind: "waiting" }); assert.deepEqual(at(11_400_000n, watch, {}, NOW + 20 * 60_000), { kind: "late", traded: false }); assert.deepEqual(at(9_000_000n, watch, {}), { kind: "waiting" }, "a buy meanwhile is no loss of the deposit"); });
  it("what the books counted as put in is exact and goes first", () => {
    const booked = { usd: 24.8, way: "in" as const, atMs: NOW }; assert.deepEqual(at(31_200_000n, watch, { traded: true, booked }), { kind: "in", usd: 24.8 });
    assert.deepEqual(at(11_400_000n, watch, { booked: { ...booked, atMs: NOW - DAY } }), { kind: "waiting" }, "an older deposit is not this one"); assert.deepEqual(at(11_400_000n, watch, { booked: { ...booked, way: "out" } }), { kind: "waiting" });
    assert.deepEqual(at(11_400_000n, relay, { booked: { ...booked, usd: 5 } }), { kind: "waiting" }, "less than was promised is another one");
  });
  it("only the address by hand takes any amount", () => { assert.ok(isStraight(watch)); assert.ok(!isStraight(relay)); });
});
describe("could a trade have moved it?", () => {
  const live = { exists: true, mode: "live", opsToday: 3 } as never;
  it("yes, when one landed since", () => { assert.ok(movedByTrade(feed([bought(1, 5, 30_000)]), live, NOW - 60_000)); assert.ok(!movedByTrade(feed([bought(1, 5, DAY)]), live, NOW - 60_000)); assert.ok(!movedByTrade(feed([bought(1, 5, 30_000, "reverted")]), live, NOW - 60_000)); });
  it("yes, when nobody can tell", () => { assert.ok(movedByTrade(null, live, NOW)); assert.ok(movedByTrade(null, null, NOW)); });
  it("no, when no order was counted or it only practises", () => { assert.ok(!movedByTrade(null, { exists: true, mode: "live", opsToday: 0 } as never, NOW)); assert.ok(!movedByTrade(null, { exists: true, mode: "paper", opsToday: null } as never, NOW)); });
  it("one look is enough where nothing was ever bought, and two are needed where something could be sold", () => {
    assert.ok(sureOf({ landed: 0, roseAt: NOW, feedAt: null })); assert.ok(!sureOf({ landed: 4, roseAt: NOW, feedAt: NOW + 400 })); assert.ok(sureOf({ landed: 4, roseAt: NOW, feedAt: NOW + 15_000 })); assert.ok(!sureOf({ landed: null, roseAt: NOW, feedAt: null })); assert.ok(!sureOf({ landed: 4, roseAt: null, feedAt: NOW }));
  });
});
describe("what money cannot mend is said before an address", () => {
  it("held, not opened, sells only, no executor, real trading off, a check", () => { for (const k of ["held", "not-open", "no-executor", "switched-off", "check"] as const) assert.deepEqual(firstOf(k, null), { kind: "wait", why: k }); assert.deepEqual(firstOf("quiet", "sells-only"), { kind: "wait", why: "sells-only" }); });
  it("a permission that has to be renewed", () => { for (const k of ["ended", "old", "chain", "wide"] as const) assert.equal(firstOf(k, null)?.kind, "stand"); });
  it("what is only worth knowing stops nobody", () => { for (const k of ["picked", "picked-late", "silent"] as const) assert.deepEqual(firstOf(k, null), { kind: "line", why: k }); });
  it("and where money is all that is missing, nothing is said before it", () => { for (const k of ["no-money", "no-fee", "bought", "quiet", "never", "no-trades"] as const) assert.equal(firstOf(k, null), null, k); });
});
