/**
 * One reason out of a real ledger: rows as the worker writes them, the two
 * services as they are, and what an owner is then told.
 */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { ACCOUNT_A, insert, insertAgent, OWNER_A, openTestInstall, type TestInstall } from "@/lib/route-testing";
import { wrapSqlite, type Db } from "../../../../worker/src/db";
import { FLEET_RECOVERY_SCHEMA } from "../../../../worker/src/fleet-recovery";
import { breakerResetLine } from "../../../../worker/src/idle-notice";
import { renderWhy, type Why } from "../../../../worker/src/strategies/reasons";
import { TRENCH_FEED_DOWN_NOTICE, TRENCH_NOTHING_PASSES_NOTICE } from "../../../../worker/src/trencher-brain";
import { WHY_CODES, why, type WhyQuiet } from "../why-quiet";
import { projectSettings } from "./settings-view";
import { readReasons, whyWithoutLedger, type QuietQuestion } from "./why-quiet";

const HOUR = 3600;
const DAY = 24 * HOUR;
/** A Wednesday, the market open. */
const NOW = Date.UTC(2026, 11, 23, 15) / 1000;
const SATURDAY = Date.UTC(2026, 11, 26, 15) / 1000;
const SIGNED = NOW - 5 * DAY;
const ENDS = NOW + 20 * DAY;

let it: TestInstall;
let db: Db;
before(async () => {
  it = await openTestInstall();
  db = wrapSqlite(it.ledger);
  it.ledger.exec(FLEET_RECOVERY_SCHEMA);
});
after(() => it.close());
beforeEach(() => {
  for (const table of ["agents", "events", "trades", "decisions", "equity", "fleet_recovery_health"]) it.ledger.exec(`DELETE FROM ${table}`);
});

const settings = (over: Record<string, unknown> = {}) => projectSettings({ liveTradingEnabled: true, paperTradingEnabled: false, strategy: "steady-basket", ...over });
const all = (over: Partial<QuietQuestion> = {}): Promise<WhyQuiet[]> =>
  readReasons(db, {
    tenant: OWNER_A, account: ACCOUNT_A, accounts: [ACCOUNT_A], chainId: 4663, grantedAt: SIGNED, expiresAt: ENDS,
    settings: settings(), energySpent: false, ownKey: false, ownMachine: false, now: NOW, ...over,
  });
/** The one a screen shows. */
const ask = async (over: Partial<QuietQuestion> = {}): Promise<WhyQuiet> => (await all(over))[0]!;

type Row = Record<string, string | number | null>;
/** A worker that reported half a minute ago, trading for real, with money and a fresh valuation. */
function running(over: Row = {}, at = NOW): void {
  insertAgent(it.ledger, ACCOUNT_A, { granted_at: SIGNED, expires_at: ENDS, status: "armed", beat_at: at - 30, live_blocker: null, sponsor_gas: 0, ...over });
  valued(at - 60);
}
const valued = (at: number, over: Row = {}) => insert(it.ledger, "equity", { agent_id: ACCOUNT_A, eth_wei: "5000000000000000", cash_usdg: 100, vault_usdg: 0, equity_usdg: 100, mode: "live", at, ...over });
const event = (message: string, at: number, level = "warn") => insert(it.ledger, "events", { agent_id: ACCOUNT_A, level, message, created_at: at });
const idle = (reason: Why, at: number) => event(renderWhy(reason), at, "ok");
let ids = 0;
const decision = (action: string | null, at: number, over: Row = {}) =>
  insert(it.ledger, "decisions", { id: `d${++ids}`, agent_id: ACCOUNT_A, source: "strategist", action, symbol: "TSLA", reason: "because", at, ...over });
const trade = (status: string, at: number, over: Row = {}) =>
  insert(it.ledger, "trades", { agent_id: ACCOUNT_A, kind: "swap", target: "0x1", amount_usdg: 5, status, created_at: at, ...over });
const refused = (rule: string, at: number) => trade("rejected", at, { reject_rule: rule });

const says = (code: WhyQuiet["code"], when: { since?: number | null; at?: number | null; rule?: string | null } = {}, ownMachine = false) => why(code, ownMachine, when);

test("no permission: never signed is not the same as stopped", async () => {
  assert.deepEqual(await ask({ account: null, accounts: [], grantedAt: null, expiresAt: null }), says("never-signed"));
  assert.deepEqual(await ask({ account: null, grantedAt: null, expiresAt: null }), says("stopped"));
  event("KILL SWITCH — grant discarded, session key destroyed; trading halted", NOW - 2 * DAY);
  assert.deepEqual(await ask({ account: null, grantedAt: null, expiresAt: null }), says("stopped", { since: NOW - 2 * DAY }));
});

test("a permission that ended is said to have ended, whatever the worker last reported", async () => {
  running({ live_blocker: "no-gas", expires_at: NOW - HOUR });
  assert.deepEqual(await ask({ expiresAt: NOW - HOUR }), says("permission-ended", { since: NOW - HOUR }));
  // Also when no worker ever took it up: it is not "being picked up" any more.
  it.ledger.exec("DELETE FROM agents");
  assert.deepEqual(await ask({ expiresAt: NOW - HOUR }), says("permission-ended", { since: NOW - HOUR }));
});

test("a new permission is being picked up for a quarter of an hour, and then it is Merrymen's to fix", async () => {
  const signed = (at: number) => ({ grantedAt: at, expiresAt: at + 30 * DAY });
  assert.deepEqual(await ask(signed(NOW - 60)), says("just-signed", { since: NOW - 60 }), "no worker has written anything yet");
  // The worker of the permission before is still reporting.
  running();
  assert.deepEqual(await ask(signed(NOW - 60)), says("just-signed", { since: NOW - 60 }));
  assert.deepEqual(await ask(signed(NOW - 20 * 60)), says("not-picked-up", { since: NOW - 20 * 60 }));
  // The same dates on another network are another permission.
  assert.equal((await ask({ chainId: 46630 })).code, "not-picked-up");
  // Its row is there, and the last report is from before it was signed.
  it.ledger.prepare("UPDATE agents SET granted_at = ?, beat_at = ?").run(NOW - 60, NOW - 120);
  assert.equal((await ask({ grantedAt: NOW - 60 })).code, "just-signed");
});

test("a permission the worker could not start with is Merrymen's to fix, never a reason to sign again", async () => {
  running({ status: "error" });
  event("this agent CANNOT START and is not trading: RPC https://secret.example/key said no", SIGNED + 100, "err");
  const answer = await ask();
  assert.equal(answer.code, "could-not-start");
  assert.equal(answer.whose, "merrymen");
  assert.match(answer.say, /Don't sign again/);
});

test("while its books are checked nothing is asked of the owner, even about a permission that ended", async () => {
  running({ live_blocker: "no-gas" });
  insert(it.ledger, "fleet_recovery_health", { tenant: OWNER_A, smart_account: ACCOUNT_A, chain_id: 4663, held: 1, cause: "persistent-source", since_at: NOW - DAY, checked_at: NOW - 60 });
  assert.deepEqual(await ask(), says("held-for-check"));
  assert.deepEqual(await ask({ expiresAt: NOW - HOUR }), says("held-for-check"));
  it.ledger.exec("UPDATE fleet_recovery_health SET held = 0");
  assert.equal((await ask()).code, "no-gas");
});

test("a worker that stopped reporting is silent since its last report", async () => {
  running({ beat_at: NOW - 3 * HOUR });
  assert.deepEqual(await ask(), says("silent", { since: NOW - 3 * HOUR }));
});

test("each thing that blocks real orders has its own reason, and its own job", async () => {
  const jobs = {
    "dead-policy": "owner", "wrong-chain": "owner", "grant-too-wide": "owner", "no-gas": "owner", "no-cash": "owner",
    "no-executor": "merrymen", "real-trading-not-open": "merrymen", "rollout-hold": "merrymen", "sells-only": "merrymen",
  } as const;
  running();
  for (const [rule, whose] of Object.entries(jobs)) {
    it.ledger.prepare("UPDATE agents SET live_blocker = ?, mode = ?").run(rule, rule === "sells-only" ? "live" : "paper");
    const answer = await ask();
    assert.deepEqual([answer.code, answer.whose, answer.since, answer.at], [rule, whose, null, null]);
  }
  it.ledger.exec("UPDATE agents SET live_blocker = 'not-armed'");
  assert.equal((await ask()).code, "getting-ready");
  it.ledger.exec("UPDATE agents SET live_blocker = 'a-rule-from-next-year'");
  assert.deepEqual(await ask(), says("blocked"));
});

test("what Merrymen holds back comes before the owner's own switches, which would change nothing", async () => {
  for (const rule of ["real-trading-not-open", "rollout-hold"] as const) {
    it.ledger.exec("DELETE FROM agents");
    running({ mode: "paper", live_blocker: rule });
    decision("hold", NOW - HOUR, { hold_kind: "MODEL_HOLD" });
    assert.equal((await ask({ settings: settings({ liveTradingEnabled: false, paperTradingEnabled: true }) })).code, rule);
  }
});

test("the owner's own switches", async () => {
  running({ mode: "paper", live_blocker: "live-not-enabled" });
  decision("hold", NOW - HOUR, { hold_kind: "MODEL_HOLD" });
  assert.equal((await ask({ settings: settings({ liveTradingEnabled: false }) })).code, "both-off");
  assert.equal((await ask({ settings: settings({ liveTradingEnabled: false, paperTradingEnabled: true }) })).code, "live-not-enabled");
  assert.equal((await ask({ settings: null })).code, "live-not-enabled", "unread settings leave the worker's own word");
  assert.equal((await ask()).code, "getting-ready", "switched on, and not noticed yet");
  it.ledger.exec("UPDATE agents SET mode = 'live', live_blocker = NULL");
  const hunter = { strategy: "trencher", trencherLiveEnabled: true };
  assert.equal((await ask({ settings: settings({ ...hunter, assetMode: "stocks" }) })).code, "stocks-only");
  assert.equal((await ask({ settings: settings({ ...hunter, trencherLiveEnabled: false }) })).code, "new-coins-off");
  assert.equal((await ask({ settings: settings(hunter) })).code, "looked-and-held");
  // The worker is trading for real, so a switch read as off is not why.
  assert.equal((await ask({ settings: settings({ liveTradingEnabled: false, paperTradingEnabled: true }) })).code, "looked-and-held");
});

test("paused from Telegram, since then", async () => {
  running();
  event("Telegram: paused by chat 123456", NOW - HOUR);
  assert.deepEqual(await ask(), says("paused", { since: NOW - HOUR }));
  event("Telegram: resumed by chat 123456", NOW - 60);
  assert.equal((await ask()).code, "nothing-recorded");
});

test("a market that cannot be read, and one that can be read again", async () => {
  running();
  it.ledger.exec("DELETE FROM equity");
  valued(NOW - 2 * HOUR);
  assert.deepEqual(await ask(), says("prices-unread", { since: NOW - 2 * HOUR }));
  // Ticks fail, and one has worked since the last failure.
  it.ledger.exec("DELETE FROM equity");
  event("the market could not be read this tick: 429", NOW - 300);
  valued(NOW - 60);
  assert.equal((await ask()).code, "nothing-recorded");
  event("the market could not be read this tick: 429", NOW - 20);
  assert.equal((await ask()).code, "prices-unread");
});

test("a coin hunter that finds nothing, and one that cannot see", async () => {
  const hunter = settings({ strategy: "trencher", trencherLiveEnabled: true });
  running();
  event(`Trencher: ${TRENCH_NOTHING_PASSES_NOTICE}`, NOW - 2 * HOUR);
  assert.deepEqual(await ask({ settings: hunter }), says("no-coin-passed", { at: NOW - 2 * HOUR }));
  event(`Trencher: ${TRENCH_FEED_DOWN_NOTICE}`, NOW - 5 * 60);
  assert.equal((await ask({ settings: hunter })).code, "coins-unread");
});

test("the loss limit stands until the worker says it is over", async () => {
  running();
  event(renderWhy({ code: "breaker-tripped", limitBps: 2_000 }), NOW - 2 * DAY);
  assert.deepEqual(await ask(), says("loss-stop", { since: NOW - 2 * DAY }));
  event(breakerResetLine(null), NOW - HOUR);
  assert.equal((await ask()).code, "nothing-recorded");
});

test("the stop contract an owner set themselves is theirs to reset", async () => {
  running();
  event("on-chain drawdown breaker TRIPPED at 0x00000000000000000000000000000000deadbeef — no strategy runs", NOW - 60, "err");
  const answer = await ask();
  assert.deepEqual([answer.code, answer.whose], ["own-breaker", "owner"]);
});

test("a day's money or trades spent, from a refusal just now or from the worker's own line", async () => {
  running();
  refused("daily-cap", NOW - HOUR);
  assert.equal((await ask()).code, "day-spent");
  it.ledger.exec("DELETE FROM trades");
  refused("ops-cap", NOW - HOUR);
  assert.equal((await ask()).code, "trades-spent");
  it.ledger.exec("DELETE FROM trades");
  // Hours old, it says what happened then and not how things stand.
  refused("daily-cap", NOW - 6 * HOUR);
  assert.deepEqual(await ask(), says("turned-back", { at: NOW - 6 * HOUR, rule: "daily-cap" }));
  idle({ code: "budget-spent", capRaw: 1n }, NOW - 5 * HOUR);
  assert.deepEqual(await ask(), says("day-spent", { at: NOW - 5 * HOUR }));
});

test("spent energy comes after the money and before what it saw", async () => {
  running({}, SATURDAY);
  idle({ code: "all-legs-stale", legs: 3, paused: 0, marketShut: true }, SATURDAY - 2 * HOUR);
  const later = { now: SATURDAY };
  assert.deepEqual(await ask(later), says("market-shut", { at: SATURDAY - 2 * HOUR }));
  assert.deepEqual(await ask({ ...later, energySpent: true }), says("energy-spent"));
  idle({ code: "budget-spent", capRaw: 1n }, SATURDAY - HOUR);
  assert.equal((await ask({ ...later, energySpent: true })).code, "day-spent");
});

test("the worker's line gives way to anything it bought, or looked at, since", async () => {
  running();
  idle({ code: "legs-locked", legs: 2, locked: 2 }, NOW - 3 * HOUR);
  assert.deepEqual(await ask(), says("coins-locked", { at: NOW - 3 * HOUR }));
  decision("sell", NOW - 2 * HOUR);
  assert.equal((await ask()).code, "coins-locked", "a sale says nothing about buying");
  decision("hold", NOW - HOUR, { hold_kind: "MODEL_HOLD", source: "brain-shadow" });
  assert.equal((await ask()).code, "coins-locked", "a run that is only watched is not its word");
  decision("hold", NOW - HOUR, { hold_kind: "MODEL_HOLD" });
  assert.deepEqual(await ask(), says("looked-and-held", { at: NOW - HOUR }));
  // So is a refusal, for a coin the new permission may well cover.
  it.ledger.exec("DELETE FROM decisions; DELETE FROM events");
  it.ledger.prepare("UPDATE agents SET granted_at = ?").run(NOW - HOUR);
  refused("no-exit", NOW - 2 * HOUR);
  assert.deepEqual(await ask({ grantedAt: NOW - HOUR }), says("turned-back", { at: NOW - 2 * HOUR, rule: "no-exit" }));
  it.ledger.exec("DELETE FROM trades");
  // A line from before this permission is about another one.
  it.ledger.exec("DELETE FROM decisions; DELETE FROM events");
  idle({ code: "legs-locked", legs: 2, locked: 2 }, SIGNED - 60);
  assert.equal((await ask()).code, "nothing-recorded");
});

test("what it did with its time, and when", async () => {
  const cases: Array<[() => void, WhyQuiet]> = [
    [() => decision("hold", NOW - 100, { hold_kind: "MODEL_HOLD" }), says("looked-and-held", { at: NOW - 100 })],
    [() => decision("hold", NOW - 100), says("looked-and-held", { at: NOW - 100 })],
    [() => decision("hold", NOW - 100, { hold_kind: "GATE_FORCED_HOLD" }), says("checks-said-wait", { at: NOW - 100 })],
    [() => decision("hold", NOW - 100, { hold_kind: "STALE_MARK_HOLD" }), says("prices-old", { at: NOW - 100 })],
    [() => decision(null, NOW - 100), says("nothing-to-do", { at: NOW - 100 })],
    [() => decision("hold", NOW - 100, { dropped_rule: "brain-refused" }), says("undecided", { at: NOW - 100 })],
    [() => decision("buy", NOW - 100), says("decided-not-sent", { at: NOW - 100 })],
    [() => { decision("buy", NOW - 100); trade("submitted", NOW - 90, { user_op_hash: "0xop" }); }, says("waiting-for-chain", { at: NOW - 90 })],
    [() => trade("landed", NOW - 90, { user_op_hash: "0xop", tx_hash: `0x${"a".repeat(64)}` }), says("traded", { at: NOW - 90 })],
    [() => refused("per-trade-cap", NOW - 90), says("turned-back", { at: NOW - 90, rule: "per-trade-cap" })],
    [() => refused("impact-cap", NOW - 90), says("no-price", { at: NOW - 90, rule: "impact-cap" })],
    [() => trade("reverted", NOW - 90, { reject_rule: "slippage" }), says("did-not-land", { at: NOW - 90, rule: "slippage" })],
    [() => refused("no-exit", NOW - 90), says("coins-locked", { at: NOW - 90 })],
    [() => refused("https://rpc.example/secret said 500", NOW - 90), says("turned-back", { at: NOW - 90 })],
    [() => {}, says("nothing-recorded")],
  ];
  for (const [rows, expected] of cases) {
    for (const table of ["agents", "events", "trades", "decisions", "equity"]) it.ledger.exec(`DELETE FROM ${table}`);
    running();
    rows();
    assert.deepEqual(await ask(), expected);
  }
});

test("a thinking service that stopped answering is the owner's when the key is theirs", async () => {
  running();
  event("strategist driver failed: 401 key sk-secret", NOW - 60);
  assert.deepEqual([(await ask()).code, (await ask({ ownKey: true })).code], ["thinking-failed", "own-key-failing"]);
  // It answered since.
  decision("hold", NOW - 30, { hold_kind: "MODEL_HOLD" });
  assert.equal((await ask()).code, "looked-and-held");
});

test("on an owner's own machine there is no Merrymen to fix it", async () => {
  running({ beat_at: NOW - 3 * HOUR });
  const answer = await ask({ ownMachine: true });
  assert.deepEqual(answer, says("silent", { since: NOW - 3 * HOUR }, true));
  assert.equal(answer.whose, "owner");
  assert.doesNotMatch(answer.say, /Merrymen/);
  for (const code of WHY_CODES) {
    if (why(code, false).whose !== "merrymen" || code === "held-for-check") continue;
    assert.doesNotMatch(why(code, true).say, /Merrymen/, code);
    assert.equal(why(code, true).whose, "owner", code);
  }
});

test("the first reason hides no other: a quiet hunt beside a reached loss limit", async () => {
  const codes = async (over: Partial<QuietQuestion> = {}) => (await all(over)).map((r) => r.code);
  running();
  event(renderWhy({ code: "breaker-tripped", limitBps: 2_000 }), NOW - HOUR);
  assert.deepEqual(await codes({ settings: settings({ strategy: "trencher" }) }), ["new-coins-off", "loss-stop", "nothing-recorded"]);
  // What the worker itself reports comes along, whatever its owner has switched.
  it.ledger.exec("UPDATE agents SET live_blocker = 'dead-policy'");
  assert.deepEqual(await codes({ settings: settings({ strategy: "trencher" }) }), ["new-coins-off", "dead-policy", "loss-stop", "nothing-recorded"]);
  // A thinking service that fails does not end the list either.
  it.ledger.exec("UPDATE agents SET live_blocker = NULL");
  event("strategist driver failed: timeout", NOW - 60);
  idle({ code: "holding-unread", holdings: 1 }, NOW - 120);
  assert.deepEqual((await codes()).slice(1), ["thinking-failed", "coin-unread", "nothing-recorded"]);
});

test("what was written under an earlier permission is not told about a new one", async () => {
  running({ status: "expired", live_blocker: "no-cash" }, NOW - HOUR);
  event(renderWhy({ code: "breaker-tripped", limitBps: 2_000 }), NOW - HOUR);
  assert.deepEqual((await all({ grantedAt: NOW - 60 })).map((r) => r.code), ["just-signed"]);
});

test("an own machine that has never run has only its permission to go by", () => {
  const q = { account: ACCOUNT_A as string | null, grantedAt: NOW - 60, expiresAt: ENDS as number | null, ownMachine: true, now: NOW };
  assert.equal(whyWithoutLedger(q).code, "just-signed");
  assert.equal(whyWithoutLedger({ ...q, grantedAt: NOW - HOUR }).code, "not-picked-up");
  assert.equal(whyWithoutLedger({ ...q, expiresAt: NOW }).code, "permission-ended");
  assert.equal(whyWithoutLedger({ ...q, account: null }).code, "never-signed");
});

test("records that cannot be read are an error, never a reason", async () => {
  const broken: Db = { ...db, prepare: () => { throw new Error("the database went away"); } };
  await assert.rejects(readReasons(broken, {
    tenant: OWNER_A, account: ACCOUNT_A, accounts: [ACCOUNT_A], chainId: 4663, grantedAt: SIGNED, expiresAt: ENDS,
    settings: settings(), energySpent: false, ownKey: false, ownMachine: false, now: NOW,
  }));
});

test("every reason is short and plain, and says since when or when, never both", () => {
  for (const code of WHY_CODES) {
    for (const ownMachine of [false, true]) {
      const { say } = why(code, ownMachine);
      assert.ok(say.length <= 125, `${code}: ${say.length}`);
      assert.match(say, /[.]$/, code);
      assert.doesNotMatch(say, /[—–;]|\b(?:he|she|epoch|leg|slot|breaker|grant|USDG|failed|guaranteed|safe|smart)\b/i, code);
    }
  }
  const both = why("silent", false, { since: 5, at: 6 });
  assert.deepEqual([both.since, both.at], [5, null]);
});
