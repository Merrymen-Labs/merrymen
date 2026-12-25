/** WHAT ONE OPEN TRADE MEANS. The sums a stranger decides by, both ways round, with every part missing once. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PerpsReport } from "@merrymen/core";
import { goneSaid, stopSaid, timesSaid, worthSaid } from "./meaning";
import { firstToSee, nearness, openedOf } from "./open";
import { farTo, feelOf, ifAt, inTrades, landOf, tradeOf, wholeBook, type Position } from "./trade";

const LONG = { market: "BTC-PERP", side: "long", baseAmount: "0.001", entryPrice: "50000", markPrice: "51000", leverage: 2, marginMicro: "25000000", liqPrice: "26000", unrealizedMicro: "1000000", stopTrigger: "47500", fundingMicro: null } as unknown as Position;
const SHORT = { ...LONG, market: "ETH-PERP", side: "short", baseAmount: "-0.01", entryPrice: "3000", markPrice: "3060", marginMicro: "10000000", liqPrice: "3900", unrealizedMicro: "-600000", stopTrigger: "3150", leverage: 3 } as unknown as Position;
const long = tradeOf(LONG), short = tradeOf(SHORT), without = (p: Position, ...keys: (keyof Position)[]) => tradeOf({ ...p, ...Object.fromEntries(keys.map((k) => [k, null])) });

describe("one trade", () => {
  it("is worth what is in it and what it has made since", () => { assert.equal(long.worth, 26); assert.equal(short.worth, 9.4); assert.equal(short.size, 0.01, "how much, never which way"); });
  it("knows what would be left at the stop, whichever way it wins", () => { assert.equal(long.atStop, 22.5); assert.equal(short.atStop, 8.5); });
  it("never says a worth, a stop or an end that was not reported", () => {
    assert.equal(without(LONG, "unrealizedMicro").worth, null); assert.equal(without(LONG, "marginMicro" as never).worth, null);
    assert.deepEqual([without(LONG, "stopTrigger").stop, without(LONG, "stopTrigger").atStop], [null, null]); assert.equal(without(LONG, "liqPrice").gone, null);
  });
  it("never says that less than nothing would be left", () => assert.equal(tradeOf({ ...LONG, stopTrigger: "10000" } as Position).atStop, 0));
  it("measures the way to an end only while the price has not passed it", () => {
    assert.ok(Math.abs(farTo(long, long.stop)! - 6.862745) < 1e-5); assert.ok(Math.abs(farTo(short, short.gone)! - 27.4509) < 1e-3);
    assert.equal(farTo(tradeOf({ ...LONG, markPrice: "47000" } as Position), 47500), null); assert.equal(farTo(without(LONG, "markPrice"), 47500), null); assert.equal(farTo(long, null), null);
  });
});

describe("if the price stood somewhere else", () => {
  it("counts plainly, and stops counting where it ends", () => {
    assert.deepEqual(ifAt(long, 55_000), { price: 55_000, ends: null, worth: 30 }); assert.deepEqual(ifAt(long, 47_000), { price: 47_000, ends: "stop", worth: 22.5 }); assert.deepEqual(ifAt(long, 26_000), { price: 26_000, ends: "gone", worth: null });
    assert.deepEqual(ifAt(short, 2900), { price: 2900, ends: null, worth: 11 }); assert.deepEqual(ifAt(short, 3200), { price: 3200, ends: "stop", worth: 8.5 }); assert.deepEqual(ifAt(short, 3900), { price: 3900, ends: "gone", worth: null });
  });
  it("with no stop known it goes on to the edge", () => assert.equal(ifAt(without(LONG, "stopTrigger"), 47_000).ends, null));
  it("says no worth when what went in is not known", () => assert.equal(ifAt(without(LONG, "marginMicro" as never), 55_000).worth, null));
});

describe("the land it stands on", () => {
  it("has the worse side on the left, also for a trade that wins when the price falls", () => {
    for (const t of [long, short]) { const l = landOf(t); assert.ok(l.edge! < l.stop! && l.stop! < l.began!, t.market); const worse = t.up ? t.now! * 0.9 : t.now! * 1.1; assert.ok(l.share(worse) < l.now!, t.market); }
  });
  it("goes there and back to the same price", () => { for (const t of [long, short]) { const l = landOf(t); assert.ok(Math.abs(l.price(l.share(t.began!))! - t.began!) < t.began! * 1e-6); } });
  it("draws no edge where nobody knows it", () => assert.equal(landOf(without(LONG, "liqPrice")).edge, null));
  it("is steeper the more times it moves with the price", () => assert.ok(landOf(tradeOf({ ...LONG, leverage: 20 } as Position)).steep > landOf(long).steep));
  it("knows no price where none was reported", () => { const l = landOf(without(LONG, "entryPrice" as never, "markPrice", "stopTrigger", "liqPrice")); assert.equal(l.price(0.5), null); assert.equal(l.now, null); });
});

describe("how it feels", () => {
  it("is afraid near the edge, uneasy below, glad above, and lost where nothing is known", () => {
    assert.equal(feelOf(long), "glad"); assert.equal(feelOf(short), "uneasy"); assert.equal(feelOf(tradeOf({ ...LONG, markPrice: "30000" } as Position)), "afraid"); assert.equal(feelOf(tradeOf({ ...LONG, markPrice: "25000" } as Position)), "afraid", "past the edge");
    assert.equal(feelOf(tradeOf({ ...LONG, markPrice: "50000" } as Position)), "calm"); assert.equal(feelOf(without(LONG, "markPrice")), "lost");
  });
});

describe("the whole book", () => {
  const r = (positions: Position[], collateralMicro = "965000000") => ({ positions, collateralMicro }) as Pick<PerpsReport, "positions" | "collateralMicro">;
  it("is a sum only when every part of it was reported", () => { assert.equal(wholeBook(r([LONG, SHORT])), 965.4); assert.equal(wholeBook(r([LONG, { ...SHORT, unrealizedMicro: null } as Position])), null); assert.equal(wholeBook(null), null); assert.equal(inTrades([LONG, SHORT]), 35); });
  it("the headline says as much as is known, and no more", () => {
    assert.equal(openedOf(r([LONG])).say, "of"); assert.equal(openedOf(r([{ ...LONG, unrealizedMicro: null } as Position])).say, "sum"); assert.equal(openedOf(r([{ ...LONG, marginMicro: "?" } as Position])).say, "bare");
    assert.deepEqual([1, 2, 3, 4].map((n) => openedOf(r(Array.from({ length: n }, () => LONG))).many), ["One", "Two", "Three", "Many"]);
  });
  it("looks first at the one that is nearest to its end", () => {
    const near = tradeOf({ ...SHORT, markPrice: "3700" } as Position); assert.equal(firstToSee([long, near]), "ETH-PERP"); assert.equal(firstToSee([long, short]), "BTC-PERP", "neither is near: the first one that was named"); assert.equal(firstToSee([short, long]), "ETH-PERP"); assert.equal(firstToSee([without(LONG, "liqPrice"), without(SHORT, "liqPrice")]), "BTC-PERP"); assert.equal(firstToSee([]), null);
    assert.equal(nearness(tradeOf({ ...LONG, markPrice: "20000" } as Position)), 0); assert.equal(nearness(without(LONG, "liqPrice")), null);
  });
});

describe("the sentences under the picture", () => {
  it("what it is worth", () => { assert.equal(worthSaid(long).key, "more"); assert.equal(worthSaid(short).key, "less"); assert.equal(worthSaid(tradeOf({ ...LONG, unrealizedMicro: "0" } as Position)).key, "same"); assert.equal(worthSaid(without(LONG, "unrealizedMicro")).key, "worthUnread"); assert.equal(worthSaid(without(LONG, "marginMicro" as never)).key, "worthBare"); });
  it("how many times", () => { assert.deepEqual(timesSaid(long), { key: "times", vars: { coin: "BTC", times: "2" } }); assert.equal(timesSaid(tradeOf({ ...LONG, leverage: 1 } as Position)).key, "timesSame"); assert.equal(timesSaid(without(LONG, "leverage" as never)).key, "timesUnread"); });
  it("where I get out: known, not there, or not looked for", () => {
    assert.equal(stopSaid(long, true).key, "endUp"); assert.equal(stopSaid(short, true).key, "endDown"); assert.equal(stopSaid(without(LONG, "stopTrigger"), true).key, "noStop"); assert.equal(stopSaid(without(LONG, "stopTrigger"), false).key, "noStopRead", "a stop nobody looked for is not a missing one");
    assert.equal(stopSaid(tradeOf({ ...LONG, markPrice: "47000" } as Position), true).key, "endPast"); assert.equal(stopSaid(without(LONG, "markPrice"), true).key, "endUpAt");
  });
  it("where it is taken away: with a stop before it, a jump can still get there", () => { assert.equal(goneSaid(long).key, "jumpUp"); assert.equal(goneSaid(short).key, "jumpDown"); assert.equal(goneSaid(without(LONG, "stopTrigger")).key, "goneUp"); assert.equal(goneSaid(without(LONG, "liqPrice")).key, "goneUnread"); assert.equal(goneSaid(without(LONG, "markPrice")).key, "goneUpAt"); });
});
