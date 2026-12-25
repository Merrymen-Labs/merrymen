import assert from "node:assert/strict";
import test from "node:test";
import { autonomyOf, type AutonomyInput } from "@merrymen/core";
import { REJECT_RULES, WITHHELD_REJECT_RULES, ownerRejectRuleLabel } from "@merrymen/thesis";
import { why, WHY_CODES } from "@/lib/why-quiet";
import { readOwnerFeed } from "./owner-feed";
import { howElsewhere, isWell, lastDone, onItsWay, sentenceOf, type Facts, type Kind } from "./sentence";
import { PLACED, stopperOf } from "./stoppers";

const NOW = Date.UTC(2027, 0, 23, 14, 14), SEC = NOW / 1000, H = 3600, MIN = 60;
const USDG = "0x5fc5360d0400a0fd4f2af552add042d716f1d168", COIN = "0x12ab000000000000000000000000000000000001";
const at = (ago: number) => new Date(NOW - ago * 1000).toISOString().slice(0, 19).replace("T", " ");
const row = (o: Record<string, unknown> = {}) => ({ id: 7, kind: "swap", sell_token: USDG, buy_token: COIN, amount_usdg: 5, status: "landed", fill_side: "buy", symbol: "PEPE", tx_hash: "0xab", created_at: at(4 * MIN), reason: "Volume came back.", ...o });
const feed = (trades: unknown[], o: Record<string, unknown> = {}) => readOwnerFeed({ source: "sqlite", tenant: "0xme", trades, events: [], landed: trades.length, contributionsKnown: true, ...o });

/** An owner whose agent trades real money, with whatever is different about this one. */
function facts(o: Partial<Omit<Facts, "account" | "autonomy">> & { core?: Partial<AutonomyInput>; status?: Record<string, unknown>; exists?: boolean } = {}): Facts {
  const { core, status, exists = true, ...rest } = o;
  return {
    nowMs: NOW, accountFailed: false, owner: exists ? "live" : "none", silentSince: null, checked: false, stop: { phase: "idle", acceptedAt: null, askedAt: null }, feed: feed([row()]), books: "ok", why: null,
    account: { session: { hosted: true, address: "0xme" }, status: { exists, grant: { grantedAt: SEC - 30 * 86400, expiresAt: SEC + 12 * 86400 }, workerAliveAt: SEC - 40, gasSponsored: false, ...status } as never },
    autonomy: autonomyOf({ mode: "live", liveBlocker: null, ...core }), ...rest,
  };
}
const kind = (o: Parameters<typeof facts>[0] = {}): Kind => sentenceOf(facts(o)).kind;

test("nothing is claimed before it is known whose Home this is", () => {
  assert.equal(sentenceOf({ ...facts(), account: null }).kind, "reading");
  assert.equal(sentenceOf({ ...facts(), account: null, accountFailed: true }).kind, "unreached");
  assert.equal(kind({ exists: false, owner: "checking" }), "reading");
  for (const owner of ["none", "perps-only"] as const) assert.equal(kind({ exists: false, owner }), "visitor");
  // An outage is not a newcomer: no word about making an agent, and the thing to touch is trying again.
  assert.equal(sentenceOf({ ...facts(), account: null, accountFailed: true }).touch, "retry");
});

test("the last trade is said only once the chain, or the wall, has answered", () => {
  assert.equal(kind(), "bought");
  assert.equal(kind({ feed: feed([row({ status: "submitted" }), row({ id: 6, fill_side: "sell", sell_token: COIN, buy_token: USDG })]) }), "sold", "an order on its way does not take the sentence");
  assert.equal(onItsWay(feed([row({ status: "submitted" })]))?.id, 7);
  assert.equal(kind({ feed: feed([row({ status: "rejected", reject_rule: "daily-cap" })]) }), "refused");
  assert.equal(kind({ feed: feed([row({ status: "reverted" })]) }), "failed");
  assert.equal(kind({ feed: feed([row({ status: "dropped" })]) }), "dropped");
  assert.equal(kind({ feed: feed([row({ status: "a-new-word" }), row({ id: 6 })]) }), "bought", "a word nobody knows is no news");
  // Money parked, sent or set aside is not a trade.
  for (const other of ["vault-deposit", "vault-withdraw", "transfer", "energy-buy"]) assert.equal(kind({ feed: feed([row({ kind: other }), row({ id: 6, status: "reverted" })]) }), "failed", other);
});

test("practice is said once, by the sentence that is about a practice trade", () => {
  assert.equal(sentenceOf(facts()).practice, false);
  const s = sentenceOf(facts({ core: { mode: "paper" }, feed: feed([row({ status: "paper" })]) })); assert.equal(s.kind, "bought"); assert.equal(s.practice, true);
  assert.equal(sentenceOf(facts({ feed: feed([row({ status: "paper" })]) })).practice, true, "the trade's own word decides, not the agent's mode of today");
  assert.equal(lastDone(feed([row({ status: "paper" }), row({ id: 6 })]))?.id, 6, "a real one is never passed over for a practice one");
});

test("quiet, none this week and never traded are three different things", () => {
  assert.equal(kind({ feed: feed([row({ created_at: at(7 * H) })]) }), "quiet");
  assert.equal(kind({ feed: feed([row({ created_at: at(5 * H) })]) }), "bought");
  assert.equal(kind({ feed: feed([], { landed: 3 }) }), "no-trades");
  assert.equal(kind({ feed: feed([], { landed: 0 }) }), "never");
  assert.equal(kind({ feed: feed([], { landed: null }) }), "no-trades", "a count nobody could make is not a zero");
  assert.equal(kind({ feed: feed([row({ status: "submitted" })], { landed: 0 }) }), "no-trades", "one is on its way: not never");
  assert.equal(kind({ feed: null, books: "unread" }), "reading");
  assert.equal(kind({ feed: null, books: "unreadable" }), "unread");
  assert.equal(kind({ feed: null, books: "ok" }), "unread", "a feed with nothing in it says nothing about trades");
});

test("every way of being stopped has its own sentence, and the first true one wins", () => {
  const by: [Kind, Parameters<typeof facts>[0]][] = [
    ["ended", { core: { expired: true } }], ["picked", { core: { liveBlocker: "not-armed", mode: "idle" }, status: { grant: { grantedAt: SEC - 200, expiresAt: SEC + 9e5 } } }], ["old", { core: { liveBlocker: "dead-policy", mode: "idle" } }], ["chain", { core: { liveBlocker: "wrong-chain", mode: "idle" } }], ["wide", { core: { liveBlocker: "grant-too-wide", mode: "idle" } }],
    ["held", { core: { liveBlocker: "rollout-hold", mode: "idle" } }], ["not-open", { core: { liveBlocker: "real-trading-not-open", mode: "paper" } }], ["not-open", { core: { liveBlocker: "real-trading-not-open", mode: "idle" } }], ["no-executor", { core: { liveBlocker: "no-executor", mode: "idle" } }], ["switched-off", { core: { liveBlocker: "live-not-enabled", mode: "paper" } }],
    ["no-money", { core: { liveBlocker: "no-cash", mode: "idle", realCashUsd: 0 } }], ["no-money", { core: { liveBlocker: "no-cash", mode: "paper", realCashUsd: 0 } }], ["no-fee", { core: { liveBlocker: "no-gas", mode: "idle" } }], ["silent", { core: { workerSilentSince: SEC - 11 * H }, silentSince: SEC - 11 * H }],
  ];
  for (const [want, o] of by) { const s = sentenceOf(facts(o)); assert.equal(s.kind, want); assert.equal(s.last?.id, 7, `${want}: the last trade that happened stays one line below`); assert.equal(isWell(s), false); }
  // A money check goes before everything the agent says about itself, and a stop before the permission.
  for (const [, o] of by) assert.equal(kind({ ...o, checked: true }), "check");
  assert.equal(kind({ core: { expired: true }, stop: { phase: "accepted", acceptedAt: NOW - 5000, askedAt: null } }), "stopping");
});

test("a stop is accepted, and then it is so; a count or a doubt is neither", () => {
  const stop = (phase: Facts["stop"]["phase"]) => ({ stop: { phase, acceptedAt: phase === "accepted" ? NOW - 9000 : null, askedAt: NOW - 14_000 } });
  assert.equal(kind(stop("sending")), "stopping"); assert.equal(sentenceOf(facts(stop("accepted"))).atMs, NOW - 9000);
  for (const phase of ["idle", "counting", "unknown", "failed"] as const) assert.equal(kind(stop(phase)), "bought", phase);
  for (const owner of ["stopped-stored", "stopped-removed"] as const) { const s = sentenceOf(facts({ exists: false, owner })); assert.equal(s.kind, "stopped"); assert.equal(s.touch, "start"); assert.deepEqual(s.how, { pose: "sit", grey: true }); }
});

test("a permission that was just signed is never asked for again", () => {
  const just = { core: { liveBlocker: "not-armed", mode: "idle" } as const, status: { grant: { grantedAt: SEC - 200, expiresAt: SEC + 9e5 } } };
  assert.equal(sentenceOf(facts(just)).touch, null);
  // Twelve minutes later a fresh report should have seen it. A stale one proves nothing yet.
  const old = { grantedAt: SEC - 13 * MIN, expiresAt: SEC + 9e5 };
  assert.equal(kind({ ...just, status: { grant: old, workerAliveAt: SEC - 60 } }), "picked-late");
  assert.equal(kind({ ...just, status: { grant: old, workerAliveAt: SEC - 14 * MIN } }), "picked");
  assert.equal(kind({ ...just, status: { grant: old, workerAliveAt: null } }), "picked");
  // The worker went quiet: that, and not the permission, is what is wrong.
  assert.equal(kind({ ...just, silentSince: SEC - 2 * H }), "silent");
  assert.equal(kind({ ...just, core: { liveBlocker: "dead-policy", mode: "idle", blockerPredatesGrant: true } }), "picked", "the old blocker is older than the new signature");
});

test("signed anew while the worker is silent: it is quiet, and no third signature is asked for", () => {
  // Every signature costs a fee, and none of them starts a worker that has stopped.
  const quiet = SEC - 6 * H, gone = (liveBlocker: "dead-policy" | "wrong-chain" | "grant-too-wide", blockerPredatesGrant: boolean) => sentenceOf(facts({ core: { liveBlocker, mode: "paper", blockerPredatesGrant, workerSilentSince: quiet }, silentSince: quiet }));
  for (const rule of ["dead-policy", "wrong-chain", "grant-too-wide"] as const) { const s = gone(rule, true); assert.equal(s.kind, "silent", rule); assert.equal(s.touch, null, rule); assert.equal(s.atMs, quiet * 1000); }
  // What was reported about the permission that is in force is still theirs to mend, awake or not.
  assert.equal(gone("dead-policy", false).kind, "old"); assert.equal(gone("wrong-chain", false).kind, "chain"); assert.equal(gone("grant-too-wide", false).kind, "wide");
});

test("nobody is asked for ETH whose fees are paid", () => {
  assert.equal(kind({ core: { liveBlocker: "no-gas", mode: "idle" }, status: { gasSponsored: true } }), "bought");
});

test("an agent that may only sell says so under its last trade, whatever its age", () => {
  const s = sentenceOf(facts({ core: { liveBlocker: "sells-only" }, feed: feed([row({ created_at: at(50 * H) })]) }));
  assert.equal(s.kind, "bought"); assert.equal(s.how.pose, "fold");
});

test("asleep only ever means silent, and only Home loses its colour", () => {
  const all = [{}, { core: { expired: true } }, { core: { liveBlocker: "rollout-hold", mode: "idle" as const } }, { checked: true }, { exists: false, owner: "stopped-stored" as const }, { feed: feed([], { landed: 0 }) }];
  for (const o of all) { const s = sentenceOf(facts(o)); assert.notEqual(s.how.pose, "asleep", s.kind); assert.equal(howElsewhere(s).grey, undefined, s.kind); }
  assert.equal(sentenceOf(facts({ silentSince: SEC - 9 * H })).how.pose, "asleep");
  assert.deepEqual(howElsewhere(sentenceOf(facts())), { pose: "you" }, "what was traded stays at Home");
  assert.deepEqual(howElsewhere(sentenceOf(facts({ core: { expired: true } }))), { pose: "dark" });
  for (const code of WHY_CODES) { const s = sentenceOf(facts({ feed: feed([row({ created_at: at(9 * H) })]), why: why(code, false) })); assert.equal(s.kind, "quiet"); assert.notEqual(s.how.pose, "asleep", code); }
});

test("each rule that can turn an order back has a picture, and only rules that exist do", () => {
  const known = [...REJECT_RULES, ...Object.keys(WITHHELD_REJECT_RULES)];
  assert.deepEqual(known.filter((r) => !PLACED.has(r)), [], "a new rule needs a place in stoppers.ts");
  assert.deepEqual([...PLACED].filter((r) => !known.includes(r) || !ownerRejectRuleLabel(r)), []);
  assert.equal(stopperOf("a-rule-from-tomorrow"), "wall"); assert.equal(stopperOf(null), "wall");
  assert.equal(stopperOf("sell-unverified"), "mist", "not checked is not the same as trapped");
});
