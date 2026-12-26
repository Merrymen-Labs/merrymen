import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STOCK_TOKENS } from "@merrymen/core";
import { countOf, holdingsOf, inOrder } from "./holding";

const PEPE = "0x00000000000000000000000000000000000000A1", FROG = "0x00000000000000000000000000000000000000B2", NVDA = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!;
const row = (o: Record<string, unknown> = {}) => ({ symbol: "PEPE", token: PEPE, display_symbol: "PEPE", qty: 1, price_usd: 1, value_usdg: 5.6, cost_usdg: 5, price_stale: 0, cost_from_quote: false, price_source: "pool", stop_floor_bps: null, ...o });
const one = (o: Record<string, unknown> = {}) => holdingsOf({ positions: [row(o)] })![0]!;

describe("one coin in the bag", () => {
  it("tells books that were not read from an empty bag", () => {
    for (const body of [null, undefined, {}, { positions: null }, { source: "none", positions: [] }]) assert.equal(holdingsOf(body), null);
    assert.deepEqual(holdingsOf({ source: "sqlite", positions: [] }), []);
  });
  it("says a gain or a loss only against a cost that came from receipts, at a fresh price", () => {
    assert.deepEqual([one().made!.way, Math.round(one().made!.pct), one().made!.usd.toFixed(2)], ["more", 12, "0.60"]);
    assert.deepEqual([one({ value_usdg: 4 }).made!.way, Math.round(one({ value_usdg: 4 }).made!.pct)], ["less", -20]);
    assert.equal(one({ value_usdg: 5.004 }).made!.way, "even");
    for (const o of [{ cost_from_quote: true }, { cost_from_quote: null }, { cost_usdg: null }, { cost_usdg: 0 }, { price_stale: 1 }, { value_usdg: null }]) assert.equal(one(o).made, null, JSON.stringify(o));
    assert.equal(one({ cost_usdg: 0 }).costUsd, null, "a cost of nothing is a cost nobody knows");
    assert.equal(one({ cost_usdg: "5.0" }).costUsd, 5, "a database may answer in text");
  });
  it("keeps a coin that is worth nothing, and what was paid for it", () => {
    const dead = one({ value_usdg: 0, price_usd: 0 });
    assert.deepEqual([dead.worthUsd, dead.costUsd, dead.made!.way, Math.round(dead.made!.pct)], [0, 5, "less", -100]);
  });
  it("knows a launch curve by its own word, and says so when the word is new to it", () => {
    assert.deepEqual(["curve", "pool", "v4", "sampled", "chainlink", "broker"].map((price_source) => one({ price_source }).curve), [true, false, false, false, false, false]);
    for (const price_source of [undefined, null, "", "something-else"]) assert.equal(one({ price_source }).curve, null);
  });
  it("never prints an address where a name belongs, and never lets a coin pass for a stock", () => {
    assert.equal(one({ symbol: "0x12…ab", display_symbol: null }).name, null);
    assert.equal(one({ symbol: "0x12…ab", display_symbol: "WISP" }).name, "WISP");
    assert.equal(one({ symbol: "T0000000000A", display_symbol: "NVDA" }).name, "a coin called NVDA");
    assert.equal(one({ symbol: "NVDA", display_symbol: "NVDA", token: NVDA.address }).name, "NVDA");
    assert.equal(one({ symbol: "NVDA", token: NVDA.address }).kind, "stock");
  });
  it("sees a name that something else has: a stock's, or another coin of the same bag", () => {
    assert.ok(one({ symbol: "NVDA", display_symbol: "NVDA" }).shared);
    assert.equal(one({ symbol: "NVDA", display_symbol: "NVDA", token: NVDA.address }).shared, null);
    assert.equal(one().shared, null);
    const [a, b] = holdingsOf({ positions: [row(), row({ token: FROG, symbol: "PEPE2", display_symbol: "PEPE" })] })!;
    assert.ok(a!.shared); assert.ok(b!.shared);
    assert.equal(one({ symbol: "T0123456789A", display_symbol: "NVDA" }).shared, null, "the books know this one by its address, so its order can mean nothing else");
  });
  it("puts the dearest first, and then leaves everybody where they stood", () => {
    const all = holdingsOf({ positions: [row({ token: PEPE, value_usdg: 1 }), row({ token: FROG, symbol: "FROG", display_symbol: "FROG", value_usdg: 9 })] })!;
    assert.deepEqual(inOrder(all, []).map((h) => h.symbol), ["FROG", "PEPE"]);
    assert.deepEqual(inOrder(all, [PEPE.toLowerCase(), FROG.toLowerCase()]).map((h) => h.symbol), ["PEPE", "FROG"]);
    assert.deepEqual(inOrder(all, [PEPE.toLowerCase()]).map((h) => h.symbol), ["PEPE", "FROG"], "who is new comes after who was there");
  });
  it("counts coins and stocks apart", () => {
    assert.deepEqual(countOf(holdingsOf({ positions: [row(), row({ token: NVDA.address, symbol: "NVDA", display_symbol: "NVDA" })] })!), { coins: 1, stocks: 1 });
  });
});
