import assert from "node:assert/strict";
import { test } from "node:test";
import { CASH, STOCK_TOKENS } from "@merrymen/core";
import { canBuy, COIN_CODES, SAID_FIRST, SAID_LAST, type WayIn } from "./can-buy";
import { judgeEligibility, type EligibilityView } from "./services/eligibility";
import { localTokenFacts } from "./services/market-intel";
import { WHY_CODES, why, type WhyCode } from "./why-quiet";

/**
 * The agent's reasons that refuse no order: its own hunting, its thinking, the
 * age of a price, and what it did today. A new reason fails here until somebody
 * has decided which of the three it is.
 */
const REFUSES_NOTHING: readonly WhyCode[] = [
  "too-little-cash", "stocks-only", "new-coins-off", "nothing-fits", "coins-locked", "own-key-failing",
  "prices-stuck", "coins-unread", "some-coins-unread", "records-late", "thinking-failed",
  "energy-spent", "savings-day", "savings-network", "savings-unread", "savings-coins", "market-shut", "prices-old", "fetching-cash", "no-coin-passed", "looked-and-held", "checks-said-wait", "undecided", "nothing-to-do",
  "turned-back", "no-price", "did-not-land", "waiting-for-chain", "decided-not-sent", "traded", "nothing-recorded",
];

test("every reason to be quiet is placed: said first, said last, or no reason to refuse an order", () => {
  const placed = [...Object.keys(SAID_FIRST), ...Object.keys(SAID_LAST), ...REFUSES_NOTHING];
  assert.deepEqual([...placed].sort(), [...WHY_CODES].sort());
});

test("a button only where the job is the owner's", () => {
  for (const [code, fix] of [...Object.entries(SAID_FIRST), ...Object.entries(SAID_LAST)] as Array<[WhyCode, string | null]>) {
    assert.equal(why(code, false).whose === "owner", fix !== null, code);
  }
});

test("a coin's codes are never an agent's codes, so one word never has two sentences", () => {
  assert.deepEqual(COIN_CODES.filter((code) => (WHY_CODES as readonly string[]).includes(code)), []);
});

const COIN = `0x${"9d".repeat(20)}`, FLOOR = 25_000;
/** A coin its owner has not allowed: what would be offered is the list and a signature. */
const asked = (way: WayIn | null | undefined, o: { address?: string; scout?: number; reasons?: WhyCode[]; pass?: string[] } = {}) => {
  const checks = ["grant_can_sell", "watched_by_agent"].map((check) => ({ check, result: o.pass?.includes(check) ? "pass" : "fail" }));
  const view = { address: o.address ?? COIN, flags: [], checks: [...checks, { check: "trencher_route", result: "fail" }, { check: "class_route", result: "fail" }, { check: "price_guard", result: "pass" }, { check: "scout_budget", result: "not_applicable" }, ...["asset_mode", "trading_not_paused", "permission_current"].map((check) => ({ check, result: "pass" }))], settings_used: { asset_mode: "both", scout_enabled: o.scout !== undefined, scout_budget_usdg: o.scout ?? null } } as unknown as EligibilityView;
  return canBuy(view, (o.reasons ?? []).map((code) => why(code, false)), { onCurve: false, reserveUsd: 900_000 }, FLOOR, way);
};
const ALLOWED = ["grant_can_sell", "watched_by_agent"];

test("a coin no agent can get at says so before anybody is asked to sign or to add it, and there is nothing to press", () => {
  for (const o of [{}, { pass: ALLOWED }, { reasons: ["never-signed"] as WhyCode[] }, { reasons: ["no-cash"] as WhyCode[], scout: 50 }]) {
    const { code, can, whose, fix } = asked(null, o);
    assert.deepEqual([code, can, whose, fix], ["no-way-in", "no", "nobody", null]);
  }
});

test("where the way in is not known, nothing changes", () => {
  assert.equal(asked(undefined).code, "not-allowed");
  assert.equal(asked(undefined, { reasons: ["never-signed"] }).code, "never-signed");
  assert.equal(asked({ sizeUsd: null }).code, "not-allowed", "found, and nobody measured it yet");
});

test("the pool an agent would use counts, not the biggest one", () => {
  const allowed = (sizeUsd: number, scout?: number) => asked({ sizeUsd }, { pass: ALLOWED, scout }).code; // while another pool holds $900,000
  assert.equal(allowed(FLOOR), "ready");
  assert.equal(allowed(5_973), "not-checked", "little money can be deep enough where the price stands, so it is no certain no");
  assert.equal(allowed(5_973, 50), "ready", "this owner allows coins without a trusted price");
  assert.equal(allowed(5_973, 0), "not-checked", "allowed with no money for it is not allowed");
  assert.equal(asked({ sizeUsd: 5_973 }).code, "not-allowed");
});

test("what is not a coin to buy, and our own stocks, are never judged by it", () => {
  assert.equal(asked(null, { address: CASH.USDG.toLowerCase() }).code, "my-dollars");
  const stock = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!.address.toLowerCase();
  for (const way of [null, { sizeUsd: 1 }]) assert.equal(asked(way, { address: stock }).code, "old-permission");
});

test("an assistant is told the same: no agent can buy it, and nothing of a list or a signature", () => {
  const judged = (way: WayIn | null | undefined, address = COIN) => judgeEligibility({
    address, way, agent: { account: `0x${"a1".repeat(20)}`, chainId: 4663, expiresAt: 2_000_000_000, features: ["tradeable-v2"], grantTokens: [] },
    settings: null, facts: localTokenFacts(address, []), mode: "live", now: 1_800_000_000,
  });
  const none = judged(null), about = (v: EligibilityView) => v.checks.filter((c) => c.check === "way_in").map((c) => c.result);
  assert.deepEqual([about(none), none.executable.state, none.executable.reasons.length], [["fail"], "no", 1]);
  assert.match(none.executable.reasons[0]!, /no agent can buy it/);
  for (const c of none.checks) if (c.check !== "way_in") assert.doesNotMatch(c.detail, /re-sign|can add it/, `${c.check}: ${c.detail}`);
  for (const way of [undefined, { sizeUsd: 6 }]) { assert.deepEqual(about(judged(way)), [], "nothing known against it, nothing said"); assert.match(JSON.stringify(judged(way).checks), /re-signing the permission would cover it/); }
  assert.deepEqual(about(judged(null, STOCK_TOKENS.find((t) => t.symbol === "NVDA")!.address.toLowerCase())), []);
});
