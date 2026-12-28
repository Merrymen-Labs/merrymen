import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { weekendGapTick, type WeekendGapConfig } from "./weekend-gap";
import { renderWhy } from "./reasons";
import { takeTick, type Holding, type Snapshot } from "./types";

/**
 * weekendGapTick now returns its reasons alongside its intents. These tests
 * predate that and are about the intents, so they keep asserting on those.
 */
const wgTick = (...a: Parameters<typeof weekendGapTick>) => takeTick(weekendGapTick(...a)).intents;

const ROUTER = "0x1111111111111111111111111111111111111111" as const;
const USDG = "0x3333333333333333333333333333333333333333" as const;
const AAPL = "0x4444444444444444444444444444444444444444" as const;
const MSFT = "0x5555555555555555555555555555555555555555" as const;

function cfg(over: Partial<WeekendGapConfig> = {}): WeekendGapConfig {
  return {
    legs: [
      { symbol: "AAPL", token: AAPL, weightBps: 5_000 },
      { symbol: "MSFT", token: MSFT, weightBps: 5_000 },
    ],
    enterBudgetUsdg: 100_000_000n, // 100 USDG per gap window
    swapRouter: ROUTER,
    usdg: USDG,
    ...over,
  };
}

function holding(token: `0x${string}`, rawBalance: bigint, valueUsdg: bigint): Holding {
  return { token, rawBalance, valueUsdg, priceStale: true };
}

function snap(over: Partial<Snapshot> = {}): Snapshot {
  return {
    cashUsdg: 200_000_000n, // 200 USDG
    vaultUsdg: 0n,
    holdings: new Map(),
    prices: new Map(),
    pausedTokens: new Set<string>(),
    staleFeeds: new Set<string>(),
    sequencerUp: true,
    // Wide open by default: these fixtures predate cap-aware sizing, so the
    // headroom must not clamp them. Clamping is pinned in its own test.
    spendHeadroomUsdg: 1_000_000_000_000n,
    perTradeCapUsdg: 1_000_000_000_000n,
    ...over,
  };
}

const CLOSED = new Set(["AAPL", "MSFT"]); // both feeds stale = markets closed

describe("weekendGapTick", () => {
  it("emits nothing when the sequencer is down", () => {
    assert.deepEqual(
      wgTick(cfg(), snap({ staleFeeds: CLOSED, sequencerUp: false })),
      [],
    );
  });

  it("market open + no holdings → flat, nothing to do", () => {
    assert.deepEqual(wgTick(cfg(), snap()), []);
  });

  it("ENTERs when the market closes: buys each leg's slice of the budget", () => {
    const intents = wgTick(cfg(), snap({ staleFeeds: CLOSED }));
    assert.equal(intents.length, 2);
    for (const i of intents) {
      assert.equal(i.kind, "swap");
      assert.equal(i.kind === "swap" && i.sellToken, USDG);
      assert.equal(i.kind === "swap" && i.sellAmountRaw, 50_000_000n);
      assert.equal(i.kind === "swap" && i.notionalUsdg, 50_000_000n);
    }
  });

  it("holds through the closed market — does not re-enter what it already holds", () => {
    const intents = wgTick(
      cfg(),
      snap({
        staleFeeds: CLOSED,
        holdings: new Map([["AAPL", holding(AAPL, 10n ** 17n, 48_000_000n)]]),
      }),
    );
    // AAPL held → nothing; MSFT not held → enter
    assert.equal(intents.length, 1);
    assert.equal(intents[0]!.kind === "swap" && intents[0]!.buyToken, MSFT);
  });

  it("EXITs the full position when the market reopens", () => {
    const intents = wgTick(
      cfg(),
      snap({
        staleFeeds: new Set(), // feeds fresh = open
        holdings: new Map([["AAPL", holding(AAPL, 123n, 48_000_000n)]]),
      }),
    );
    assert.equal(intents.length, 1);
    const s = intents[0]!;
    assert.equal(s.kind === "swap" && s.sellToken, AAPL);
    assert.equal(s.kind === "swap" && s.buyToken, USDG);
    assert.equal(s.kind === "swap" && s.sellAmountRaw, 123n); // full raw balance
    assert.equal(s.kind === "swap" && s.notionalUsdg, 48_000_000n); // policy sees value
  });

  it("mixed state: exits the reopened leg while entering the still-closed one", () => {
    const intents = wgTick(
      cfg(),
      snap({
        staleFeeds: new Set(["MSFT"]), // AAPL open, MSFT closed
        holdings: new Map([["AAPL", holding(AAPL, 5n, 1_000_000n)]]),
      }),
    );
    assert.equal(intents.length, 2);
    const sell = intents.find((i) => i.kind === "swap" && i.sellToken === AAPL);
    const buy = intents.find((i) => i.kind === "swap" && i.buyToken === MSFT);
    assert.ok(sell && buy);
  });

  it("skips entry when cash cannot cover the slice", () => {
    const intents = wgTick(
      cfg(),
      snap({ staleFeeds: CLOSED, cashUsdg: 49_000_000n }),
    );
    assert.deepEqual(intents, []);
  });

  it("the defaults fit through the signature: 75 over three legs is 25 each, and a signed 10 makes each of them 10", () => {
    const three = [1, 2, 3].map((n) => ({ symbol: `S${n}`, token: `0x${String(n).repeat(40)}` as `0x${string}`, weightBps: 3_333 }));
    const t = weekendGapTick(
      cfg({ legs: three, enterBudgetUsdg: 75_000_000n }),
      snap({ staleFeeds: new Set(["S1", "S2", "S3"]), perTradeCapUsdg: 10_000_000n, dailyCapUsdg: 50_000_000n, spendHeadroomUsdg: 50_000_000n }),
    );
    assert.deepEqual(t.intents.map((i) => i.kind === "swap" && [i.sellAmountRaw, i.notionalUsdg]), Array(3).fill([10_000_000n, 10_000_000n]));
    // And the owner hears that it was cut, with the size that is really asked for.
    assert.deepEqual(t.why.map((w) => w?.code === "gap-enter" && [w.usdgRaw, w.capped]), Array(3).fill([10_000_000n, true]));
    assert.equal(t.idle, undefined);
  });

  it("a slice that fits is not called cut, and one signed day smaller than one buy is the size of the buy", () => {
    const whole = weekendGapTick(cfg(), snap({ staleFeeds: CLOSED }));
    assert.deepEqual(whole.why.map((w) => w?.code === "gap-enter" && w.capped), [false, false]);
    const day = weekendGapTick(cfg(), snap({ staleFeeds: CLOSED, perTradeCapUsdg: 10_000_000n, dailyCapUsdg: 4_000_000n, spendHeadroomUsdg: 4_000_000n }));
    assert.deepEqual(day.intents.map((i) => i.kind === "swap" && i.sellAmountRaw), [4_000_000n]);
  });

  it("asks for no more than the cash and the day's room hold together, and waits rather than enter with a rest", () => {
    // Cash for one slice of two: one entry, not two of which the second is refused.
    const cash = weekendGapTick(cfg(), snap({ staleFeeds: CLOSED, cashUsdg: 60_000_000n }));
    assert.equal(cash.intents.length, 1);
    assert.equal(cash.idle, undefined);
    // Room for one and a bit: one whole entry. The bit is not spent: the leg would count as held and get no more.
    const room = weekendGapTick(cfg(), snap({ staleFeeds: CLOSED, spendHeadroomUsdg: 60_000_000n }));
    assert.deepEqual(room.intents.map((i) => i.kind === "swap" && i.sellAmountRaw), [50_000_000n]);
    assert.equal(room.idle, undefined);
    // No room for one: nothing is proposed, and the reason is the day, with the size that is waiting.
    const none = weekendGapTick(cfg(), snap({ staleFeeds: CLOSED, spendHeadroomUsdg: 49_999_999n }));
    assert.deepEqual(none.intents, []);
    // "One buy" does not set this size, so the sentence must not send the owner there.
    assert.deepEqual(none.idle, { code: "budget-spent", capRaw: 50_000_000n, hunt: true });
    assert.doesNotMatch(renderWhy(none.idle!, "owner"), /One buy/);
  });

  it("the way out is never cut: a held position larger than every limit goes back to cash whole", () => {
    const t = weekendGapTick(
      cfg(),
      snap({
        perTradeCapUsdg: 10_000_000n,
        dailyCapUsdg: 10_000_000n,
        spendHeadroomUsdg: 0n,
        holdings: new Map([["AAPL", holding(AAPL, 777n, 480_000_000n)]]),
      }),
    );
    assert.deepEqual(t.intents.map((i) => i.kind === "swap" && [i.sellToken, i.sellAmountRaw, i.notionalUsdg]), [[AAPL, 777n, 480_000_000n]]);
    assert.deepEqual(t.why, [{ code: "gap-exit", symbol: "AAPL" }]);
    assert.equal(t.idle, undefined);
  });

  it("never touches a paused token in either direction", () => {
    const closed = wgTick(
      cfg(),
      snap({ staleFeeds: CLOSED, pausedTokens: new Set([AAPL.toLowerCase()]) }),
    );
    assert.equal(closed.length, 1);
    assert.equal(closed[0]!.kind === "swap" && closed[0]!.buyToken, MSFT);

    const open = wgTick(
      cfg(),
      snap({
        pausedTokens: new Set([AAPL.toLowerCase()]),
        holdings: new Map([["AAPL", holding(AAPL, 5n, 1_000_000n)]]),
      }),
    );
    assert.deepEqual(open, []);
  });
});
