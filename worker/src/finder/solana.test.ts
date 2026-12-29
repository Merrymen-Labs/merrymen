import assert from "node:assert/strict";
import test from "node:test";
import { pairsOf, Service } from "./ask";
import { Refused } from "./rpc";
import { classOf, listed, rowOf, sizeOf, SOLANA_MONEY, twoPrices, type Known } from "./solana";

const COIN = "HeLp6NuQkmYB4pYWo2zYs22mESHXPQYzXbB8n4V98jwC", USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", NOW = 1_790_000_000;
const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });
const service = (say: (url: string) => Response, headers = {}) => { const urls: string[] = []; return { urls, s: new Service("Somebody", 0, headers, (async (u: unknown) => { urls.push(String(u)); return say(String(u)); }) as typeof fetch) }; };

test("a service that refuses is left alone, and a question meanwhile fails at once", async () => {
  let status = 429;
  const { s, urls } = service(() => reply({ ok: 1 }, status));
  await assert.rejects(s.get("http://a/1"), /asked too often/);
  await assert.rejects(s.get("http://a/2"), (e: Error) => e instanceof Refused && /left alone/.test(e.message));
  assert.deepEqual([urls.length, s.resting, s.count.refused], [1, true, 1]);
  status = 200;
  const other = service(() => reply({ no: 1 }, 400));
  assert.equal((await other.s.get("http://a/3")).status, 400, "a no is an answer too");
});

test("an answer from the shelf says how old it is", async () => {
  const { s } = service(() => reply([], 200, { age: "25" })), at = (await s.get("http://a")).at, now = Date.now() / 1000;
  assert.ok(now - at >= 24 && now - at < 60);
});

test("coins, dollars, wrapped coins and stocks: a name alone proves nothing", () => {
  assert.equal(classOf(COIN, "HELP", 0.1, [], false), "meme");
  assert.equal(classOf(COIN, "USDC", 1, [], false), "meme", "anybody can call a coin USDC");
  assert.equal(classOf(USDC, "USDC", 1, [], false), "dollar");
  assert.equal(classOf(COIN, "cbBTC", 90_000, [], true), "wrapped");
  assert.equal(classOf(COIN, "cbBTC", 90_000, [], false), "meme");
  assert.equal(classOf(COIN, "TSLAx", 400, ["xstocks"], true), "stock");
});

test("a list's coin: what is missing stays missing, and a launch curve is young", () => {
  const l = listed({ id: COIN, symbol: "HELP", usdPrice: 2, launchpad: "pump.fun", liquidity: 100 }, NOW)!;
  assert.deepEqual([l.young, l.holders, l.made, l.stats.h1.usd, l.madeAt], [true, null, null, null, null]);
  assert.equal(listed({ id: COIN, launchpad: "pump.fun", graduatedPool: "x", liquidity: 100 }, NOW)!.young, false);
  assert.equal(listed({ id: "<b>" }, NOW), null);
  assert.equal(listed({ id: "1".repeat(44) }, NOW), null, "the right letters, and still no address");
});

test("what the store could not take is not known, instead of spoiling the whole list", () => {
  const l = listed({ id: COIN, symbol: "A\0B", icon: "https://x/\0", dev: `${COIN.slice(1)}\0`, decimals: 6.5, holderCount: 1e12, audit: { devMints: 0.5, devMigrations: -1 }, stats1h: { numBuys: 3e9, numSells: 1.5, numNetBuyers: 4 } }, NOW)!;
  assert.deepEqual([l.symbol, l.picture, l.maker, l.decimals, l.holders, l.made, l.grown, l.stats.h1.buys, l.stats.h1.sells, l.stats.h1.people], ["AB", null, null, null, null, null, null, null, null, 4]);
  assert.equal(listed({ id: COIN, icon: "https://x/\ud800" }, NOW)!.picture, null);
  const fine = listed({ id: COIN, icon: "https://x/a%20b.png?c=1", dev: COIN, decimals: 6 }, NOW)!;
  assert.deepEqual([fine.picture, fine.maker, fine.decimals], ["https://x/a%20b.png?c=1", COIN, 6]);
});

const known = (over: Partial<Known> = {}): Known => ({ id: 1, address: COIN, class: "meme", symbol: "HELP", supply: 1e6, madeAt: NOW - 900, list: null, jup: null, dex: null, liquidity: null, listedAt: NOW, dexAsked: NOW, usd1h: 0, size: null, poolAt: null, drawn: null, wild: 0, makerAt: 0, ...over });
const pair = (over = {}) => ({ coin: COIN, address: "P", venue: "raydium", quote: USDC, quoteSymbol: "USDC", price: 2, at: NOW - 20, madeAt: null, quoteUsd: 50_000, usd: { m5: 10, h1: 100, h24: 1000 }, buys: { m5: 1, h1: 9, h24: 9 }, sells: { m5: 1, h1: 9, h24: 9 }, change: { m5: 0.1, h1: 0.2, h24: 0.3 }, ...over });

test("one price leads and the other is the second opinion; a silent leader gives way", () => {
  const dex = pair();
  assert.deepEqual(twoPrices({ jup: { price: 2.1, at: NOW - 5 }, dex }, NOW).map((p) => p!.price), [2.1, 2]);
  assert.deepEqual(twoPrices({ jup: { price: 2.1, at: NOW - 90 }, dex }, NOW).map((p) => p!.price), [2, 2.1]);
  assert.deepEqual(twoPrices({ jup: null, dex: null }, NOW), [null, null]);
});

test("an unbelievable pool is not believed", () => {
  assert.ok(SOLANA_MONEY.has(USDC));
  assert.equal(sizeOf({ dex: pair(), liquidity: null }, 1e7), 100_000);
  assert.equal(sizeOf({ dex: pair(), liquidity: 10_000 }, 1e7), 20_000, "never more than twice what the other finds");
  assert.equal(sizeOf({ dex: pair({ quote: COIN }), liquidity: null }, 1e7), null, "another coin is not money");
  assert.equal(sizeOf({ dex: pair({ quoteUsd: 9e12 }), liquidity: null }, 1e7), null, "more than all the coins are worth");
});

test("a coin is shown only with a price, a name, money behind it and trades that fit the money", () => {
  assert.equal(rowOf(known({ dex: pair() }), NOW).shown, true);
  assert.equal(rowOf(known({ dex: pair({ usd: { m5: 1, h1: 1e9, h24: 1e9 } }) }), NOW).shown, false);
  assert.equal(rowOf(known({ dex: pair(), symbol: null }), NOW).shown, false);
  assert.equal(rowOf(known({ dex: pair(), wild: NOW - 60 }), NOW).shown, false, "its price jumped ten times a minute ago");
  const r = rowOf(known({ dex: pair() }), NOW);
  assert.deepEqual([r.change5m, r.change1h, r.change24h, r.buyers1h, r.holders], [0.1, null, null, null, null], "no change over an hour it has not lived, and nobody counted people");
});

test("DexScreener's best pool of a coin, by the money in it", async () => {
  const p = (address: string, quote: number, usd = 2) => ({ baseToken: { address: COIN }, quoteToken: { address: USDC }, pairAddress: address, dexId: "raydium", priceUsd: String(usd), priceNative: String(usd), liquidity: { quote } });
  const { s, urls } = service(() => reply([p("small", 5), p("big", 500), { ...p("strange", 9e9), baseToken: { address: USDC } }, p("free", 900, 0)])), got = await pairsOf("solana", [COIN], s);
  assert.deepEqual([urls.length, got.size, got.get(COIN)!.address, got.get(COIN)!.quoteUsd, got.get(COIN)!.usd.h1], [1, 1, "big", 500, null]);
});
