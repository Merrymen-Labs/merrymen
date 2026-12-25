/**
 * THE NEWEST REAL TRADES, AND WHICH COIN A POST WAS ABOUT.
 *
 * A visitor is shown one real trade with its true age. So: real money only, by
 * the trade's own record; however long ago; through the same gate as the feed;
 * and "we could not read" is never "nobody traded". Run on the ledger's own
 * tables, read the way production reads them.
 */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { publishableThesis } from "@merrymen/thesis";
import { wrapSqlite } from "../../../worker/src/db";
import { recordPerpsWallet } from "../../../worker/src/perps-wallets";
import { readTheses } from "./read-theses";
import { ACCOUNT_A, ACCOUNT_B, insert, insertAgent, openTestInstall, type TestInstall } from "./route-testing";

const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const PEPE = `0x${"9e".repeat(20)}`;
const OTHER_PEPE = `0x${"4c".repeat(20)}`;
const DAY = 24 * 3600;
const NOW = Math.floor(Date.now() / 1000);
const PERPS = "0x00000000000000000000000000000000000000e5";

let it: TestInstall;
let made = 0;

before(async () => {
  it = await openTestInstall();
});
after(() => it.close());
beforeEach(() => {
  it.ledger.exec("DROP TABLE IF EXISTS perps_wallets");
  for (const table of ["posts", "trades", "decisions", "agents"]) it.ledger.exec(`DELETE FROM ${table}`);
  insertAgent(it.ledger, ACCOUNT_A, { name: "Robin" });
  insertAgent(it.ledger, ACCOUNT_B, { name: "Wren" });
});

type Row = Record<string, string | number | null>;

/** What an agent decided, and the trade that came of it. `null` for a trade: none did. */
function said(at: number, decision: Row = {}, trade: Row | null = {}): string {
  const id = `d${++made}`;
  const agent = decision.agent_id ?? ACCOUNT_A;
  const action = decision.action === undefined ? "buy" : decision.action;
  insert(it.ledger, "decisions", { id, agent_id: agent, source: "strategist", action, symbol: "PEPE", size_usdg: 5, reason: `Volume came back, day ${made}.`, at, ...decision });
  if (trade) {
    const legs = action === "sell" ? { sell_token: PEPE, buy_token: USDG } : { sell_token: USDG, buy_token: PEPE };
    insert(it.ledger, "trades", { agent_id: agent, decision_id: id, kind: "swap", target: "0x0", amount_usdg: 5, status: "landed", created_at: at + 5, ...legs, ...trade });
  }
  return id;
}

const real = (over = {}) => readTheses({ real: true, limit: 20, ...over });
const reasons = (r: { theses: { reason: string | null }[] }) => r.theses.map((t) => t.reason);

test("the last real trade is found however long ago, with its own time", async () => {
  said(NOW - 40 * DAY, { reason: "Forty days ago." });
  said(NOW - 90 * DAY, { action: "sell", reason: "Ninety days ago." });
  assert.deepEqual((await readTheses()).theses, [], "the feed is one day");
  const r = await real();
  assert.equal(r.source, "sqlite");
  assert.deepEqual(r.theses.map((t) => [t.name, t.action, t.reason, t.at, t.outcomeText]), [
    ["Robin", "buy", "Forty days ago.", NOW - 40 * DAY, "landed"],
    ["Robin", "sell", "Ninety days ago.", NOW - 90 * DAY, "landed"],
  ]);
  assert.equal(r.tradesComplete, true);
});

test("only what landed with real money: no practice, no try, nothing on its way, no view", async () => {
  for (const status of ["paper", "rejected", "reverted", "dropped", "submitted"]) said(NOW - DAY, { reason: `It was ${status}.` }, { status });
  said(NOW - DAY, { reason: "Nothing came of it." }, null);
  said(NOW - DAY, { action: "hold", reason: "I wait." }, null);
  said(NOW - DAY, { action: "vault-deposit", symbol: null, reason: "Spare cash away." });
  said(NOW - 2 * DAY, { reason: "This one is real." });
  assert.deepEqual(reasons(await real()), ["This one is real."]);
});

test("the trade's own record decides, not what its agent does today", async () => {
  it.ledger.exec(`UPDATE agents SET mode = 'paper' WHERE smart_account = '${ACCOUNT_A}'`);
  said(NOW - DAY, { reason: "Real, by one that practises now." });
  said(NOW - DAY, { agent_id: ACCOUNT_B, reason: "Practice, by one that is live now." }, { status: "paper" });
  assert.deepEqual(reasons(await real()), ["Real, by one that practises now."]);
});

test("a trade on the test network is not real money", async () => {
  it.ledger.exec(`UPDATE agents SET chain_id = 46630 WHERE smart_account = '${ACCOUNT_A}'`);
  said(NOW - DAY, { reason: "On the test network." });
  said(NOW - 2 * DAY, { agent_id: ACCOUNT_B, reason: "On the real one." });
  assert.deepEqual(reasons(await real()), ["On the real one."]);
});

test("a Perps wallet is never among them, and many of its trades hide nobody else's", async () => {
  await recordPerpsWallet(wrapSqlite(it.ledger), { smartAccount: PERPS, owner: `0x${"1".repeat(40)}`, chainId: 4663, nowSec: NOW });
  insertAgent(it.ledger, PERPS, { name: "Shade" });
  for (let i = 0; i < 130; i++) said(NOW - 60 - i, { agent_id: PERPS, reason: `Perps ${i}.` });
  said(NOW - DAY, { agent_id: ACCOUNT_B, reason: "Spot." });
  assert.deepEqual(reasons(await real()), ["Spot."]);
  // A record that cannot be read: nobody can be told apart, so nothing is published.
  it.ledger.exec("DROP TABLE perps_wallets");
  it.ledger.exec("CREATE TABLE perps_wallets (other TEXT)");
  assert.deepEqual(await real(), { source: "none", theses: [], tradesComplete: false });
});

test("what the feed would not publish is not published here either", async () => {
  said(NOW - DAY, { reason: `Look at ${PEPE} now.` });
  said(NOW - DAY, { source: "strategy:my-own-file", reason: "From the owner's own file." });
  said(NOW - 2 * DAY, { reason: "Fine to say." });
  assert.deepEqual(reasons(await real()), ["Fine to say."]);
});

test("newest first, as many as asked for, and it says when there are more", async () => {
  for (let i = 0; i < 25; i++) said(NOW - i * DAY - 60, { reason: `Trade ${i}.` });
  const r = await real();
  assert.deepEqual(reasons(r), Array.from({ length: 20 }, (_, i) => `Trade ${i}.`));
  assert.equal(r.tradesComplete, false);
  it.ledger.exec("DELETE FROM trades WHERE id % 2 = 0");
  assert.equal((await real()).tradesComplete, true, "thirteen, and all of them are here");
});

test("trades beyond the ones that were read are not said to be all", async () => {
  // A hundred and thirty of the same: one post, and there may be another behind them.
  for (let i = 0; i < 130; i++) said(NOW - i * 60 - 60, { reason: "The schedule says buy.", source: "strategy:steady-basket", symbol: "TSLA" });
  said(NOW - 30 * DAY, { reason: "Behind them." });
  const r = await real();
  assert.deepEqual(reasons(r), ["The schedule says buy."]);
  assert.equal(r.tradesComplete, false);
});

test("no gain or loss, and no 'since': what lies between two real trades was not read", async () => {
  said(NOW - 2 * DAY, { reason: "In." }, { fill_side: "buy", fill_price_usd: 1, fill_cash_usdg: 5, basis_source: "receipt" });
  said(NOW - DAY, { action: "sell", reason: "Out." }, { fill_side: "sell", fill_price_usd: 2, fill_cash_usdg: 10, realized_pnl_usdg: 5, basis_source: "receipt" });
  for (const t of (await real()).theses) assert.deepEqual([t.entryPriceUsd, t.realizedPct, t.realizedUsd, t.unchangedSince], [null, null, null, null], t.reason ?? "");
});

test("a coin that lost its name borrows it from the trade that bought it", async () => {
  said(NOW - 2 * DAY, { symbol: "T9E9E9E9E9E9", display_name: "WISP", reason: "In." });
  said(NOW - DAY, { action: "sell", symbol: "T9E9E9E9E9E9", display_name: null, reason: "Out." });
  // A name given in a decision that came to nothing is not looked for that far back.
  said(NOW - 60, { symbol: "T9E9E9E9E9E9", display_name: "NOT THIS ONE", reason: "Never." }, null);
  assert.deepEqual((await real()).theses.map((t) => t.displayName), ["WISP", "WISP"]);
});

test("nobody ever traded is an answer; a ledger that cannot be read is not that answer", async () => {
  const asked: string[] = [];
  const watched = { ...wrapSqlite(it.ledger), prepare: (sql: string) => (asked.push(sql), wrapSqlite(it.ledger).prepare(sql)) };
  assert.deepEqual(await readTheses({ real: true }, (fn) => fn(watched as never)), { source: "sqlite", theses: [], tradesComplete: true });
  assert.ok(!asked.some((sql) => /GROUP BY/.test(sql)), "and every decision ever made is not read to say so");
  assert.deepEqual(await readTheses({ real: true }, (fn) => fn(null)), { source: "none", theses: [], tradesComplete: false });
  const broken = { ...wrapSqlite(it.ledger), prepare: (sql: string) => { if (/FROM trades t\s+JOIN decisions/.test(sql)) throw new Error("gone"); return wrapSqlite(it.ledger).prepare(sql); } };
  assert.deepEqual(await readTheses({ real: true }, (fn) => fn(broken as never)), { source: "none", theses: [], tradesComplete: false });
});

// ── which coin it was ────────────────────────────────────────────────────────

const tokens = async (opts = {}) => (await readTheses(opts)).theses.map((t) => [t.reason, t.token]);

test("a post says which coin the trade was in, whatever came of the trade", async () => {
  said(NOW - 400, { reason: "Bought." }, { buy_token: PEPE.toUpperCase().replace("0X", "0x") });
  said(NOW - 500, { action: "sell", reason: "Sold." });
  said(NOW - 600, { reason: "Turned back." }, { status: "rejected", reject_rule: "slippage-guard" });
  said(NOW - 700, { reason: "In practice." }, { status: "paper" });
  const all = [["Bought.", PEPE], ["Sold.", PEPE], ["Turned back.", PEPE], ["In practice.", PEPE]];
  assert.deepEqual(await tokens(), all);
  assert.deepEqual(await tokens({ figures: false }), all, "the lighter read as well");
  assert.deepEqual(await tokens({ agentSlug: it.slugA }), all, "and one agent's page");
});

test("no address where the trade does not name one: a view, a try that wrote no trade, two coins, no dollars, no address", async () => {
  said(NOW - 400, { action: "hold", reason: "I wait." }, null);
  said(NOW - 500, { reason: "No trade was written." }, null);
  said(NOW - 600, { reason: "Coin for coin." }, { sell_token: OTHER_PEPE });
  said(NOW - 700, { reason: "By its ticker." }, { buy_token: "PEPE" });
  said(NOW - 800, { reason: "Nothing kept." }, { sell_token: null, buy_token: null });
  assert.deepEqual((await tokens()).map(([, token]) => token), [null, null, null, null, null]);
});

test("two coins of one name under one post: neither address, rather than one of the two", async () => {
  const same = { reason: "The schedule says buy.", source: "strategy:steady-basket" };
  said(NOW - 400, same);
  said(NOW - 500, same);
  said(NOW - 550, same, { buy_token: PEPE.toUpperCase().replace("0X", "0x") });
  assert.deepEqual(await tokens(), [["The schedule says buy.", PEPE]], "however it was written down");
  said(NOW - 600, same, { buy_token: OTHER_PEPE });
  assert.deepEqual(await tokens(), [["The schedule says buy.", null]]);
  said(NOW - 300, { ...same, reason: "Again." });
  said(NOW - 310, { ...same, reason: "Again." }, { sell_token: null, buy_token: null });
  assert.deepEqual((await tokens())[0], ["Again.", null], "one of the two trades does not say");
});

test("a private book: the coin, never the size; and nothing that peers or prompts read carries the address", async () => {
  said(NOW - 400, { reason: "Bought." });
  const [post] = (await readTheses()).theses;
  assert.deepEqual([post!.token, post!.sizeUsdg], [PEPE, null]);
  const forPeers = publishableThesis({
    name: "Robin", slug: null, x_handle: null, agent_id: ACCOUNT_A, action: "buy", symbol: "PEPE", size_usdg: 5, source: "strategist", reason: "Bought.",
    dropped_rule: null, hold_kind: null, post: null, status: "landed", reject_rule: null, mode: "live", said: 1, last_at: NOW, first_at: NOW,
    sell_token: USDG, buy_token: PEPE,
  } as never);
  assert.ok(forPeers);
  assert.ok(!JSON.stringify(forPeers).toLowerCase().includes(PEPE), "the shape the worker writes for others");
});
