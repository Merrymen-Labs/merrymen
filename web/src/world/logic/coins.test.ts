/** THE COINS OF BOTH CHAINS: what goes to a browser, what stands in which list, and that neither chain hides the other. */
import assert from "node:assert/strict";
import test from "node:test";
import { CHAINS, type CoinNow } from "@merrymen/core";
import { barsOfSeen, coinAddress, inTurn, waysOfSeen, isNew, isTrending, rowsOfSeen, seenOf, shownOf, solanaAddress } from "./coins";

const NOW = 1_800_000_000, SOL = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
let n = 0;
const coin = (o: Partial<CoinNow> = {}): CoinNow => ({ coinId: ++n, chain: CHAINS.robinhood, address: `0x${n.toString(16).padStart(40, "0")}`, symbol: `C${n}`, name: null, picture: null, class: "meme", launchpad: null, creator: null, price: 0.001234567891, priceAt: NOW - 5, change5m: null, change1h: 0.05, change24h: null, usd5m: null, usd1h: 1_000, usd24h: null, buys1h: 9, sells1h: 3, buyers1h: 7, sellers1h: 2, buys24h: null, sells24h: null, buyers24h: null, sizeUsd: 50_000, valueUsd: null, madeAt: NOW - 3_600, holders: null, topTen: null, facts: { sell: "yes", mint: "no", stop: "no", lock: "unknown" }, factsAt: null, secondPrice: null, secondAt: null, agree: "unknown", ...o });
const solana = (o: Partial<CoinNow> = {}) => { const c = coin(o); return { ...c, chain: CHAINS.solana, address: o.address ?? `${"A".repeat(40)}${n}` }; };

test("an address on Solana keeps its capitals, and what is no address is none", () => {
  assert.equal(solanaAddress(SOL), SOL); assert.equal(coinAddress(SOL), SOL); assert.equal(solanaAddress("0".repeat(40)), null); assert.equal(solanaAddress("markets"), null); assert.equal(solanaAddress("z".repeat(44)), null, "44 letters that are more than 32 bytes");
  assert.equal(coinAddress(`0x${"AB".repeat(20)}`), `0x${"ab".repeat(20)}`); assert.equal(coinAddress("<b>"), null);
});

test("what is sent holds no key of ours and no more digits than a price needs, and a chain without a list sends nothing", () => {
  const c = seenOf(coin({ creator: "0xsomebody" }))!; assert.equal(c.price, 0.00123457); assert.equal(c.chain, "robinhood"); assert.ok(!("coinId" in c) && !("creator" in c)); assert.equal(c.usd24h, null, "not known stays not known");
  assert.equal(seenOf(coin({ chain: CHAINS.elysium })), null);
});

test("Trending needs money behind it and $1,000 traded within the hour, and never a coin that is known not to be sellable; New needs an age", () => {
  assert.ok(isTrending(coin())); assert.ok(isTrending(coin({ facts: { sell: "unknown", mint: "unknown", stop: "unknown", lock: "unknown" } })), "not known is said beside it, not hidden");
  for (const o of [{ sizeUsd: 24_999 }, { sizeUsd: null }, { usd1h: 0 }, { usd1h: 999 }, { usd1h: null }, { facts: { sell: "no", mint: "no", stop: "no", lock: "yes" } as const }]) assert.ok(!isTrending(coin(o)), JSON.stringify(o));
  assert.ok(isNew(coin(), NOW)); assert.ok(!isNew(coin({ madeAt: NOW - 90_000 }), NOW)); assert.ok(!isNew(coin({ madeAt: null }), NOW), "nobody knows how old it is");
});

test("a loud chain does not push the other one out of what is sent, and stocks, dollars and coins without a price are not coins of this list", () => {
  const all = [...Array.from({ length: 300 }, () => solana({ usd1h: 900_000, buyers1h: 4_000 })), coin(), coin({ class: "stock" }), coin({ class: "dollar" }), coin({ class: "wrapped" }), coin({ price: null })], shown = shownOf(all, NOW);
  assert.equal(shown.filter((c) => c.chain === "robinhood").length, 1); assert.ok(shown.length <= 101, String(shown.length)); assert.equal(new Set(shown.map((c) => c.address)).size, shown.length);
});

test("the chains take turns: never more than two in a row while the other has one, and by age alone where age is asked", () => {
  const rows = rowsOfSeen({ at: NOW, readTo: {}, coins: shownOf([...Array.from({ length: 6 }, (_, i) => solana({ buyers1h: 1_000 + i, madeAt: NOW - 100 - i })), coin({ buyers1h: 5 }), coin({ buyers1h: 9 }), coin({ buyers1h: null })], NOW) });
  assert.deepEqual(inTurn(rows, "buyers", "h1").map((r) => `${r.chain[0]}${r.spans.h1.buyers ?? "?"}`), ["s1005", "s1004", "r9", "s1003", "s1002", "r5", "s1001", "s1000", "r?"]);
  assert.deepEqual(inTurn(rows, "newest", "h1").map((r) => r.chain[0]).join(""), "ssssssrrr");
});

test("a change is in per cent, a time in milliseconds, and two coins of one name know of each other on both chains", () => {
  const [a, b, c] = rowsOfSeen({ at: NOW, readTo: {}, coins: [coin({ symbol: "WOOF" }), solana({ symbol: "$woof", address: SOL }), coin({ symbol: "TSLA" })].map((x) => seenOf(x)!) }, [{ token: `0x${"9".repeat(40)}`, names: ["MINE"] }]);
  assert.deepEqual([a!.spans.h1.change, a!.priceAtMs, a!.bornAtMs, a!.spans.h1.buyers, a!.spans.h6.change], [5, (NOW - 5) * 1000, (NOW - 3_600) * 1000, 7, null]);
  assert.deepEqual([a!.sharedName, b!.sharedName, c!.sharedName], ["coin", "coin", "stock"]); assert.equal(b!.id, SOL);
});

test("a window is drawn only when all of it is known, from its first day on where the coin is younger", () => {
  const bar = (at: number, close: number) => ({ at, open: close, high: close, low: close, close }), m1 = [bar(NOW - 14_000, 1), bar(NOW - 3_000, 2), bar(NOW - 60, 3)], h1 = [bar(NOW - 100 * 3_600, 4), bar(NOW - 7_200, 5)];
  const see = (since: number | null, long: number, madeAt: number | null = null) => barsOfSeen({ at: NOW, since, allTo: null, coin: { madeAt }, m1, h1 }, long)?.map((b) => b.close) ?? null, H = 3_600, D = 86_400;
  assert.deepEqual([see(null, H), see(NOW - 1_800, H), see(NOW - H, H), see(NOW - H, 4 * H), see(NOW - 5 * D, 4 * H)], [null, null, [2, 3], null, [1, 2, 3]]);
  assert.deepEqual([see(NOW - 5 * D, D), see(NOW - 5 * D, 5 * D), see(NOW - D, 5 * D)], [[5], [4, 5], null], "a day and more, an hour each");
  const ways = (madeAt: number | null, since = NOW - 9 * D) => [...waysOfSeen({ at: NOW, since, allTo: null, coin: { madeAt }, m1, h1 }, { h: H, h4: 4 * H, d: D, d5: 5 * D }).keys()];
  assert.deepEqual([ways(NOW - 900), ways(NOW - 3 * H), ways(NOW - 20 * H), ways(null), ways(null, NOW - 5 * H)], [["h"], ["h", "h4"], ["h", "h4", "d"], ["h", "h4", "d", "d5"], ["h", "h4"]], "none that says the same as a shorter one");
  assert.deepEqual([see(NOW - 5 * D, Infinity), see(NOW - 5 * D, Infinity, NOW - 4 * D - 5 * H), see(NOW - 2 * H, Infinity, NOW - H)], [null, [4, 5], [2, 3]], "all of it only for one that is young enough");
});

test("where every trade is read a minute without one is a minute in which the price stood, up to what was read; where prices are asked for it stays a hole", () => {
  const T = 1_800_000_000, bar = (at: number, close: number) => ({ at, open: close, high: close + 1, low: close, close }), one = { at: T + 30, since: T - 90_000, coin: { madeAt: null }, h1: [], m1: [bar(T - 3_900, 4), bar(T - 600, 7), bar(T - 180, 9)] };
  const read = barsOfSeen({ ...one, allTo: T - 50 }, 3_600)!; assert.equal(read.length, 60); assert.deepEqual([read[0], read.at(-1)!.time], [{ time: T - 3_600, open: 4, high: 4, low: 4, close: 4 }, T - 60], "it stood where the last trade before had left it, and nothing is said about what was not read yet");
  assert.deepEqual([read.find((b) => b.time === T - 600)!.high, read.find((b) => b.time === T - 540)!.high, read.at(-1)!.close], [8, 7, 9]);
  const odd = barsOfSeen({ ...one, m1: one.m1.map((c) => ({ ...c, at: c.at + 7 })), allTo: T - 50 }, 3_600)!; assert.deepEqual([odd.length, odd.find((b) => b.high === 8)?.time, odd.at(-1)!.close], [61, T - 593, 9], "also when its minutes begin elsewhere");
  assert.equal(barsOfSeen({ ...one, allTo: null }, 3_600)!.length, 2); assert.deepEqual(barsOfSeen({ ...one, m1: [], allTo: T }, 3_600), [], "never traded since we look: nothing is made up");
});
