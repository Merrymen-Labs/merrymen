import assert from "node:assert/strict";
import { test } from "node:test";
import { cheapestFirst, costToTrade, feeInName, namedLikeACoin, NETWORK_WAIT_SEC, THRIFT, THRIFT_WHY, ThriftDesk, thriftRefusal, thriftRules, type ThriftAsk, type ThriftRefusal } from "./thrift";

const DAY = 86_400;
const BUY = 2_500_000;
/** A purchase nothing speaks against: nothing bought, two cents a trade, a 0.3 % pool of eight days. */
const good: ThriftAsk = { bought: 0, networkUsdg: 20_000, purchaseUsdg: BUY, coin: { poolFee: 3_000, ageSec: 8 * DAY, called: { symbol: "CHUMP", name: "Chump" } } };
const coin = (over: Partial<NonNullable<ThriftAsk["coin"]>>): ThriftAsk => ({ ...good, coin: { ...good.coin!, ...over } });

const TABLE: ReadonlyArray<[string, ThriftAsk, ThriftRefusal | null]> = [
  ["nothing speaks against it", good, null],
  // the day
  ["one bought already", { ...good, bought: 1 }, null],
  ["two bought already", { ...good, bought: 2 }, "day-done"],
  ["more than two, bought before the savings were switched on", { ...good, bought: 9 }, "day-done"],
  ["not counted", { ...good, bought: null }, "day-unread"],
  ["a count that is no number", { ...good, bought: Number.NaN }, "day-unread"],
  ["a count below nothing", { ...good, bought: -1 }, "day-unread"],
  // the network: twice the fee against 2 % of $2.50, which is five cents
  ["exactly 2 % for both ways", { ...good, networkUsdg: 25_000 }, null],
  ["a hair more", { ...good, networkUsdg: 25_001 }, "network-dear"],
  ["the same fee on $5", { ...good, networkUsdg: 25_001, purchaseUsdg: 2 * BUY }, null],
  ["the same fee on a smaller purchase", { ...good, networkUsdg: 20_000, purchaseUsdg: 1_000_000 }, "network-dear"],
  ["a fee nobody read", { ...good, networkUsdg: null }, "network-unread"],
  ["a fee of nothing is not a reading", { ...good, networkUsdg: 0 }, "network-unread"],
  ["no purchase at all", { ...good, purchaseUsdg: 0 }, "network-unread"],
  // the coin
  ["no coin yet: only the day is asked", { ...good, coin: undefined }, null],
  ["a pool of 0.3 %", coin({ poolFee: 3_000 }), null],
  ["a pool of 0.25 %", coin({ poolFee: 2_500 }), null],
  ["a pool just above 0.3 %", coin({ poolFee: 3_001 }), "fee-high"],
  ["a pool of 1 %", coin({ poolFee: 10_000 }), "fee-high"],
  ["a pool of 1 %, and another of 0.3 % for a small trade", coin({ poolFee: 10_000, otherPoolFees: [3_000] }), null],
  ["a pool of 1 %, and another of 0.05 %", coin({ poolFee: 10_000, otherPoolFees: [500] }), "fee-high"],
  ["a pool of 0.05 %, and another of 0.3 %", coin({ poolFee: 500, otherPoolFees: [3_000] }), "fee-low"],
  ["a pool of 0.05 %", coin({ poolFee: 500 }), "fee-low"],
  ["a pool of 0.01 %", coin({ poolFee: 100 }), "fee-low"],
  ["a pool just above 0.05 %", coin({ poolFee: 501 }), null],
  ["a pool whose fee nobody read", coin({ poolFee: null }), "fee-unread"],
  ["a pool that keeps nothing is not a reading", coin({ poolFee: 0 }), "fee-unread"],
  ["seven days old to the second", coin({ ageSec: 7 * DAY }), null],
  ["a second younger", coin({ ageSec: 7 * DAY - 1 }), "too-young"],
  ["an age nobody read", coin({ ageSec: Number.NaN }), "too-young"],
  ["a token that calls itself a dollar", coin({ called: { symbol: "USDG", name: "Global Dollars" } }), "no-coin"],
  ["a token that calls itself a share", coin({ called: { symbol: "KLAC", name: "KLA Corporation Common Stock" } }), "no-coin"],
  ["a name nobody read", coin({ called: null }), "name-unread"],
  // which comes first
  ["a done day is said before a dear network", { ...good, bought: 2, networkUsdg: 90_000 }, "day-done"],
  ["a dear network is said before the coin", { ...coin({ poolFee: 10_000 }), networkUsdg: 90_000 }, "network-dear"],
];

test("what is left alone, row by row", () => {
  for (const [what, ask, want] of TABLE) assert.equal(thriftRefusal(ask, THRIFT), want, what);
});

test("dollars, shares and wrapped ether are no coins", () => {
  for (const [s, n] of [["USDe", "Ethena USDe"], ["syrupUSDG", "Syrup"], ["cbBTC", "Coinbase Wrapped BTC"], ["WETH", "Wrapped Ether"], ["GME", "GameStop • Robinhood Token"], ["PAXG", "Paxos Gold"], ["RLUSD", "RLUSD"], ["crvUSD", "Curve"], ["USDG", "Global Dollars"], ["KLAC", "KLA Corporation Common Stock"], ["ANT", "Anthropic, PBC Class A Common Stock"], ["SKHY", "SK hynix Inc. American Depositary Shares"], ["TTEQ", "T. Rowe Price Exchange-Traded Funds, Inc"], ["QQQ", "Some ETF"]]) assert.equal(namedLikeACoin({ symbol: s!, name: n! }), false, s);
  for (const [s, n] of [["CHUMP", "Chump"], ["BUSDRIVER", "The Bus Driver"], ["ETHAN", "Ethan"], ["", ""], ["GOOD", "Good In The Hood"], ["STONKBROKER", "StonkBroker"], ["DELTA", "Delta"], ["WALLET", "Robinhood Wallet"], ["富贵", "富贵"], ["PETF", "Pet Frog"]]) assert.equal(namedLikeACoin({ symbol: s!, name: n! }), true, s);
});

test("switched off, nothing is left alone", () => {
  for (const [what, ask] of TABLE) assert.equal(thriftRefusal(ask, null), null, what);
});

test("on unless the operator wrote 0, and larger purchases are fewer", () => {
  assert.deepEqual(thriftRules({}, 2_500_000n), THRIFT);
  for (const other of ["1", "", "yes", "false"]) assert.deepEqual(thriftRules({ MERRYMEN_THRIFT: other }, 2_500_000n), THRIFT, other);
  assert.equal(thriftRules({ MERRYMEN_THRIFT: "0" }, 2_500_000n), null);
  assert.equal(thriftRules({ MERRYMEN_THRIFT: " 0 " }, 2_500_000n), null);
  assert.equal(thriftRules({}, 5_000_000n)!.maxBuys, 1);
  assert.equal(thriftRules({}, 3_000_000n)!.maxBuys, 1);
  // Smaller purchases are not more of them.
  assert.equal(thriftRules({}, 1_000_000n)!.maxBuys, 2);
  assert.equal(thriftRules({}, 0n)!.maxBuys, 1);
});

test("every refusal has words, and none carries a figure that moves", () => {
  for (const [why, words] of Object.entries(THRIFT_WHY)) {
    assert.ok(words.length > 20 && words.length < 100, `${why}: ${words.length}`);
    assert.doesNotMatch(words, /profit|earn|\$|undefined/, why);
  }
});

test("the coin that costs least to trade is first: the lower fee, then the deeper pool", () => {
  const thin = { at: "thin", poolFee: 3_000, liquidityUsd: 30_000 }, deep = { at: "deep", poolFee: 3_000, liquidityUsd: 900_000 };
  const cheap = { at: "cheap", poolFee: 2_500, liquidityUsd: 40_000 }, dear = { at: "dear", poolFee: 10_000, liquidityUsd: 5_000_000 };
  const unread = { at: "unread", poolFee: null, liquidityUsd: 5_000_000 }, none = { at: "none", liquidityUsd: 0, poolFee: 3_000 };
  assert.deepEqual(cheapestFirst([unread, dear, thin, none, deep, cheap], 2.5).map((c) => c.at), ["cheap", "deep", "thin", "dear", "unread", "none"]);
  assert.deepEqual(cheapestFirst([deep, { ...dear, otherPoolFees: [3_000] }], 2.5).map((c) => c.at), ["dear", "deep"], "it goes through the cheaper of its pools");
  // 0.3 % twice, and 2.50 of 30,002.50 twice.
  assert.ok(Math.abs(costToTrade(thin, 2.5) - (0.006 + 5 / 30_002.5)) < 1e-12);
});

test("the fee a feed writes behind a pool's name is read, and only that", () => {
  assert.equal(feeInName("CHUMP / WETH 1%"), 10_000);
  assert.equal(feeInName("CHUMP / WETH 0.3%"), 3_000);
  assert.equal(feeInName("A / USDG 0.05 %"), 500);
  assert.equal(feeInName("100% / WETH 0.01%"), 100);
  for (const none of ["CHUMP / WETH", "50% OFF / WETH", "", null, undefined, "X / WETH 0%", "X / WETH 150%"]) assert.equal(feeInName(none), null, String(none));
});

/** A desk whose clock and readings the test turns. */
function desk(over: { bought?: number | null; network?: number | null } = {}) {
  const at = { now: 1_000_000, bought: 0 as number | null, network: 20_000 as number | null, fails: false, ...over };
  const it = new ThriftDesk(THRIFT, 2_500_000n, {
    bought: () => at.bought,
    network: async () => { if (at.fails) throw new Error("no answer"); return at.network; },
  }, () => at.now);
  return { at, it };
}

test("a dear network is left alone for half an hour, then asked again", async () => {
  const { at, it } = desk({ network: 60_000 });
  assert.equal((await it.day()).no, "network-dear");
  at.network = 10_000;
  at.now += NETWORK_WAIT_SEC - 1;
  assert.equal((await it.day()).no, "network-dear");
  at.now += 1;
  assert.equal((await it.day()).no, null);
});

test("a reading that fails is answered by the last one for half an hour, and by nothing after", async () => {
  const { at, it } = desk();
  assert.equal((await it.day()).no, null);
  at.fails = true;
  at.now += NETWORK_WAIT_SEC;
  assert.equal((await it.day()).no, null);
  at.now += 1;
  assert.equal((await it.day()).no, "network-unread");
  const never = desk({ network: null });
  assert.equal((await never.it.day()).no, "network-unread");
});

test("a count that throws is a count nobody has", async () => {
  const it = new ThriftDesk(THRIFT, 2_500_000n, { bought: () => { throw new Error("locked"); }, network: () => 10_000 });
  assert.equal((await it.day()).no, "day-unread");
});

test("a coin is judged by the day that was read, at the size that is bought", async () => {
  const { it } = desk();
  const day = await it.day();
  assert.equal(day.coin({ poolFee: 3_000, ageSec: 8 * DAY, called: good.coin!.called }), null);
  assert.equal(day.coin({ poolFee: 10_000, ageSec: 8 * DAY }), "fee-high");
  assert.equal(day.coin({ poolFee: 10_000, otherPoolFees: [3_000], ageSec: 8 * DAY, called: good.coin!.called }), null);
  assert.equal(day.coin({ ageSec: 8 * DAY }), "fee-unread");
  assert.equal(day.coin({ poolFee: 3_000, ageSec: 8 * DAY, called: good.coin!.called }, 1_000_000n), "network-dear", "two cents twice is over 2 % of one dollar");
  const { it: done } = desk({ bought: 2 });
  assert.equal((await done.day()).coin({ poolFee: 3_000, ageSec: 8 * DAY, called: good.coin!.called }), "day-done");
});
