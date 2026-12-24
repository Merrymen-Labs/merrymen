/**
 * THE FIRST DEPOSIT, UNTIL ITS RECEIPTS ARE READ (first-funding.ts).
 *
 * Two things went wrong together when the first look at a new account's money
 * failed. The strategy bought in the same tick, which ended the only chance to
 * book the deposit; and with nothing booked the breaker's peak was zero plus
 * whatever the coins had once been worth, so a 30 USDG account past a 20% loss
 * limit went on buying. A review drill did it with the real worker.
 *
 * Held here: the wait and its end, what the wall does with it, that it is one
 * piece of news for the owner and never a post, and the three lines of main()
 * that no test can boot, read over the source with comments stripped.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { tickRatchets, type TickPlan } from "./command-wake";
import { classifyStage } from "./decision-funnel";
import { FIRST_FUNDING_WAIT_MS, firstFundingWait, type FirstFundingLook } from "./first-funding";
import { heldBreakerObservationUsdg } from "./flow-inference";
import { ACCOUNT_WIDE_RULES } from "./owner-refusal";
import { checkPolicy, type AgentLimits, type AgentState, type TradeIntent } from "./policy";
import { renderWhy, publishesIdle } from "./strategies/reasons";
import { entryBrake, type Snapshot } from "./strategies/types";
import { ACCOUNT_HALT_RULES, publicationNarrowing, rejectRuleLabel, rejectRuleRemedy } from "./thesis-policy";

const T = 1_800_000_000_000;
const u = (n: number) => BigInt(Math.round(n * 1e6));
const look = (over: Partial<FirstFundingLook> = {}): FirstFundingLook =>
  ({ open: true, held: true, cashUsdg: u(30), equityUsdg: u(30), nowMs: T, ...over });

describe("how long a buy waits for the first deposit", () => {
  it("from the look that first saw the money unproved, and not a minute past the end", () => {
    const first = firstFundingWait(null, look());
    assert.deepEqual(first, { sinceMs: T, waits: true });
    assert.equal(firstFundingWait(first.sinceMs, look({ nowMs: T + FIRST_FUNDING_WAIT_MS - 1 })).waits, true);
    const last = firstFundingWait(first.sinceMs, look({ nowMs: T + FIRST_FUNDING_WAIT_MS }));
    assert.deepEqual(last, { sinceMs: T, waits: false }, "an agent whose proof cannot be made still trades");
    assert.ok(FIRST_FUNDING_WAIT_MS >= 10 * 60_000 && FIRST_FUNDING_WAIT_MS <= 60 * 60_000, "several hosted looks, and never a day");
  });

  it("ends the moment the receipts are in, and does not start for an account that never had the licence", () => {
    assert.deepEqual(firstFundingWait(T, look({ open: false, held: false })), { sinceMs: null, waits: false });
    assert.deepEqual(firstFundingWait(null, look({ open: false })), { sinceMs: null, waits: false });
  });

  it("an unfunded account waits for nothing and starts no clock, so the wait is counted from the money", () => {
    const empty = firstFundingWait(null, look({ cashUsdg: 0n, equityUsdg: 0n }));
    assert.deepEqual(empty, { sinceMs: null, waits: false });
    assert.equal(firstFundingWait(empty.sinceMs, look({ nowMs: T + 5 * FIRST_FUNDING_WAIT_MS })).waits, true);
  });

  it("AN ACCOUNT THAT HOLDS MORE THAN CASH IS PAST THE PROOF, so it waits for nothing", () => {
    assert.equal(firstFundingWait(null, look({ equityUsdg: u(31) })).waits, false);
  });

  it("nor does a look that explained its cash: there is no unproved money in it", () => {
    assert.deepEqual(firstFundingWait(null, look({ held: false })), { sinceMs: null, waits: false });
  });

  it("and looks like that neither restart the clock nor stop it: the wait has one end", () => {
    let w = firstFundingWait(null, look());
    w = firstFundingWait(w.sinceMs, look({ equityUsdg: u(31), nowMs: T + 60_000 }));
    assert.deepEqual(w, { sinceMs: T, waits: false });
    w = firstFundingWait(w.sinceMs, look({ nowMs: T + FIRST_FUNDING_WAIT_MS + 1 }));
    assert.equal(w.waits, false);
  });
});

// ── the wall ────────────────────────────────────────────────────────────────

const ROUTER = "0x1111111111111111111111111111111111111111" as const;
const VAULT = "0x2222222222222222222222222222222222222222" as const;
const USDG = "0x3333333333333333333333333333333333333333" as const;
const AAPL = "0x4444444444444444444444444444444444444444" as const;
const HOME = "0x7777777777777777777777777777777777777777" as const;
const limits = {
  perTradeUsdg: u(50), dailyUsdg: u(500), maxDrawdownBps: 2_000, expiresAt: 2_000_000_000, maxOpsPerDay: 24,
  allowedTargets: [ROUTER, VAULT, USDG], allowedAssets: [USDG, AAPL], cashToken: USDG,
} as unknown as AgentLimits;
const state = (over: Partial<AgentState> = {}): AgentState => ({
  spentTodayUsdg: 0n, opsToday: 0, highWaterMarkUsdg: 0n, equityUsdg: u(30), equityKnown: true, nowSec: 1_800_000_000, ...over,
});
const swap = (sell: `0x${string}`, buy: `0x${string}`, usdg = 5): TradeIntent =>
  ({ kind: "swap", target: ROUTER, sellToken: sell, buyToken: buy, sellAmountRaw: u(usdg), notionalUsdg: u(usdg) }) as TradeIntent;
const deposit = { kind: "vault-deposit", target: VAULT, amountUsdg: u(5) } as TradeIntent;
const ruleOf = (i: TradeIntent, s: AgentState) => {
  const v = checkPolicy(i, limits, s);
  return v.ok ? "ok" : v.rule;
};

describe("the wall, while the first deposit is unproved", () => {
  it("refuses a buy and a vault deposit by name, and lets every exit through", () => {
    assert.equal(ruleOf(swap(USDG, AAPL), state()), "ok", "the fixture is a buy the wall allows");
    assert.equal(ruleOf(deposit, state()), "ok");
    assert.equal(ruleOf(swap(USDG, AAPL), state({ fundingUnproved: true })), "funding-unproved");
    assert.equal(ruleOf(deposit, state({ fundingUnproved: true })), "funding-unproved");
    assert.equal(ruleOf(swap(AAPL, USDG), state({ fundingUnproved: true })), "ok");
    assert.equal(ruleOf({ kind: "transfer", target: USDG, recipient: HOME, amountUsdg: u(5) }, state({ fundingUnproved: true })), "ok");
  });

  it("a cap the trade breaks is still named first, and false refuses nothing", () => {
    assert.equal(ruleOf(swap(USDG, AAPL, 60), state({ fundingUnproved: true })), "per-trade-cap");
    assert.equal(ruleOf(swap(USDG, AAPL), state({ fundingUnproved: false })), "ok");
  });
});

describe("one piece of news for the owner, and never a post", () => {
  it("a strategy proposes no buy, after the breaker and an unread holding, and says why in words", () => {
    const snap = (over: Partial<Snapshot>) => over as Snapshot;
    assert.deepEqual(entryBrake(snap({ fundingUnproved: true })), { code: "funding-unproved" });
    assert.equal(entryBrake(snap({ fundingUnproved: true, drawdown: { bps: 2_500, limitBps: 2_000 } }))?.code, "breaker-tripped");
    assert.equal(entryBrake(snap({ fundingUnproved: true, unreadHeld: new Set(["X"]) }))?.code, "holding-unread");
    assert.equal(entryBrake(snap({})), undefined);
    const said = renderWhy({ code: "funding-unproved" });
    assert.match(said, /^nothing bought yet — my first deposit is still being checked/);
    assert.match(said, /half an hour at most$/);
    assert.ok(said.length < 220, `over the /why truncation point: ${said.length}`);
    assert.equal(publishesIdle({ code: "funding-unproved" }), false);
  });

  it("one line whichever coin was proposed; out of the public feed; not a loss and not a spent budget", () => {
    assert.ok(ACCOUNT_WIDE_RULES.has("funding-unproved"));
    assert.ok((ACCOUNT_HALT_RULES as readonly string[]).includes("funding-unproved"));
    assert.ok(publicationNarrowing("d", "t").args.includes("funding-unproved"));
    assert.equal(classifyStage({ kind: "policy", rule: "funding-unproved" }).stage, "RESEARCH_INCOMPLETE");
    assert.equal(rejectRuleLabel("funding-unproved"), "its first deposit was still being checked, so nothing new was opened yet");
    assert.match(rejectRuleRemedy("funding-unproved") ?? "", /^Nothing to do\./);
  });
});

// ── the breaker's peak, through the same functions the tick calls ───────────

describe("THE LOSS LIMIT MEASURES FROM THE MONEY, before and after it is booked", () => {
  const plan = { kind: "regular", ratchets: true } as unknown as TickPlan;
  /** One live tick's lift, as index.ts composes it. `expected` is what the held look may not doubt. */
  const heldTick = (lift: bigint, mark: bigint, equity: bigint, cash: bigint, expected: bigint | null) =>
    tickRatchets(plan, {
      incomplete: false, curveMarked: 0, held: true,
      breakerObservationUsdg: heldBreakerObservationUsdg({ equityUsdg: equity, cashUsdg: cash, expectedCashUsdg: expected }),
    }).breakerLift(lift, mark, mark);
  const settledTick = (lift: bigint, mark: bigint) => tickRatchets(plan, { incomplete: false, curveMarked: 0 }).breakerLift(lift, mark, mark);
  const buyAt = (peak: bigint, equity: bigint) => ruleOf(swap(USDG, AAPL), state({ highWaterMarkUsdg: peak, equityUsdg: equity }));

  it("30 in and never proved, 20 bought, the coins halve: the next buy is refused past the 20% limit", () => {
    let lift = heldTick(0n, 0n, u(30), u(30), u(30));
    assert.equal(lift, u(30), "the first look already counts the money");
    lift = heldTick(lift, 0n, u(30), u(10), u(10));
    lift = heldTick(lift, 0n, u(20), u(10), u(10));
    assert.equal(lift, u(30));
    assert.equal(buyAt(0n + lift, u(20)), "drawdown-breaker");
    // The control: with the cash taken out, as it was, the peak was the coins alone.
    let old = heldTick(0n, 0n, u(30), u(30), null);
    old = heldTick(old, 0n, u(30), u(10), null);
    old = heldTick(old, 0n, u(20), u(10), null);
    assert.equal(old, u(20));
    assert.equal(buyAt(0n + old, u(20)), "ok", "the hole: a third of the money gone, and a buy goes out");
  });

  it("AND BOOKING IT STARTS THE LIFT AGAIN: left standing, the same money would count twice", () => {
    const lift = heldTick(0n, 0n, u(30), u(30), u(30));
    const booked = u(30);
    assert.equal(buyAt(booked + settledTick(0n, booked), u(30)), "ok");
    assert.equal(buyAt(booked + settledTick(lift, booked), u(30)), "drawdown-breaker", "the control: 60 against 30, with nothing lost");
  });
});

// ── main(), which no test can boot ──────────────────────────────────────────

describe("the tick's own lines", () => {
  const CODE = readFileSync(new URL("./index.ts", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .split(/\r?\n/)
    .map((l) => l.replace(/(^|[^:])\/\/.*$/, "$1"))
    .join("\n");
  const once = (needle: string | RegExp): number => {
    const hits = typeof needle === "string" ? CODE.split(needle).length - 1 : [...CODE.matchAll(new RegExp(needle, "g"))].length;
    assert.equal(hits, 1, `expected once: ${needle}`);
    return typeof needle === "string" ? CODE.indexOf(needle) : CODE.search(needle);
  };

  it("the breaker's held observation takes no cash out while the first funding is open", () => {
    once('expectedCashUsdg: flows === "held" && !firstFundingOpen() ? await heldCashBaseline(agentId) : balances.cashUsdg,');
    once("const firstFundingOpen = () => initialCapitalLicence !== null && !initialCapitalComplete;");
  });

  it("the lift starts again exactly where the money is booked", () => {
    assert.match(CODE, /if \(booked\.kind === "refused"\) throw new Error\(booked\.why\);\s*highWaterMarkUsdg = [^;]+;\s*initialCapitalComplete = true;\s*heldBreakerLiftUsdg = 0n;/);
  });

  it("the wait is decided on every live look, after the look and before anything is proposed, and the wall hears it", () => {
    const looked = once("const flows = await reconcileFlowsOrRetry(");
    const decided = once(/firstFunding = firstFundingWait\(firstFunding\.sinceMs, \{\s*open: firstFundingOpen\(\), held: flows === "held", cashUsdg: balances\.cashUsdg, equityUsdg, nowMs: Date\.now\(\),\s*\}\);/);
    const told = once("...(firstFunding.waits && !paper ? { fundingUnproved: true } : {}),");
    assert.ok(looked < decided && decided < told);
    once("fundingUnproved: firstFunding.waits && !paperActive(),");
  });
});
