/**
 * WHAT WAS NOT READ IS NEVER SAID TO BE NOTHING, asked of the real GET: a real
 * session, the file-backed stores, the real tables.
 *
 * Every part of this answer used to swallow its own failure. A database that
 * was away for a second was sent as an agent that never traded, holds nothing
 * and was never worth anything, and Home said to its owner "I haven't traded
 * yet."
 */
import assert from "node:assert/strict";
import net from "node:net";
import { DatabaseSync } from "node:sqlite";
import { after, before, mock, test } from "node:test";
import { ACCOUNT_A, ACCOUNT_B, grantOf, insert, insertAgent, insertHolding, openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { equityDayAgo } from "@/terminal/live";
import { getGrantStore, resetGrantStoreForTest } from "../../../../../worker/src/grant-store";
import { postgresAnswered } from "../../../../../worker/src/pg-heard";
import type { FeedResponse } from "./route";

let it: TestInstall;
let GET: (req: Request) => Promise<Response>;
const now = () => Math.floor(Date.now() / 1000);

let hash = 0;
const trade = (account: string, status: string, at: number) => insert(it.ledger, "trades", {
  agent_id: account, kind: "swap", target: "0x1", sell_token: "0xaa", buy_token: "0xbb", amount_usdg: 5, status, created_at: at, epoch: 1,
  user_op_hash: `0x${(++hash).toString(16).padStart(64, "0")}`, fill_side: "buy", fill_symbol: "NVDA", gas_wei: "1000", gas_usdg: 0.01,
});
const mark = (account: string, at: number, worth: number) => insert(it.ledger, "equity", {
  agent_id: account, eth_wei: "0", cash_usdg: worth, vault_usdg: 0, positions_usdg: 0, equity_usdg: worth, at, epoch: 1, mode: "live",
});

before(async () => {
  it = await openTestInstall();
  ({ GET } = await import("./route"));
  insertAgent(it.ledger, ACCOUNT_A, { epoch: 1, contributions_known: 1, hwm_usdg: 21, accrued_fee_usdg: 0 });
  insertAgent(it.ledger, ACCOUNT_B, { epoch: 1, contributions_known: 1, hwm_usdg: 30, accrued_fee_usdg: 0 });
  mark(ACCOUNT_A, now() - 60, 21);
  mark(ACCOUNT_B, now() - 60, 30);
  insertHolding(it.ledger, ACCOUNT_B, "NVDA", "0xbb", 5);
  trade(ACCOUNT_B, "landed", now() - 3_600);
});
after(() => {
  it.close();
  mock.restoreAll();
});

async function ask(as: `0x${string}` | null, init?: RequestInit): Promise<{ ms: number; feed: FeedResponse; headers: Headers }> {
  const began = performance.now();
  const res = await GET(it.request("/api/feed", as, init));
  assert.equal(res.status, 200);
  return { ms: performance.now() - began, feed: (await res.json()) as FeedResponse, headers: res.headers };
}

/** Every statement that matches fails, the way a disk or a database does. */
function failing(what: RegExp) {
  const real = DatabaseSync.prototype.prepare;
  return mock.method(DatabaseSync.prototype, "prepare", function (this: DatabaseSync, sql: string) {
    if (what.test(sql)) throw new Error("disk I/O error");
    return real.call(this, sql);
  });
}

test("a zero is a count: nothing landed yet, or no agent yet", async () => {
  const { feed, headers } = await ask(OWNER_A);
  assert.equal(feed.source, "sqlite");
  assert.equal(feed.landed, 0);
  assert.equal(headers.get("cache-control"), "private, no-store");
  assert.equal((await ask(OWNER_B)).feed.landed, 1);
  const none = (await ask(OWNER_NONE)).feed;
  assert.deepEqual([none.source, none.landed, none.trades.length], ["sqlite", 0, 0], "somebody without an agent has not traded, and that is known");
  const out = (await ask(null)).feed;
  assert.deepEqual([out.source, out.landed, out.tenant], ["none", null, null], "nobody is signed in: nothing was counted");
});

test("whichever part fails, the feed says that it was not read, and says no zero", async () => {
  // Another agent each time, so that no good reading of it is there to stand in.
  let n = 0;
  for (const part of [/FROM events/, /FROM equity/, /FROM positions/, /FROM trades|FROM \(WITH scoped/, /FROM flows/, /FROM agents/]) {
    const account = `0x${"e".repeat(39)}${++n}` as `0x${string}`;
    await getGrantStore("spot").put(OWNER_NONE, grantOf(account));
    insertAgent(it.ledger, account, { epoch: 1 });
    trade(account, "landed", now() - 60);
    mark(account, now() - 60, 40);
    const broken = failing(part);
    try {
      const { feed } = await ask(OWNER_NONE);
      assert.equal(feed.source, "none", `${part}: every client knows this as "could not be read"`);
      assert.deepEqual([feed.landed, feed.gasUsdg, feed.gasUnpricedTrades, feed.netContributionsUsdg, feed.measured], [null, null, null, null, null], String(part));
    } finally {
      broken.mock.restore();
    }
    assert.equal((await ask(OWNER_NONE)).feed.landed, 1, `${part}: and the next question is answered again`);
  }
});

test("the last good feed stands in for a minute, and says how old it is", async () => {
  const account = `0x${"d".repeat(40)}` as `0x${string}`;
  await getGrantStore("spot").put(OWNER_NONE, grantOf(account));
  insertAgent(it.ledger, account, { epoch: 1 });
  trade(account, "landed", now() - 60);
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  let broken: ReturnType<typeof failing> | null = null;
  try {
    const good = (await ask(OWNER_NONE)).feed;
    assert.equal(good.readAgoS, undefined, "an answer that is not late does not speak of it");
    mock.timers.tick(30_000);
    broken = failing(/FROM events/);
    const old = (await ask(OWNER_NONE)).feed;
    assert.deepEqual([old.source, old.landed, old.readAgoS], ["sqlite", 1, 30]);
    mock.timers.tick(35_000);
    assert.equal((await ask(OWNER_NONE)).feed.source, "none", "older than a minute is no longer now");
  } finally {
    broken?.mock.restore();
    mock.timers.reset();
  }
});

test("many pages of one owner are one reading, and never another owner's", async () => {
  const seen: string[] = [];
  const real = DatabaseSync.prototype.prepare;
  const watch = mock.method(DatabaseSync.prototype, "prepare", function (this: DatabaseSync, sql: string) {
    if (/FROM events/.test(sql)) seen.push(sql);
    return real.call(this, sql);
  });
  try {
    const all = await Promise.all([OWNER_A, OWNER_B, OWNER_A, OWNER_B, OWNER_A].map((who) => ask(who)));
    assert.equal(seen.length, 2);
    assert.deepEqual(all.map((a) => [a.feed.tenant, a.feed.equity.at(-1)?.equity_usdg]), [[OWNER_A, 21], [OWNER_B, 30], [OWNER_A, 21], [OWNER_B, 30], [OWNER_A, 21]]);
  } finally {
    watch.mock.restore();
  }
});

test("the point a day ago is there at a tick of a minute, and an agent that stopped still has a worth", async () => {
  const quick = `0x${"9".repeat(40)}` as `0x${string}`, stopped = `0x${"8".repeat(40)}` as `0x${string}`;
  insertAgent(it.ledger, quick, { epoch: 1 });
  insertAgent(it.ledger, stopped, { epoch: 1 });
  it.ledger.exec("BEGIN");
  for (let i = 0; i < 1_700; i++) mark(quick, now() - i * 60, i >= 1_440 ? 100 : 90);
  for (let i = 0; i < 40; i++) mark(stopped, now() - 7 * 86_400 - i * 240, 55);
  it.ledger.exec("COMMIT");
  await getGrantStore("spot").put(OWNER_NONE, grantOf(quick));
  const { feed } = await ask(OWNER_NONE);
  assert.equal(equityDayAgo(feed.equity, Date.now() / 1000), 100, "what the book was worth a day ago");
  assert.equal(feed.equity.at(-1)?.equity_usdg, 90);
  assert.ok(feed.equity.length <= 901);
  await getGrantStore("spot").put(OWNER_NONE, grantOf(stopped));
  const still = (await ask(OWNER_NONE)).feed;
  assert.equal(still.equity.length, 40);
  assert.equal(still.equity.at(-1)?.equity_usdg, 55);
});

test("a day's change is not measured against a month ago", async () => {
  const account = `0x${"7".repeat(40)}` as `0x${string}`;
  insertAgent(it.ledger, account, { epoch: 1 });
  mark(account, now() - 30 * 86_400, 500);
  for (let i = 0; i < 10; i++) mark(account, now() - i * 240, 80);
  await getGrantStore("spot").put(OWNER_NONE, grantOf(account));
  const { feed } = await ask(OWNER_NONE);
  assert.equal(feed.equity.length, 10);
  assert.equal(equityDayAgo(feed.equity, Date.now() / 1000), null);
});

test("a ledger from before the count says that it was not counted, and keeps the rest", async () => {
  it.ledger.exec("ALTER TABLE trades RENAME COLUMN user_op_hash TO was_called_so");
  try {
    const { feed } = await ask(OWNER_B);
    assert.equal(feed.source, "sqlite");
    assert.equal(feed.trades.length, 1, "the tape is there");
    assert.deepEqual([feed.landed, feed.gasUsdg], [null, null]);
  } finally {
    it.ledger.exec("ALTER TABLE trades RENAME COLUMN was_called_so TO user_op_hash");
  }
});

test("a database that is busy with others is waited for: nobody's book is called unreadable because many came at once", async () => {
  const store = getGrantStore("spot"), real = store.get.bind(store);
  const slow = mock.method(store, "get", async (who: `0x${string}`) => { await new Promise((done) => setTimeout(done, 2_600)); return real(who); });
  const others = setInterval(postgresAnswered, 20);
  try {
    const { feed } = await ask(OWNER_B);
    assert.deepEqual([feed.source, feed.landed, feed.equity.at(-1)?.equity_usdg], ["sqlite", 1, 30]);
  } finally {
    clearInterval(others);
    slow.mock.restore();
  }
});

test("a database that never answers holds nobody", async () => {
  const sockets = new Set<net.Socket>();
  const silent = net.createServer((s) => { sockets.add(s); s.on("error", () => {}); });
  await new Promise<void>((up) => silent.listen(0, "127.0.0.1", up));
  process.env.DATABASE_URL = `postgres://nobody@127.0.0.1:${(silent.address() as net.AddressInfo).port}/nothing`;
  process.env.MERRYMEN_STORE_DEK = Buffer.from("k".repeat(32)).toString("base64");
  resetGrantStoreForTest();
  try {
    const { ms, feed } = await ask(OWNER_A);
    assert.ok(ms < 6_000, `an owner waited ${Math.round(ms)} ms`); // two seconds, with room for a busy machine
    assert.deepEqual([feed.source, feed.landed, feed.tenant], ["none", null, OWNER_A]);
  } finally {
    delete process.env.DATABASE_URL;
    delete process.env.MERRYMEN_STORE_DEK;
    for (const s of sockets) s.destroy();
    silent.close();
    resetGrantStoreForTest();
  }
});
