/**
 * EVERY SENTENCE ABOUT A RULE THAT SELLS, HELD AGAINST THE WORKER THAT DOES IT.
 *
 * The strategies here are the worker's own, built by its own registry. Where the page names a percentage, the strategy must
 * sell all of it exactly there and not one step before; where the page says that no rule sells, it must not sell at any price.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { BUILTIN_STRATEGIES, PERPS_ONLY_STRATEGY, buildStrategy, type StrategyBuildOpts } from "../../../../../../worker/src/strategies/registry";
import type { Snapshot } from "../../../../../../worker/src/strategies/types";
import { TRENCHER_DEFAULTS, TRENCHER_FAST } from "../../../../../../worker/src/strategies/trencher";
import { STOCK_TOKENS } from "@merrymen/core";
import { ruleOf as ofOne, ruleOnce, type RuleFacts } from "./rules";
import { HILLS } from "./words";

const NVDA = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!, AAPL = STOCK_TOKENS.find((t) => t.symbol === "AAPL")!, COIN = "0x00000000000000000000000000000000000000a1" as const, ROUTER = "0x0000000000000000000000000000000000000001" as const;
const usdg6 = (v: number) => BigInt(Math.round(v * 1e6));
const facts = (o: Partial<RuleFacts> = {}): RuleFacts => ({ state: "live", still: false, way: "llm-strategist", stopBps: 2_500, takeBps: 2_000, fast: false, basket: new Set(["NVDA", "AAPL"]), ...o });
/** What the page says beside this coin. It only says it where nothing was said once for all of them. */
const ruleOf = (h: Parameters<typeof ofOne>[0], f: RuleFacts, covered = true) => { assert.equal(ruleOnce(f), null, "said beside each"); return ofOne(h, f, covered); };
type Held = { symbol: string; token: `0x${string}`; worth: number; cost: number | null; old?: boolean; floor?: number | null };

/** What the worker itself does with this bag, one look: the names it sells, and how much of each. */
async function sells(f: RuleFacts, held: Held[], shut = false): Promise<Map<string, bigint>> {
  const opts: StrategyBuildOpts = {
    swapRouter: ROUTER, usdg6, basketSymbols: [...f.basket!], assetMode: "all", trencherFastEnabled: !!f.fast, buyPerTickUsdg: 25, idleFloorUsdg: 50, gapEnterBudgetUsdg: 75,
    takeProfitBps: f.takeBps ?? 0, strategistStopLossBps: f.stopBps ?? 0, llm: { creds: null, intervalMin: 30, maxActionUsdg: 50 },
  } as unknown as StrategyBuildOpts;
  const snap: Snapshot = {
    cashUsdg: 0n, vaultUsdg: 0n, ethWei: 10n ** 16n, prices: new Map(), pausedTokens: new Set(), staleFeeds: new Set(shut ? held.map((h) => h.symbol) : []), sequencerUp: true, spendHeadroomUsdg: 10n ** 12n, perTradeCapUsdg: 10n ** 12n,
    holdings: new Map(held.map((h) => [h.symbol, { token: h.token, rawBalance: 10n ** 18n, valueUsdg: usdg6(h.worth), priceStale: !!h.old, costUsdg: h.cost === null ? null : usdg6(h.cost), stopFloorBps: h.floor ?? null }])),
  };
  const log = console.log; console.log = () => undefined;
  try {
    const tick = await buildStrategy(f.way!, opts).tick(snap), out = new Map<string, bigint>(), intents = Array.isArray(tick) ? tick : tick.intents;
    for (const i of intents) if (i.kind === "swap") { const h = held.find((x) => x.token === i.sellToken); if (h) out.set(h.symbol, i.sellAmountRaw); } return out;
  } finally { console.log = log; }
}
const seen = (h: Held) => ({ symbol: h.symbol, kind: "coin" as const, worthUsd: h.worth, costUsd: h.cost, old: !!h.old, curve: false, floorBps: h.floor && h.floor > 0 ? h.floor : null });
const one = (o: Partial<Held> = {}): Held => ({ symbol: "PEPE", token: COIN, worth: 10, cost: 10, ...o });
const ALL = 10n ** 18n;

describe("what sells a coin by itself", () => {
  for (const [name, f, floor] of [
    ["the owner's own floor", facts(), null], ["the floor set at the buy", facts(), 4_000], ["a floor of nothing set at the buy", facts(), 0], ["no ceiling", facts({ takeBps: 0 }), null], ["no floor", facts({ stopBps: 0 }), 4_000], ["Steady Basket", facts({ way: "steady-basket" }), 4_000],
  ] as [string, RuleFacts, number | null][]) it(`names the place where the worker sells all of it: ${name}`, async () => {
    const rule = ruleOf(seen(one({ floor })), f), fall = rule.key === "both" || rule.key === "fall" ? rule.at : null, rise = rule.key === "both" ? rule.rise : rule.key === "rise" ? rule.at : null;
    assert.ok(fall !== null || rise !== null, rule.key);
    if (fall !== null) {
      const at = 10 * (1 - fall / 10_000); assert.equal((await sells(f, [one({ floor, worth: at })])).get("PEPE"), ALL, "sold there"); assert.equal((await sells(f, [one({ floor, worth: at + 0.02 })])).size, 0, "and not before");
      assert.equal(ruleOf(seen(one({ floor, worth: at })), f).key, "fallPast");
    } else assert.equal((await sells(f, [one({ floor, worth: 0.01 })])).size, 0, "no floor is named and there is none");
    if (rise !== null) {
      const at = 10 * (1 + rise / 10_000); assert.equal((await sells(f, [one({ floor, worth: at })])).get("PEPE"), ALL, "sold there"); assert.equal((await sells(f, [one({ floor, worth: at - 0.02 })])).size, 0, "and not before");
      assert.equal(ruleOf(seen(one({ floor, worth: at })), f).key, "risePast");
    } else assert.equal((await sells(f, [one({ floor, worth: 900 })])).size, 0, "no ceiling is named and there is none");
  });

  it("promises nothing where a rule cannot move: no cost, an old price", async () => {
    for (const way of ["llm-strategist", "steady-basket"]) {
      const f = facts({ way });
      assert.equal(ruleOf(seen(one({ cost: null })), f).key, "noCost"); assert.equal(ruleOf(seen(one({ old: true })), f).key, "oldPrice"); assert.equal(ruleOf({ ...seen(one({})), worthUsd: null }, f, true).key, "oldPrice", "a price nobody read");
      for (const worth of [0.01, 900]) { assert.equal((await sells(f, [one({ cost: null, worth })])).size, 0); assert.equal((await sells(f, [one({ old: true, worth })])).size, 0); }
    }
  });

  it("says that no rule sells where none does, at any price", async () => {
    for (const f of [facts({ stopBps: 0, takeBps: 0 }), facts({ way: "steady-basket", takeBps: 0 }), facts({ way: "dip-hunter" }), facts({ way: PERPS_ONLY_STRATEGY })]) {
      assert.match(ruleOf(seen(one()), f).key, /^none/, f.way!);
      for (const worth of [0.01, 10, 900]) assert.equal((await sells(f, [one({ worth }), { symbol: "NVDA", token: NVDA.address, worth, cost: 10 }])).size, 0, `${f.way} at ${worth}`);
    }
  });

  it("Weekend Gap: what is on its list goes, all of it, once the market is open, and nothing else", async () => {
    const f = facts({ way: "weekend-gap" }), listed: Held = { symbol: "NVDA", token: NVDA.address, worth: 10, cost: 10 };
    assert.equal(ruleOf(seen(listed), f).key, "open"); assert.equal(ruleOf(seen(one()), f).key, "none");
    assert.deepEqual([...await sells(f, [listed, one()])], [["NVDA", ALL]]); assert.equal((await sells(f, [listed, one()], true)).size, 0, "shut: it waits");
  });

  it("Even Keel: sells only what is over, and only from its list", async () => {
    const f = facts({ way: "even-keel" }), high: Held = { symbol: "NVDA", token: NVDA.address, worth: 60, cost: 10 }, low: Held = { symbol: "AAPL", token: AAPL.address, worth: 20, cost: 20 };
    assert.equal(ruleOf(seen(high), f).key, "trim"); assert.equal(ruleOf(seen(one()), f).key, "none");
    const got = await sells(f, [high, low, one({ worth: 900 })]); assert.deepEqual([...got.keys()], ["NVDA"]); assert.ok(got.get("NVDA")! < ALL, "a part of it, never all");
  });

  it("the hunt's words are the hunt's own numbers", () => {
    assert.deepEqual([TRENCHER_DEFAULTS.takeProfitBps, TRENCHER_DEFAULTS.stopLossBps, TRENCHER_DEFAULTS.maxHoldSec], [10_000, 3_500, 3 * 86_400]); assert.match(HILLS.ruleHuntSlow, /doubles.*about a third.*3 days/);
    assert.deepEqual([TRENCHER_FAST.takeProfitBps, TRENCHER_FAST.stopLossBps, TRENCHER_FAST.maxHoldSec], [2_000, 1_000, 30 * 60]); assert.match(HILLS.ruleHuntFast, /a fifth.*a tenth.*30 minutes/);
    assert.deepEqual([false, true, null].map((fast) => ruleOnce(facts({ way: "trencher", fast }))), ["huntSlow", "huntFast", "unread"]);
    for (const w of [HILLS.ruleHuntSlow, HILLS.ruleHuntFast]) assert.match(w, /^What I bought on the hunt, .* No rule sells the rest\.$/);
  });

  it("knows every way the worker can run, and promises nothing for one it does not", () => {
    for (const way of BUILTIN_STRATEGIES) assert.notEqual(ruleOnce(facts({ way })), "unknown", way);
    for (const way of ["my-own-file", "", null]) assert.equal(ruleOnce(facts({ way })), "unknown");
  });

  it("names a percentage only while real money trades, for a coin that is not on its curve, and with the settings read", () => {
    for (const state of ["blocked", "idle", "checking", "not-running"] as const) assert.equal(ruleOnce(facts({ state })), "off", state);
    assert.equal(ruleOnce(facts({ state: "paper" })), "practice"); assert.equal(ruleOnce(facts({ still: true })), "off"); assert.equal(ruleOnce(facts({ still: true, state: "paper" })), "off");
    assert.equal(ruleOnce(facts({ stopBps: null, takeBps: null })), "unread"); assert.equal(ruleOnce(facts({ way: "steady-basket", stopBps: null })), null, "it never reads a floor"); assert.equal(ruleOnce(facts({ way: "even-keel", basket: null })), "unread");
    const said = (h: object, covered = true) => ruleOf({ ...seen(one()), ...h }, facts(), covered).key;
    assert.deepEqual([said({ curve: true }), said({ curve: null }), said({}, false), said({ kind: "thinking" })], ["curve", "venue", "uncovered", "none"]);
  });

  it("the settings it goes by are the ones the worker hands on", () => {
    const text = readFileSync(new URL("../../../../../../worker/src/strategies/registry.ts", import.meta.url), "utf8");
    assert.ok(text.includes("stopLossBps: opts.strategistStopLossBps ?? 0,")); assert.ok(text.includes("takeProfitBps: opts.takeProfitBps ?? 0,"));
  });
});
