/**
 * THE TABLE AGAINST THE STRATEGIES THEMSELVES.
 *
 * Every way is built here by the worker's own registry, over settings that
 * write down who asked for them. A control the table calls read must be asked
 * for; one it calls unread must never be. What a way reads outside the registry
 * is pinned to the line in worker/src/index.ts that reads it.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { RISK_LEVELS, RISK_PROFILES } from "../../../../../packages/core/src/index";
import { BUILTIN_STRATEGIES, buildStrategy, type StrategyBuildOpts } from "../../../../../worker/src/strategies/registry";
import { TRENCHER_DEFAULTS, TRENCHER_FAST } from "../../../../../worker/src/strategies/trencher";
import {
  DIALS, DIP_HUNTER_DIP_PCT, EVEN_KEEL_BAND_PCT, EVERY_WAY, HUNT, huntBuyUsdg, isWay, LEVEL_WRITES, levelChanges, WAY_IDS, wayReads, WAYS, type Dial,
} from "./reads";

const text = (path: string) => readFileSync(new URL(`../../../../../${path}`, import.meta.url), "utf8");

/** What the registry calls each control. */
const HANDED: Partial<Record<Dial, string>> = {
  basketSymbols: "basketSymbols", assetMode: "assetMode", buyPerTickUsdg: "buyPerTickUsdg", idleFloorUsdg: "idleFloorUsdg",
  gapEnterBudgetUsdg: "gapEnterBudgetUsdg", takeProfitBps: "takeProfitBps", strategistStopLossBps: "strategistStopLossBps",
  trencherFastEnabled: "trencherFastEnabled", llmMaxActionUsdg: "llm.maxActionUsdg", llmIntervalMin: "llm.intervalMin", deskEnabled: "llm.desk",
};

/**
 * What the hunt reads outside the registry, and the line of the worker that reads it.
 * The candidates it is given are none at all on stocks only, and none for real while it may not spend.
 */
const OUTSIDE: Array<{ way: string; dial: Dial; line: string }> = [
  { way: "trencher", dial: "assetMode", line: `if (cfg.assetMode === "stocks") {` },
  { way: "trencher", dial: "trencherLiveEnabled", line: "if (!paperActive() && !cfg.trencherLiveEnabled) {" },
];

function watched(name: string) {
  const asked = new Set<string>();
  const spy = <T extends object>(value: T, under = ""): T => new Proxy(value, {
    get(target, key, self) {
      if (typeof key === "string") asked.add(under + key);
      return Reflect.get(target, key, self);
    },
  });
  const opts: StrategyBuildOpts = {
    swapRouter: "0x0000000000000000000000000000000000000001",
    usdg6: (v) => BigInt(Math.round(v * 1e6)),
    basketSymbols: ["AAPL", "NVDA"], assetMode: "all", trencherFastEnabled: true,
    buyPerTickUsdg: 25, idleFloorUsdg: 50, gapEnterBudgetUsdg: 75, takeProfitBps: 2_000, strategistStopLossBps: 2_500,
    llm: spy({
      creds: { provider: "groq", transport: "openai", baseUrl: "http://127.0.0.1:9", apiKey: "not-a-key", model: "none", vision: false },
      intervalMin: 30, maxActionUsdg: 50, desk: { recall: async () => "", maxSteps: 4 },
    }, "llm."),
  };
  // The strategist also names its model, in brackets.
  assert.equal(buildStrategy(name, spy(opts)).name.replace(/\(.*\)$/, ""), name, `${name} is really built, not something else in its place`);
  return asked;
}

describe("which control each way of trading reads", () => {
  it("knows every way the worker can run, and no other", () => {
    assert.deepEqual([...WAY_IDS].sort(), [...BUILTIN_STRATEGIES].sort());
    assert.deepEqual(Object.keys(WAYS).sort(), [...WAY_IDS].sort());
    for (const unknown of ["perps-only", "my-own-file", "", null, undefined]) {
      assert.equal(isWay(unknown), false);
      assert.deepEqual(DIALS.filter((dial) => wayReads(unknown, dial)), [], "a way we do not know is promised nothing");
    }
  });

  for (const way of WAY_IDS) {
    it(`${way}: says read exactly where the worker reads`, () => {
      const asked = watched(way);
      for (const dial of DIALS) {
        const handed = HANDED[dial];
        const reads = (handed !== undefined && asked.has(handed)) || OUTSIDE.some((o) => o.way === way && o.dial === dial);
        assert.equal(wayReads(way, dial), reads, `${way} ${reads ? "reads" : "never reads"} ${dial}`);
      }
    });
  }

  it("the hunt's two outside reads are in the worker, inside what hands it its coins", () => {
    const worker = text("worker/src/index.ts");
    const from = worker.indexOf("async function trenchCandidates(): Promise<Candidate[]> {");
    assert.ok(from > 0, "the hunt's coins come from trenchCandidates");
    const body = worker.slice(from, worker.indexOf("const nowSec = Math.floor(Date.now() / 1000);", from));
    for (const { line } of OUTSIDE) assert.ok(body.includes(line), line);
    assert.match(worker, /candidates: trenchCandidates,/);
  });

  it("the sizes and the exits reach a strategy through the registry and by no other road", () => {
    // One line hands each over. A second reader in the worker would make this table wrong without a word.
    const worker = text("worker/src/index.ts");
    for (const dial of ["buyPerTickUsdg", "idleFloorUsdg", "gapEnterBudgetUsdg"]) {
      const lines = worker.split("\n").filter((line) => new RegExp(`\\b(?:c|cfg)\\.${dial}\\b`).test(line)).map((line) => line.trim());
      assert.deepEqual(lines, [`${dial}: c.${dial},`], dial);
    }
  });

  it("every way swaps under the two price guards, and chat orders under their own ceiling", () => {
    assert.deepEqual([...EVERY_WAY], ["slippageBps", "maxImpactBps", "tickSeconds", "telegramMaxActionUsdg"]);
    const worker = text("worker/src/index.ts");
    assert.ok(worker.includes("const minOut = minOutWithSlippage(quote.amountOut, cfg.slippageBps);"));
    assert.ok(worker.includes("const verdict = judgeImpact({ bps: impact, maxBps: cfg.maxImpactBps, isExit });"));
    assert.ok(worker.includes("ceilingUsdg: cfg.telegramMaxActionUsdg }"));
    assert.ok(text("worker/src/telegram/service.ts").includes("maxActionUsdg: cfg.telegramMaxActionUsdg,"));
  });

  it("the hunt's own numbers are the worker's", () => {
    const own = (cfg: typeof TRENCHER_FAST) => ({
      buyUsdg: Number(cfg.perEntryUsdg) / 1e6, upPct: cfg.takeProfitBps / 100, downPct: cfg.stopLossBps / 100, holdMinutes: cfg.maxHoldSec / 60,
    });
    const { everyBuyNeedsBrain: fastBrain, ...fast } = HUNT.fast, { everyBuyNeedsBrain: slowBrain, ...slow } = HUNT.slow;
    assert.deepEqual(own(TRENCHER_FAST), fast);
    assert.deepEqual(own(TRENCHER_DEFAULTS), slow);
    // What the comment over HUNT says of both.
    for (const cfg of [TRENCHER_FAST, TRENCHER_DEFAULTS]) {
      assert.deepEqual([cfg.liquidityDrainFraction, cfg.minAgeSec, cfg.minLiquidityUsd, cfg.minFdvUsd], [0.5, 600, 25_000, 50_000]);
    }
    assert.deepEqual([TRENCHER_DEFAULTS.maxAgeSec, TRENCHER_DEFAULTS.maxFdvUsd], [86_400, 5_000_000]);
    assert.ok(TRENCHER_FAST.maxAgeSec > 1e12 && TRENCHER_FAST.maxFdvUsd === Number.POSITIVE_INFINITY, "fast exits set no upper bound on either");
    const registry = text("worker/src/strategies/registry.ts");
    assert.ok(registry.includes("cfg: opts.trencherFastEnabled ? TRENCHER_FAST : TRENCHER_DEFAULTS,"));
    assert.ok(registry.includes("brainRequired: opts.trencherFastEnabled === true,"));
    assert.deepEqual([fastBrain, slowBrain], [true, false]);
  });

  it("the most one AI trade may use holds a hunt's buy only with fast exits on, and only below its own size", () => {
    assert.equal(huntBuyUsdg(true, 50), 2.5);
    assert.equal(huntBuyUsdg(true, 1), 1);
    assert.equal(huntBuyUsdg(false, 1), 5);
    assert.match(text("worker/src/index.ts"),
      /brainOrder: \(symbol, token, price8, held\) => trenchBrain\.take\(symbol, token, price8, earlyEntryBound\(Math\.min\(c\.llmMaxActionUsdg,/);
    const hunt = text("worker/src/strategies/trencher.ts");
    assert.ok(hunt.includes("const brain = deps.brainRequired ? deps.brainOrder?.(c.symbol, c.token, c.price8, false) : null;"));
    assert.ok(hunt.includes("if (approved < size) size = approved;"));
  });

  it("Even Keel's band and Dip Hunter's dip are the registry's", () => {
    const registry = text("worker/src/strategies/registry.ts");
    assert.ok(registry.includes(`bandBps: ${EVEN_KEEL_BAND_PCT * 100},`));
    assert.ok(registry.includes(`minDipBps: ${DIP_HUNTER_DIP_PCT * 100},`));
  });

  it("a level writes six settings, and for each way changes what that way reads and the two price guards", () => {
    for (const level of RISK_LEVELS) assert.deepEqual(Object.keys(RISK_PROFILES[level].settings), [...LEVEL_WRITES]);
    const guards = ["slippageBps", "maxImpactBps"];
    assert.deepEqual(levelChanges("steady-basket"), ["takeProfitBps", "buyPerTickUsdg", ...guards]);
    assert.deepEqual(levelChanges("llm-strategist"), ["strategistStopLossBps", "takeProfitBps", "llmMaxActionUsdg", ...guards]);
    assert.deepEqual(levelChanges("even-keel"), ["buyPerTickUsdg", ...guards]);
    assert.deepEqual(levelChanges("dip-hunter"), ["buyPerTickUsdg", ...guards]);
    for (const way of ["weekend-gap", "trencher", "my-own-file"]) assert.deepEqual(levelChanges(way), guards);
    // No level is small enough to reach the hunt's own size, so none of them moves it.
    for (const level of RISK_LEVELS) assert.equal(huntBuyUsdg(true, RISK_PROFILES[level].settings.llmMaxActionUsdg), HUNT.fast.buyUsdg);
  });

  it("what a way sells for fits what it reads", () => {
    for (const way of WAY_IDS) {
      const { sells } = WAYS[way];
      assert.equal(wayReads(way, "takeProfitBps"), sells === "up" || sells === "both", way);
      assert.equal(wayReads(way, "strategistStopLossBps"), sells === "both", way);
      assert.match(WAYS[way].instead, /^[A-Z][^—]*\.$/, `${way} has a plain sentence for a control it does not read`);
    }
  });
});
