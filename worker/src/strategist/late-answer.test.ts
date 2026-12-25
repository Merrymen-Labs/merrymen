/**
 * THE MODEL THINKS BESIDE THE LOOP.
 *
 * A stop does not wait for a model that is slow or says nothing: the tick that
 * asked it goes on after a moment, the next one looks at the floor first, and
 * an answer that comes late is taken against the book of the tick that takes it.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Snapshot } from "../strategies/types";
import { makeLlmStrategist, type StrategistDecision } from "./strategy";

const TSLA = "0x0000000000000000000000000000000000000001" as const;
const NVDA = "0x0000000000000000000000000000000000000002" as const;
const USDG = "0x00000000000000000000000000000000000000dd" as const;
const ROUTER = "0x00000000000000000000000000000000000000ff" as const;

const holding = (valueUsdg: bigint) =>
  new Map([["TSLA", { token: TSLA, rawBalance: 5n * 10n ** 18n, valueUsdg, priceStale: false, costUsdg: 10_000_000n }]]);

const price = { price8: 100_00000000n, updatedAt: 0, stale: false, source: "chainlink" };
const snap = (over: Partial<Snapshot> = {}): Snapshot => ({
  cashUsdg: 100_000_000n,
  vaultUsdg: 0n,
  ethWei: 10n ** 16n,
  holdings: new Map(),
  prices: new Map([["TSLA", price], ["NVDA", price]]) as never,
  pausedTokens: new Set(),
  staleFeeds: new Set(),
  sequencerUp: true,
  spendHeadroomUsdg: 1_000_000_000n,
  perTradeCapUsdg: 10_000_000n,
  ...over,
});

/** One strategist, a model that answers when the test says so, and a clock. */
function desk() {
  let answer = (_: unknown) => {};
  let fail = (_: Error) => {};
  const at = { now: 1_000_000_000 }, asked: unknown[] = [], claims: number[] = [], notes: string[] = [], decisions: StrategistDecision[] = [];
  const strategist = makeLlmStrategist({
    driver: {
      name: "slow",
      propose: (signals: unknown) => { asked.push(signals); return new Promise((yes, no) => { answer = yes; fail = no; }); },
    } as never,
    universe: { legs: new Map([["TSLA", TSLA], ["NVDA", NVDA]]), swapRouter: ROUTER, usdg: USDG, maxPerActionUsdg: 10_000_000n, maxActionsPerTick: 4 },
    stopLossBps: 2_000,
    decisionIntervalMs: 30 * 60_000,
    tickWaitsMs: 30,
    now: () => at.now,
    claimWindow: async () => { claims.push(at.now); return true; },
    onNote: (_, m) => { notes.push(m); },
    onDecision: async (d) => { decisions.push(d); },
  });
  const tick = async (s: Snapshot) => {
    at.now += 60_000;
    const r = await strategist.tick(s);
    return Array.isArray(r) ? { intents: r, why: [] } : r;
  };
  const say = async (v: unknown) => { answer(v); await new Promise((r) => setImmediate(r)); };
  return { tick, say, fail: async (e: Error) => { fail(e); await new Promise((r) => setImmediate(r)); }, asked, claims, notes, decisions, at };
}

describe("a model that has not answered yet", () => {
  it("keeps no tick waiting, and the floor is looked at in the next one", async () => {
    const d = desk();
    const began = Date.now();
    assert.equal((await d.tick(snap({ holdings: holding(10_000_000n) }))).intents.length, 0);
    assert.ok(Date.now() - began < 1_000, "the tick went on");
    assert.equal(d.asked.length, 1);
    // It still says nothing, and the position has lost 30 percent since.
    const sold = await d.tick(snap({ holdings: holding(7_000_000n) }));
    assert.deepEqual(sold.intents.map((i) => (i.kind === "swap" ? [i.sellToken, i.buyToken] : i.kind)), [[TSLA, USDG]]);
    assert.equal(d.asked.length, 1, "and it was not asked a second time");
  });

  it("is asked and paid for once, however many ticks its answer takes", async () => {
    const d = desk();
    for (let i = 0; i < 4; i++) await d.tick(snap());
    await d.say({ actions: [{ action: "buy", symbol: "NVDA", sizeUsdg: 5, reason: "later than the tick" }] });
    const bought = await d.tick(snap());
    assert.equal(bought.intents.length, 1);
    assert.equal(d.claims.length, 1);
    assert.equal(d.asked.length, 1);
    // Taken once. The next window is half an hour after the question.
    assert.equal((await d.tick(snap())).intents.length, 0);
    assert.equal(d.asked.length, 1);
  });
});

describe("an answer that comes late", () => {
  it("is held to the book of the tick that takes it, and the record shows what the model was shown", async () => {
    const d = desk();
    await d.tick(snap({ holdings: holding(10_000_000n) }));
    await d.say({ actions: [{ action: "sell", symbol: "TSLA", sizeUsdg: 5, reason: "we held it then" }] });
    const r = await d.tick(snap());
    assert.equal(r.intents.length, 0, "it has been sold since, and cannot be sold again");
    assert.ok(d.decisions.length > 0 && d.decisions.every((x) => x.signals_json === JSON.stringify(d.asked[0])));
  });

  it("buys nothing under a brake that has closed since", async () => {
    const d = desk();
    await d.tick(snap());
    await d.say({ actions: [{ action: "buy", symbol: "NVDA", sizeUsdg: 5, reason: "before the brake" }] });
    const r = await d.tick(snap({ unreadHeld: new Set(["TSLA"]) }));
    assert.equal(r.intents.length, 0);
  });

  it("is dropped when it is older than five minutes", async () => {
    const d = desk();
    await d.tick(snap());
    d.at.now += 6 * 60_000;
    await d.say({ actions: [{ action: "buy", symbol: "NVDA", sizeUsdg: 5, reason: "another market" }] });
    assert.equal((await d.tick(snap())).intents.length, 0);
    assert.ok(d.notes.some((n) => /too late to act on/.test(n)));
  });

  it("and a failure that comes late is a window without a trade, not an error of the tick", async () => {
    const d = desk();
    await d.tick(snap());
    await d.fail(new Error("groq timed out: no answer within 60 seconds"));
    assert.equal((await d.tick(snap())).intents.length, 0);
    assert.ok(d.notes.some((n) => /driver failed: groq timed out/.test(n)));
  });
});
