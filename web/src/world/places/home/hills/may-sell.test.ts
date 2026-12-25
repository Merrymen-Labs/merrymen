import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { GRANT_PONS_ADAPTER, STOCK_TOKENS, officialCoinsFor, robinhoodChain } from "@merrymen/core";
import { watchTokensFor } from "../../../../../../worker/src/strategies/registry";
import type { Holding } from "./holding";
import { listedIn, listHref, noSale, uncoveredHelp, type Reach, type Signed } from "./may-sell";

const A = "0x00000000000000000000000000000000000000a1", B = "0x00000000000000000000000000000000000000b2", C = "0x00000000000000000000000000000000000000c3", NVDA = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!;
const held = (o: Partial<Holding> = {}): Holding => ({ key: A, token: A, symbol: "PEPE", name: "PEPE", kind: "coin", worthUsd: 5.6, costUsd: 5, costSure: true, made: null, old: false, curve: false, floorBps: null, shared: null, ...o });
const signed = (curve = false, grantTokens = [A.toUpperCase().replace("0X", "0x")]): Signed => ({ grantFeatures: curve ? [GRANT_PONS_ADAPTER] : [], grantTokens, ...(curve ? { ponsAdapterAddress: C as `0x${string}` } : {}) });
const reach = (o: Partial<Reach> = {}): Reach => ({ practice: false, listed: new Set([A]), signed: signed(), hunts: false, ...o });

describe("may this one be sold by a word", () => {
  it("yes, when it is on the list, signed for, and nothing else has its name", () => assert.equal(noSale(held(), reach()), null));
  it("no, and why", () => {
    const why = (h: Partial<Holding>, r: Partial<Reach> = {}) => noSale(held(h), reach(r));
    assert.equal(why({ worthUsd: null }), "unweighed"); assert.equal(why({ worthUsd: 0 }), "worthless"); assert.equal(why({ worthUsd: 0.009 }), "worthless"); assert.equal(why({ kind: "thinking" }), "thinking");
    assert.equal(why({ shared: "stock" }), "shared");
    for (const symbol of ["PEPE 2", "A-B", "$CAT", "THIRTEENLONGS"]) assert.equal(why({ symbol }), "oddName", symbol);
    assert.equal(why({ symbol: "pepe" }), null, "small letters are written large on the way");
    assert.equal(why({}, { listed: new Set([B]) }), "unlisted"); assert.equal(why({}, { listed: new Set([B]), hunts: true }), "hunted"); assert.equal(why({}, { signed: signed(false, [B]) }), "uncovered"); assert.equal(why({}, { signed: null }), "uncovered");
    assert.equal(why({ curve: true }), "curveUnsigned"); assert.equal(why({ curve: true }, { signed: signed(true) }), null);
    assert.equal(why({ curve: true }, { practice: true, signed: null }), "curvePractice"); assert.equal(why({}, { practice: true, signed: null }), null, "practice needs no signature");
  });
  it("does not say that something is missing when the settings were not read", () => {
    assert.equal(noSale(held(), reach({ listed: null })), null);
    assert.equal(noSale(held(), reach({ listed: null, hunts: true })), null, "what is signed for may be asked for");
    assert.equal(noSale(held(), reach({ listed: null, hunts: true, signed: signed(false, [B]) })), "hunted", "a coin of the hunt is the hunt's, and nobody is sent to sign for it");
  });

  it("the list is the worker's own list, coin for coin", () => {
    const own = [{ symbol: "PEPE", address: A, decimals: 18 }, { symbol: "pepe", address: B, decimals: 18 }, { symbol: "NVDA", address: C, decimals: 18 }, { symbol: "FROG", address: A, decimals: 18 }] as { symbol: string; address: `0x${string}`; decimals: number }[];
    for (const basket of [["NVDA", "PEPE"], ["AAPL"], []]) for (const official of [true, false]) {
      const theirs = watchTokensFor(basket, own, official ? officialCoinsFor(robinhoodChain.id) : []).map((t) => t.address.toLowerCase()).sort();
      assert.deepEqual([...listedIn({ values: { basketSymbols: basket, customTokens: own, officialCoinsEnabled: official }, defaults: {} })!].sort(), theirs);
    }
    assert.equal(listedIn(null), null); assert.equal(listedIn({ values: {}, defaults: {} }), null, "settings without a list were not read");
    assert.ok(listedIn({ values: { basketSymbols: ["NVDA"] }, defaults: {} })!.has(NVDA.address.toLowerCase()));
  });
  it("what is missing is put on the list where it can be, and what stands there already needs only a signature", () => {
    assert.equal(listHref(NVDA.address), "/settings#trading-basket"); assert.equal(listHref(NVDA.address.toUpperCase().replace("0X", "0x")), "/settings#trading-basket"); assert.equal(listHref(A), "/settings#token"); assert.equal(listHref(null), "/settings#token");
    assert.deepEqual(uncoveredHelp(A, new Set([A])), ["signNew", "/grant#resign"]); assert.deepEqual(uncoveredHelp(B, new Set([A])), ["addCoin", "/settings#token"]); assert.deepEqual(uncoveredHelp(NVDA.address, new Set([A])), ["addCoin", "/settings#trading-basket"]);
    assert.deepEqual(uncoveredHelp(A, null), ["addCoin", "/settings#token"], "nobody is sent to sign on a guess");
  });
  it("the three walls it speaks for are in the worker, word for word", () => {
    const worker = readFileSync(new URL("../../../../../../worker/src/index.ts", import.meta.url), "utf8");
    for (const line of ["curve trading is live-only for now", "const adapter = grantPonsAdapter(active.grant);", "const sellable = new Set((active.limits.sellableAssets ?? []).map((a) => a.toLowerCase()));"]) assert.ok(worker.includes(line), line);
assert.ok(readFileSync(new URL("../../../../app/api/orders/route.ts", import.meta.url), "utf8").includes(": readOrder(body);"), "the server reads an order with the same hand");
  });
});
