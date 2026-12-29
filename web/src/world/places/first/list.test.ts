/** The list that comes back out of this browser: what still means what it meant stays, and the rest is asked about. */
import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_BASKET_SYMBOLS, MERRYMEN_TOKEN } from "@merrymen/core";
import { NOTHING, type Kept } from "./kept";
import { looked, namesOf, onList, sameList, STOCKS } from "./list";

const at = (c: string) => `0x${c.repeat(40)}`, PEPE = { symbol: "PEPE", address: at("a"), decimals: 18 }, DOGE = { symbol: "DOGE", address: at("b"), decimals: 8 }, of = (o: Partial<Kept>) => looked({ ...NOTHING, ...o });
const only = (o: Partial<Kept>) => { const { list, coins, lost } = of(o); return { list, coins, lost }; };
test("stocks we have and coins they added stay as they were", () => assert.deepEqual(only({ list: ["TSLA", "PEPE"], coins: [PEPE] }), { list: ["TSLA", "PEPE"], coins: [PEPE], lost: [] }));
test("no list needs no look: new coins stay new coins", () => { const k = { ...NOTHING, coins: [PEPE] }; assert.equal(looked(k), k); });
test("a stock we no longer have and a coin that was not kept are asked about, each by its name", () => assert.deepEqual(only({ list: ["TSLA", "GONE", "PEPE"], coins: [] }), { list: ["TSLA"], coins: [], lost: ["GONE", "PEPE"] }));
test("a coin whose name means a stock by now is not bought as that stock: it is asked about", () => { const it = { ...PEPE, symbol: "TSLA" }; assert.deepEqual(only({ list: ["AAPL", "TSLA"], coins: [it] }), { list: ["AAPL"], coins: [], lost: ["TSLA"] }); });
test("two coins of one name are one too many: which of them was meant is asked", () => assert.deepEqual(only({ list: ["PEPE"], coins: [PEPE, { ...DOGE, symbol: "PEPE" }] }).lost, ["PEPE"]));
test("$MERRYMEN is never bought from a list", () => assert.deepEqual(only({ list: ["MERRYMEN"], coins: [{ symbol: "MERRYMEN", address: MERRYMEN_TOKEN.address, decimals: 18 }] }), { list: [], coins: [], lost: ["MERRYMEN"] }));
test("what was asked about before is still asked about", () => assert.deepEqual(only({ list: ["TSLA"], lost: ["PEPE"] }).lost, ["PEPE"]));
test("only what has a ring is on the list, and the hand holds that list or it does not", () => {
  const k = { ...NOTHING, ...onList(["TSLA", "PEPE"], [PEPE, DOGE]) }; assert.deepEqual(k.coins, [PEPE]); assert.ok(sameList(k, ["TSLA", "PEPE"], [DOGE, PEPE])); for (const [basket, added] of [[["TSLA"], [PEPE]], [["PEPE", "TSLA"], [PEPE]], [["TSLA", "PEPE"], []], [["TSLA", "PEPE"], [{ ...PEPE, address: at("c") }]], [["TSLA", "PEPE"], [{ ...PEPE, decimals: 9 }]], [DEFAULT_BASKET_SYMBOLS, []]] as const) assert.ok(!sameList(k, basket, added), JSON.stringify([basket, added]));
});
test("it is read out by the names people know", () => { assert.equal(namesOf(NOTHING), null); assert.deepEqual(namesOf({ list: ["PEPE", "TSLA"], coins: [PEPE] }), [STOCKS.find((t) => t.symbol === "TSLA")!.name, "PEPE"]); assert.deepEqual(namesOf({ list: [], coins: [] }), []); });
