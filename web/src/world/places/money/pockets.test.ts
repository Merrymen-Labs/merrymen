import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { beltOf, ethText, pocketsOf, wallOf } from "./pockets";
import { whoOf } from "./who";

const E = 10n ** 18n;
describe("ETH, as somebody reads it", () => {
  it("is cut and never rounded up, and a crumb is not a nought", () => {
    for (const [wei, words] of [[null, "–"], [0n, "0"], [1_200_000_000_000_000n, "0.0012"], [E, "1"], [E + E / 2n, "1.5"], [1_999_990_000_000_000_000n, "1.9999"], [123_456_789_000_000n, "0.00012"], [1n, "<0.00000001"], [12_345n * E, "12,345"]] as const) assert.equal(ethText(wei), words, String(wei));
  });
});

describe("the two pockets", () => {
  it("a pocket nobody read is null, whatever the other one says", () => {
    assert.deepEqual(pocketsOf(null), { dollars: null, wei: null });
    assert.deepEqual(pocketsOf({ balances: { ethWei: null, cashUsdg: "0", vaultUsdg: null } } as never), { dollars: 0, wei: null });
    assert.deepEqual(pocketsOf({ balances: { ethWei: "7", cashUsdg: "x", vaultUsdg: "0" } } as never), { dollars: null, wei: 7n });
  });
});

describe("the belt", () => {
  it("takes the server's own sum before a list that may be short", () => {
    assert.deepEqual(beltOf(50, { spentUsdg: 15, pendingUsdg: 10, dayEasesAt: 100 }, { usdg: 5, atLeast: true }), { limit: 50, used: 15, atLeast: false, coming: 10, end: false, easesMs: 100_000, share: 0.3 });
    const b = beltOf(50, { spentUsdg: null, pendingUsdg: null, dayEasesAt: null }, { usdg: 5, atLeast: true }); assert.deepEqual([b.used, b.atLeast, b.easesMs], [5, true, null]);
  });
  it("what is on its way is held against the day too, as the worker holds it", () => assert.equal(beltOf(50, { spentUsdg: 45, pendingUsdg: 5 }, null).end, true));
  it("draws nothing it does not know", () => {
    for (const b of [beltOf(null, { spentUsdg: 5 }, null), beltOf(50, null, null), beltOf(0, { spentUsdg: 5 }, null), beltOf(NaN, { spentUsdg: 5 }, null)]) assert.equal(b.share, null);
    assert.equal(beltOf(50, null, null).end, false, "unread is not used up");
  });
});

describe("the wall", () => {
  const g = (o: object) => wallOf({ grant: o } as never, 1_000_000);
  it("ends at the second the permission ends", () => { assert.equal(g({ caps: { perTradeUsdg: 10 }, expiresAt: 1000 }).ended, true); assert.equal(g({ caps: { perTradeUsdg: 10 }, expiresAt: 1001 }).ended, false); });
  it("a permission that says nothing says nothing here", () => assert.deepEqual(g({}), { each: null, untilMs: null, ended: false }));
});

describe("who stands before the chest", () => {
  const s = (o: object) => whoOf({ account: { session: { hosted: true, address: "0x1" }, status: { exists: false } }, accountFailed: false, recovery: null, ownerChecking: false, stoppedAgent: null, owner: { kind: "none" }, ...o } as never);
  it("an outage is not a newcomer and a first moment is not an outage", () => { assert.equal(s({ account: null }), "reading"); assert.equal(s({ account: null, accountFailed: true }), "unread"); assert.equal(s({ ownerChecking: true }), "reading"); });
  it("each in its order", () => {
    assert.equal(s({}), "none"); assert.equal(s({ owner: { kind: "perps-only" } }), "perps"); assert.equal(s({ stoppedAgent: {} }), "stopped"); assert.equal(s({ recovery: {}, stoppedAgent: {} }), "check");
    assert.equal(s({ account: { session: { hosted: true, address: null }, status: { exists: false } } }), "out"); assert.equal(s({ account: { session: { hosted: false, address: null }, status: { exists: true } } }), "own");
  });
});
