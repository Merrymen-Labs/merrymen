import assert from "node:assert/strict";
import test from "node:test";
import { REJECT_RULES, WITHHELD_REJECT_RULES, rejectRuleRemedy } from "@merrymen/thesis";
import { REFUSED, refusedKey, remedyFor, type RefusedRule } from "./refusals";

const RULES = [...REJECT_RULES, ...Object.keys(WITHHELD_REJECT_RULES)], WRITTEN = Object.keys(REFUSED) as RefusedRule[];

test("every rule that can turn an order back has a sentence, and only those", () => {
  assert.deepEqual(RULES.filter((r) => !refusedKey(r)), []); assert.deepEqual(WRITTEN.filter((r) => !RULES.includes(r)), []);
  assert.equal(refusedKey("constructor"), null); assert.equal(refusedKey(null), null); assert.equal(refusedKey("a-rule-from-tomorrow"), null);
});
test("a refusal is said plainly, by the agent, and never by its internal name", () => {
  for (const r of WRITTEN) { const s = REFUSED[r]; assert.ok(s.length <= 100, `${r}: ${s.length} letters`); assert.match(s, /^[A-Z].*\.$/, r); if (r.includes("-")) assert.ok(!s.toLowerCase().includes(r), r); assert.doesNotMatch(s, /\b(failed|USDG|bundler|adapter|nonce|calldata|slot|epoch|the agent|its owner)\b/i, r); }
});
test("what can be done is offered only where the worker's own list has something to do", () => {
  for (const r of WRITTEN) if (remedyFor(r)) assert.ok(rejectRuleRemedy(r), r);
  // These wait for somebody else, or pass by themselves. An owner who is sent to sign again only pays a fee.
  for (const r of ["not-armed", "no-executor", "rollout-hold", "real-trading-not-open", "sells-only", "enable-too-wide", "daily-cap", "drawdown-breaker", "per-trade-cap", "sell-locked"]) assert.equal(remedyFor(r), null, r);
});
