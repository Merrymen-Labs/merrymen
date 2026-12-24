/**
 * TWO DAYS IN THREE, THE DEFAULT STRATEGY DID NOTHING — CORRECTLY.
 *
 * All 24 Chainlink equity feeds go stale at a weekend, `steady-basket` skips
 * every leg with no reference price, and the tick returns an empty intent list.
 * That is right, and `all-legs-stale` was the honest sentence about it. It is
 * also most of what the testers meant by "no trading is being done": 24 of 34
 * agents run this strategy, and production reads `24 stale` right now.
 *
 * The owner's decision was "keep the basket, add a 24/7 fallback". So when
 * EVERY leg is shut, the agent works a coin on a market that does not close.
 *
 * WHAT MAKES THAT SAFE IS THAT IT REACHES NOTHING NEW. Everything in
 * `cfg.curve` was already chosen twice by the owner — the symbol is in their
 * basket ("trade it"), the address is in their signature ("you may") — and
 * `curveLegsNow` enforces both plus a live rail and a known curve before this
 * strategy sees a single leg. registry.ts calls that pairing "deliberately NOT
 * automatic", and it stays that way: a coin merely WATCHED is unreachable here.
 *
 * These are behavioural tests, because the tick is pure. The one source-read is
 * the call site — the thing whose absence made the strategist's curve arm inert
 * for weeks (curve-wiring.test.ts).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { checkPolicy, type AgentLimits, type ScoutContext } from "../policy";
import { refusedBuys } from "../refused-buys";
import { steadyBasketTick, type SteadyBasketConfig } from "./steady-basket";
import type { Snapshot } from "./types";
import type { CurveLeg } from "../strategist/proposals";

const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168" as const;
const TSLA = "0x1111111111111111111111111111111111111111" as const;
const NVDA = "0x2222222222222222222222222222222222222222" as const;
const MEME = "0x7777777777777777777777777777777777777777" as const;
const CURVE = "0x8888888888888888888888888888888888888888" as const;
const ADAPTER = "0x9999999999999999999999999999999999999999" as const;

/** A curve with room in it — reserves large enough that one tick barely moves it. */
const leg = (over: Partial<CurveLeg> = {}): CurveLeg =>
  ({
    curve: CURVE,
    quoteToken: USDG,
    adapter: ADAPTER,
    reserves: {
      quoteRaw: 400_000_000n,
      tokenRaw: 4_000_000_000_000_000_000_000n,
      quoteDecimals: 6,
      tokenDecimals: 18,
      graduationThresholdRaw: 5_000_000_000n,
    },
    ...over,
  }) as CurveLeg;

function cfg(over: Partial<SteadyBasketConfig> = {}): SteadyBasketConfig {
  return {
    legs: [
      { symbol: "TSLA", token: TSLA, weightBps: 5_000 },
      { symbol: "NVDA", token: NVDA, weightBps: 5_000 },
    ],
    buyPerTickUsdg: 10_000_000n, // 10 USDG
    idleFloorUsdg: 1_000_000_000n, // high, so the vault sweep never confuses a case
    swapRouter: "0x000000000000000000000000000000000000dEaD",
    vault: "0x000000000000000000000000000000000000bEEF",
    usdg: USDG,
    ...over,
  };
}

const curveOf = (over: Partial<CurveLeg> = {}, slippageBps = 100, maxImpactBps = 500) => ({
  legs: new Map([["PEPE", leg(over)]]),
  tokens: new Map([["PEPE", MEME as `0x${string}`]]),
  slippageBps,
  maxImpactBps,
});

function snap(over: Partial<Snapshot> = {}): Snapshot {
  return {
    sequencerUp: true,
    cashUsdg: 50_000_000n,
    vaultUsdg: 0n,
    staleFeeds: new Set(["TSLA", "NVDA"]),
    pausedTokens: new Set<string>(),
    perTradeCapUsdg: 1_000_000_000n,
    spendHeadroomUsdg: 1_000_000_000n,
    holdings: new Map(),
    ...over,
  } as Snapshot;
}

/** The curve buys in a tick, typed so an assertion can read their money fields. */
const curveTrades = (t: { intents: readonly { kind: string }[] }) =>
  t.intents.filter((i) => i.kind === "curve-trade") as unknown as {
    assetOut: string;
    amountInRaw: bigint;
    minAmountOutRaw: bigint;
  }[];

describe("the fallback fires only when nothing else could have traded", () => {
  it("EVERY FEED SHUT, CASH IN HAND: it buys the coin", () => {
    const t = steadyBasketTick(cfg({ curve: curveOf() }), snap());
    const [buy] = curveTrades(t);
    assert.ok(buy, "a weekend tick with a signed curve coin must not be empty");
    assert.equal(buy.assetOut, MEME);
    assert.equal(buy.amountInRaw, 10_000_000n, "one tick's budget, not more");
    assert.ok(buy.minAmountOutRaw > 0n, "and never without a floor");
  });

  it("and says why, in the reason the feed publishes", () => {
    const t = steadyBasketTick(cfg({ curve: curveOf() }), snap());
    const why = t.why.find((w) => w?.code === "stale-fallback");
    assert.ok(why, "a trade with no reason is not publishable");
    assert.equal(why.code === "stale-fallback" && why.symbol, "PEPE");
  });

  it("A LEG THAT COULD TRADE IS NEVER DISPLACED", () => {
    // One feed live is a normal tick. The fallback exists for a market that is
    // shut, not for a market somebody would rather not trade.
    const t = steadyBasketTick(cfg({ curve: curveOf() }), snap({ staleFeeds: new Set(["NVDA"]) }));
    assert.equal(curveTrades(t).length, 0);
    assert.ok(t.intents.some((i) => i.kind === "swap"), "the live leg still buys");
  });

  it("and a tick that was short of cash stays short of cash", () => {
    // "Nothing bought because the feeds are shut" and "nothing bought because
    // there was no money" are different silences with different remedies, and
    // the fallback must not turn the second into a trade.
    const t = steadyBasketTick(cfg({ curve: curveOf() }), snap({ cashUsdg: 1_000_000n }));
    assert.equal(curveTrades(t).length, 0);
  });

  it("no curve legs at all is the old behaviour, exactly", () => {
    const t = steadyBasketTick(cfg(), snap());
    assert.deepEqual(t.intents, []);
    assert.equal(t.idle?.code, "all-legs-stale");
  });

  it("AND THE IDLE SENTENCE STOPS once the fallback actually traded", () => {
    // Reporting "nothing bought" beside a buy is the same class of wrongness as
    // reporting a trade that did not happen.
    const traded = steadyBasketTick(cfg({ curve: curveOf() }), snap());
    assert.equal(traded.idle, undefined);
    // But a fallback that declined leaves the sentence standing, because
    // nothing bought is still what happened.
    const declined = steadyBasketTick(cfg({ curve: curveOf({ quoteToken: TSLA }) }), snap());
    assert.equal(declined.idle?.code, "all-legs-stale");
  });
});

describe("a weekend of it, one check a minute, put to the real wall", () => {
  const U = (v: number) => BigInt(Math.round(v * 1e6));
  const SATURDAY = Date.UTC(2026, 6, 11) / 1000;
  /** Deep enough that no size here moves the price past the owner's limit. */
  const deep = curveOf({ reserves: { ...leg().reserves, quoteRaw: U(20_000), graduationThresholdRaw: U(40_000) } });
  /** What was bought, and which rules refused how many. The worker's own memory of refusals runs beside it. */
  function weekend(o: { buy: number; perTrade: number; daily: number; ops?: number; cash?: number; scout?: ScoutContext["limits"]; hours?: number }) {
    const c = cfg({ curve: deep, buyPerTickUsdg: U(o.buy), idleFloorUsdg: U(1e6) });
    const limits: AgentLimits = {
      perTradeUsdg: U(o.perTrade), dailyUsdg: U(o.daily), maxOpsPerDay: o.ops ?? 24, maxDrawdownBps: 10_000, expiresAt: SATURDAY + 30 * 86_400,
      allowedTargets: [c.swapRouter, c.vault, ADAPTER], allowedAssets: [USDG, TSLA, NVDA, MEME], sellableAssets: [USDG, TSLA, NVDA, MEME], cashToken: USDG,
    };
    const memory = refusedBuys();
    const bought: bigint[] = [];
    const refused: Record<string, number> = {};
    let cash = U(o.cash ?? 200);
    let held = 0n;
    for (let i = 0; i < (o.hours ?? 24) * 60; i++) {
      const at = SATURDAY + i * 60;
      const spent = bought.reduce((sum, b) => sum + b, 0n);
      const t = steadyBasketTick(c, snap({
        cashUsdg: cash, perTradeCapUsdg: limits.perTradeUsdg, dailyCapUsdg: limits.dailyUsdg, spendHeadroomUsdg: limits.dailyUsdg - spent,
        opsHeadroom: limits.maxOpsPerDay - bought.length, nowSec: at, refusedCoins: memory.coins(at),
      }));
      for (const intent of t.intents) {
        assert.ok(intent.kind === "curve-trade");
        const scout: ScoutContext | undefined = o.scout && { limits: o.scout, buyUnpriceable: true, existingCostUsdg: held, quarantinedUsdg: held };
        const v = checkPolicy(intent, limits, { spentTodayUsdg: spent, opsToday: bought.length, highWaterMarkUsdg: 0n, equityUsdg: 0n, nowSec: at }, scout);
        memory.note(intent, v.ok ? "submitted" : "rejected", at);
        if (!v.ok) refused[v.rule] = (refused[v.rule] ?? 0) + 1;
        else (cash -= intent.notionalUsdg), (held += intent.notionalUsdg), bought.push(intent.notionalUsdg);
      }
    }
    return { bought, refused };
  }

  it("NO BIGGER THAN ONE TRADE MAY BE, and then what the day leaves", () => {
    // The first permission's 10 a trade under the default buy of 25: a buy of 25
    // went to the wall and came back refused on every check, 1,440 a day.
    assert.deepEqual(weekend({ buy: 25, perTrade: 10, daily: 50 }), { bought: Array(5).fill(U(10)), refused: {} });
    assert.deepEqual(weekend({ buy: 25, perTrade: 25, daily: 60 }), { bought: [U(25), U(25), U(10)], refused: {} });
    // Eight dollars of the day left beside whole buys of fourteen is worth an order; two is not.
    assert.deepEqual(weekend({ buy: 14, perTrade: 25, daily: 50 }).bought, [U(14), U(14), U(14), U(8)]);
    assert.deepEqual(weekend({ buy: 16, perTrade: 25, daily: 50 }).bought, [U(16), U(16), U(16)]);
  });

  it("a day smaller than one buy is bought whole, however small it is", () => {
    assert.deepEqual(weekend({ buy: 25, perTrade: 25, daily: 4 }), { bought: [U(4)], refused: {} });
  });

  it("the day's trades end it too", () => {
    assert.deepEqual(weekend({ buy: 5, perTrade: 10, daily: 50, ops: 2 }), { bought: [U(5), U(5)], refused: {} });
  });

  it("the cash has to cover a whole one", () => {
    // 10 is a whole buy here, not the 25 of the setting; 9.99 is not one.
    assert.deepEqual(weekend({ buy: 25, perTrade: 10, daily: 50, cash: 19.99 }).bought, [U(10)]);
  });

  it("WHAT SOMETHING ELSE REFUSES IS ASKED ONCE AN HOUR, and bought within the hour of being allowed", () => {
    const off = { enabled: false, budgetUsdg: 0n, perTokenUsdg: U(25) };
    assert.deepEqual(weekend({ buy: 25, perTrade: 10, daily: 50, scout: off }), { bought: [], refused: { "scout-budget": 24 } });
    const some = { enabled: true, budgetUsdg: U(100), perTokenUsdg: U(25) };
    const r = weekend({ buy: 25, perTrade: 10, daily: 50, scout: some });
    assert.deepEqual(r.bought, [U(10), U(10)]);
    assert.ok(r.refused["scout-budget"]! <= 24, JSON.stringify(r.refused));
  });

  it("THE SAME DOLLARS ARE NOT PARKED AND FETCHED BACK for it, a network fee each way", () => {
    // A week with every share asleep and nobody moving money. The parking left
    // one round in the account, the coin took that, and the next check fetched
    // it back out of the vault: 39 deposits for 40 coins.
    const share = (n: number) => ({ symbol: `S${n}`, token: `0x${(500 + n).toString(16).padStart(40, "0")}` as `0x${string}`, weightBps: 0 });
    for (const [shares, buy, floor, perTrade, daily, cash] of [[5, 10, 10, 10, 60, 400], [3, 25, 50, 25, 500, 1_000], [3, 25, 50, 10, 50, 900], [2, 100, 0, 1_000, 1_000, 5_000]] as const) {
      const legs = Array.from({ length: shares }, (_, n) => ({ ...share(n), weightBps: Math.floor(10_000 / shares) }));
      const c = cfg({ curve: deep, legs, buyPerTickUsdg: U(buy), idleFloorUsdg: U(floor) });
      let inHand = U(cash), vault = 0n, coins = 0, fetched = 0, parkedAgain = 0;
      const day: { at: number; usdg: bigint }[] = [];
      for (let at = SATURDAY; at < SATURDAY + 7 * 86_400; at += 60) {
        while (day.length && day[0]!.at <= at - 86_400) day.shift();
        const spent = day.reduce((sum, d) => sum + d.usdg, 0n);
        const t = steadyBasketTick(c, snap({
          cashUsdg: inHand, vaultUsdg: vault, staleFeeds: new Set(legs.map((l) => l.symbol)), perTradeCapUsdg: U(perTrade),
          dailyCapUsdg: U(daily), spendHeadroomUsdg: U(daily) - spent, opsHeadroom: 200 - day.length, nowSec: at,
        }));
        for (const i of t.intents) {
          if (i.kind === "vault-withdraw") (inHand += i.amountUsdg), (vault -= i.amountUsdg), (fetched += 1);
          if (i.kind === "vault-deposit") (inHand -= i.amountUsdg), (vault += i.amountUsdg), (parkedAgain += fetched ? 1 : 0), day.push({ at, usdg: i.amountUsdg });
          if (i.kind === "curve-trade") (inHand -= i.notionalUsdg), (coins += 1), day.push({ at, usdg: i.notionalUsdg });
        }
        assert.ok(inHand >= 0n, "never more than there is");
      }
      const name = `${shares} shares, ${buy} a buy, cushion ${floor}, ${perTrade} a trade, ${daily} a day`;
      assert.ok(coins >= 7, `${name}: ${coins} coins, the fixture buys all week`);
      assert.equal(parkedAgain, 0, `${name}: ${fetched} fetched for ${coins} coins, ${parkedAgain} times money was parked again`);
    }
  });

  it("the coin keeps its trade when the parking would take the last ones", () => {
    const kinds = (opsHeadroom: number) =>
      steadyBasketTick(cfg({ curve: deep, idleFloorUsdg: U(50) }), snap({ cashUsdg: U(900), opsHeadroom })).intents.map((i) => i.kind);
    assert.deepEqual(kinds(4), ["vault-deposit", "curve-trade"], "two shares: a round of trades is left after both");
    assert.deepEqual(kinds(3), ["curve-trade"]);
  });

  it("a piece of the day too small for a whole one waits for the next, as a stock's does", () => {
    const at = (room: number) =>
      curveTrades(steadyBasketTick(cfg({ curve: deep, buyPerTickUsdg: U(20) }), snap({ dailyCapUsdg: U(100), spendHeadroomUsdg: U(room), opsHeadroom: 24 }))).map((t) => t.amountInRaw);
    assert.deepEqual(at(7), []);
    assert.deepEqual(at(10), [U(10)]);
  });

  it("A SALE IN THE SAME CHECK TAKES ITS TRADE FIRST, so the last one of the day is not asked for twice", () => {
    const old = { token: "0x4444444444444444444444444444444444444444" as const, rawBalance: 1n, valueUsdg: U(15), costUsdg: U(10), priceStale: false };
    const kinds = (opsHeadroom: number) =>
      steadyBasketTick(cfg({ curve: deep, takeProfitBps: 1_000 }), snap({ holdings: new Map([["OLD", old]]) as never, opsHeadroom })).intents.map((i) => i.kind);
    assert.deepEqual(kinds(2), ["swap", "curve-trade"]);
    assert.deepEqual(kinds(1), ["swap"]);
  });

  it("and meanwhile the next coin in the basket has its turn", () => {
    const WIF = "0x6666666666666666666666666666666666666666" as const;
    const two = { ...curveOf(), legs: new Map([["PEPE", leg()], ["WIF", leg()]]), tokens: new Map<string, `0x${string}`>([["PEPE", MEME], ["WIF", WIF]]) };
    const [buy] = curveTrades(steadyBasketTick(cfg({ curve: two }), snap({ refusedCoins: new Set([MEME.toLowerCase()]) })));
    assert.equal(buy?.assetOut, WIF);
  });
});

describe("the parking beside it leaves it a whole buy", () => {
  it("THREE EQUAL PARTS ROUND DOWN, and the fallback spends all of it in one trade", () => {
    // 9.999 of every 10 was being kept back, so on a weekend with cash to park
    // the coin was a tenth of a cent over the day's budget, every tick.
    const third = (symbol: string, token: `0x${string}`) => ({ symbol, token, weightBps: 3_333 });
    const legs = [third("TSLA", TSLA), third("NVDA", NVDA), third("QQQ", "0x3333333333333333333333333333333333333333")];
    const t = steadyBasketTick(
      cfg({ curve: curveOf(), legs, idleFloorUsdg: 50_000_000n }),
      snap({ cashUsdg: 900_000_000n, staleFeeds: new Set(["TSLA", "NVDA", "QQQ"]), spendHeadroomUsdg: 50_000_000n, dailyCapUsdg: 50_000_000n }),
    );
    const park = t.intents.find((i) => i.kind === "vault-deposit");
    assert.ok(park && park.kind === "vault-deposit", "the fixture parks and buys in one tick");
    assert.equal(curveTrades(t).length, 1);
    assert.equal(park.amountUsdg + curveTrades(t)[0]!.amountInRaw, 50_000_000n, "both fit, to the last unit");
  });
});

describe("what it refuses, silently, because the tick already says nothing happened", () => {
  const shut = () => snap();

  it("a curve quoted in anything but the agent's cash", () => {
    // One hop from USDG or not at all; a hop through the quote asset is not built.
    const t = steadyBasketTick(cfg({ curve: curveOf({ quoteToken: TSLA }) }), shut());
    assert.equal(curveTrades(t).length, 0);
  });

  it("A NATIVE-QUOTED CURVE, which the adapter physically cannot trade", () => {
    // The adapter is non-payable and every wall permission carries valueLimit 0.
    const t = steadyBasketTick(
      cfg({ curve: curveOf({ quoteToken: "0x0000000000000000000000000000000000000000" }) }),
      shut(),
    );
    assert.equal(curveTrades(t).length, 0);
  });

  it("a paused token", () => {
    const t = steadyBasketTick(cfg({ curve: curveOf() }), shut());
    assert.equal(curveTrades(t).length, 1, "control: it trades when not paused");
    const paused = steadyBasketTick(
      cfg({ curve: curveOf() }),
      snap({ pausedTokens: new Set([MEME.toLowerCase()]) }),
    );
    assert.equal(curveTrades(paused).length, 0);
  });

  it("A SIZE THAT MOVES THE CURVE PAST THE OWNER'S CEILING", () => {
    // The ceiling travels with the legs, from the owner's own setting. A thin
    // curve and a whole tick's budget is exactly the case it is for.
    const thin = curveOf({
      reserves: {
        quoteRaw: 20_000_000n,
        tokenRaw: 1_000_000_000_000_000_000n,
        quoteDecimals: 6,
        tokenDecimals: 18,
        graduationThresholdRaw: 5_000_000_000n,
      },
    });
    const t = steadyBasketTick(cfg({ curve: { ...thin, maxImpactBps: 100 } }), shut());
    assert.equal(curveTrades(t).length, 0, "a buy this size is refused in the producer");
  });

  it("and it never takes more than one coin in a tick", () => {
    const two = {
      legs: new Map([
        ["PEPE", leg()],
        ["WIF", leg()],
      ]),
      tokens: new Map([
        ["PEPE", MEME as `0x${string}`],
        ["WIF", "0x6666666666666666666666666666666666666666" as `0x${string}`],
      ]),
      slippageBps: 100,
      maxImpactBps: 500,
    };
    const t = steadyBasketTick(cfg({ curve: two }), shut());
    assert.equal(curveTrades(t).length, 1, "one tick's budget buys one thing");
  });
});

describe("the call site supplies it — the bug that made the last one inert", () => {
  const src = readFileSync(new URL("./registry.ts", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .split(/\r?\n/)
    .map((l) => l.replace(/(^|[^:])\/\/.*$/, "$1"))
    .join("\n");

  it("THE BASKET IS HANDED curveLegsNow, PER TICK", () => {
    // curve-wiring.test.ts exists because exactly this line was missing for the
    // strategist: every layer looked wired, the production call site never
    // passed it, and every memecoin came back "not in the tradable universe".
    assert.match(src, /steadyBasketTick\(\{ \.\.\.cfg, curve: opts\.curveLegsNow\?\.\(\) \?\? null \}, snap\)/);
  });

  it("and it is called INSIDE the tick, not captured once", () => {
    // A leg carries that tick's reserves. curve-prices.ts refuses to cache them
    // for a measured reason: p99 movement is 1,546 bps over 240 seconds, so
    // last tick's reserves are a floor for a market that no longer exists.
    const at = src.indexOf("name: \"steady-basket\"");
    const call = src.indexOf("opts.curveLegsNow?.()", at);
    const arrow = src.indexOf("tick: (snap) =>", at);
    assert.ok(arrow > 0 && call > arrow, "the supplier is invoked inside the tick closure");
  });
});
