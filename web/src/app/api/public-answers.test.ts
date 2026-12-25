/**
 * WHAT EVERYBODY ASKS IS WORKED OUT ONCE: the feed, the likes, the market, an
 * agent's page and a coin's page, asked of the real GETs over the real tables
 * and the real stores.
 *
 * Each was worked out anew for every asker, with one question for each owner
 * there is. And each said "nothing" or "nobody" where the truth was that it
 * could not be read.
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { after, afterEach, before, beforeEach, mock, test } from "node:test";
import { ACCOUNT_A, ACCOUNT_B, insert, insertAgent, insertHolding, openTestInstall, OWNER_A, OWNER_B, type TestInstall } from "@/lib/route-testing";
import { dollarsChanged } from "@/lib/shown-dollars";
import { FileSettingsStore, getSettingsStore } from "../../../../worker/src/settings-store";

let it: TestInstall;
type Get = (req: Request) => Promise<Response>;
let feed: Get, likes: Get, market: Get, save: Get;
let agent: (slug: string) => Get, coin: Get;
const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168", PEPE = `0x${"9e".repeat(20)}`;
const START = Date.now(), NOW = Math.floor(START / 1000);
/** Every question to somebody else's server. All are refused. */
let outside: string[] = [];

before(async () => {
  mock.method(globalThis, "fetch", async (url: unknown) => { outside.push(String(url)); return new Response("no", { status: 429 }); });
  it = await openTestInstall();
  ({ GET: feed } = await import("./theses/route"));
  ({ GET: likes } = await import("./like-counts/route"));
  ({ GET: market } = await import("./market/route"));
  ({ PUT: save } = await import("./settings/route"));
  const page = (await import("./agents/[slug]/route")).GET, coinPage = (await import("./tokens/[address]/route")).GET;
  agent = (slug) => (req) => page(req, { params: Promise.resolve({ slug }) });
  coin = (req) => coinPage(req, { params: Promise.resolve({ address: PEPE }) });
  for (const [account, name] of [[ACCOUNT_A, "Robin"], [ACCOUNT_B, "Wren"]] as const) {
    insertAgent(it.ledger, account, { name, beat_at: NOW });
    insertHolding(it.ledger, account, "PEPE", PEPE, 1_234.5);
    insert(it.ledger, "decisions", { id: name, agent_id: account, source: "strategist", action: "buy", symbol: "PEPE", size_usdg: 43.21, reason: `Volume came back, says ${name}.`, at: NOW - 60 });
    insert(it.ledger, "trades", { agent_id: account, decision_id: name, kind: "swap", target: "0x0", amount_usdg: 43.21, status: "landed", created_at: NOW - 55, sell_token: USDG, buy_token: PEPE, fill_side: "buy" });
  }
});
after(() => { it.close(); mock.restoreAll(); });
beforeEach(async (t) => {
  (t as { mock: typeof mock }).mock.timers.enable({ apis: ["Date"], now: START });
  await getSettingsStore("spot").put(OWNER_A, { publicBook: true });
  await getSettingsStore("spot").put(OWNER_B, {});
  dollarsChanged();
  outside = [];
});
afterEach(() => watched?.mock.restore());

let watched: { mock: { restore(): void } } | null = null;
/** Counts how often `one` is asked of the ledger; `refuse` makes the disk refuse. */
function watching(one: RegExp) {
  const real = DatabaseSync.prototype.prepare;
  const w = { asked: 0, refuse: null as RegExp | null };
  watched = mock.method(DatabaseSync.prototype, "prepare", function (this: DatabaseSync, sql: string) {
    if (one.test(sql)) w.asked += 1;
    if (w.refuse?.test(sql)) throw new Error("disk I/O error");
    return real.call(this, sql);
  });
  return w;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
async function ask(get: Get, url = "/api/x"): Promise<{ status: number; body: Any; text: string; cache: string | null }> {
  const res = await get(it.request(url, null));
  const text = await res.text();
  return { status: res.status, body: JSON.parse(text), text, cache: res.headers.get("cache-control") };
}
const crowd = (get: Get) => Promise.all(Array.from({ length: 100 }, () => ask(get)));
const sizes = (body: Any) => Object.fromEntries(body.theses.map((t: Any) => [t.name, t.sizeUsdg]));
const stop = () => save(it.request("/api/settings", OWNER_A, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ publicBook: false }) }));

test("a hundred who ask at once are one reading, and all the owners in it are one question", async (t) => {
  const each = t.mock.method(FileSettingsStore.prototype, "getMany");
  for (const [name, get, one] of [["the feed", feed, /FROM decisions d/], ["an agent", agent(it.slugA), /WITH registrations AS/], ["a coin", coin, /FROM positions p\s+JOIN agents/]] as const) {
    await ask(get);
    dollarsChanged();
    each.mock.resetCalls();
    const w = watching(one);
    await ask(get);
    const once = w.asked;
    assert.ok(once > 0, name);
    const settings = each.mock.callCount();
    assert.ok(settings <= 1, `${name}: ${settings} questions for the settings of two owners`);
    dollarsChanged();
    w.asked = 0;
    const all = await crowd(get);
    assert.equal(w.asked, once, `${name}: one reading`);
    assert.ok(all.every((a) => a.status === 200 && a.text === all[0]!.text), name);
    watched!.mock.restore();
  }
});

test("a hundred who ask for the market are one question to the chain, and a price that was not named is not a zero", async () => {
  await ask(market);
  const once = outside.length;
  outside = [];
  const all = await crowd(market);
  assert.ok(outside.length <= once, `${outside.length} questions, ${once} for one`);
  for (const { status, body, cache } of all) {
    assert.deepEqual([status, cache], [200, "no-store"]);
    assert.ok(body.tokens.length > 20 && body.tokens.every((token: Any) => token.priceUsd === null && token.paused === null));
  }
});

test("while the ledger does not answer the last good feed stands and says how old it is, and with none it says that it was not read", async (t) => {
  const good = await ask(feed);
  assert.deepEqual([good.body.theses.length, good.body.readAgoS, good.cache], [2, undefined, "public, max-age=5, s-maxage=5"]);
  const w = watching(/./);
  w.refuse = /decisions/;
  t.mock.timers.tick(60_000);
  const held = await ask(feed);
  assert.deepEqual([held.body.theses, held.body.readAgoS, held.cache], [good.body.theses, 60, "no-store"]);
  dollarsChanged();
  const none = await ask(feed);
  assert.deepEqual([none.body.source, none.body.theses, none.body.tradesComplete, none.cache], ["none", [], false, "no-store"]);
});

test("likes that could not be counted are said to be unread, also when it was the feed that could not be read", async (t) => {
  const good = await ask(likes);
  assert.deepEqual([good.body.read, Object.values(good.body.counts)], [true, [0, 0]]);
  const w = watching(/./);
  w.refuse = /decisions/;
  t.mock.timers.tick(20 * 60_000);
  const none = await ask(likes);
  assert.deepEqual([none.body, none.cache], [{ counts: {}, read: false }, "no-store"]);
});

test("an agent that could not be read is not an agent that does not exist", async (t) => {
  assert.equal((await ask(agent("nobody-of-that-name"))).status, 404);
  const w = watching(/./);
  w.refuse = /agents/;
  const { status, body } = await ask(agent(it.slugB));
  assert.deepEqual([status, body.code], [503, "agent-unread"]);
  w.refuse = null;
  t.mock.timers.tick(30_000);
  const back = await ask(agent(it.slugB));
  assert.deepEqual([back.status, back.body.name, back.cache], [200, "Wren", "no-store"]);
});

test("an owner who stops publishing their dollars is out of the next answer everywhere", async () => {
  assert.deepEqual(sizes((await ask(feed)).body), { Robin: 43.21, Wren: null });
  assert.match((await ask(agent(it.slugA))).text, /43\.21/);
  const held = (await ask(coin)).body.ledger;
  assert.deepEqual([held.holders.map((h: Any) => [h.name, h.valueUsdg]), held.privateHolders], [[["Robin", 1_234.5]], 1]);
  assert.equal((await stop()).status, 200);
  assert.deepEqual(sizes((await ask(feed)).body), { Robin: null, Wren: null });
  assert.doesNotMatch((await ask(agent(it.slugA))).text, /43\.21|1234\.5/);
  const after = (await ask(coin)).body.ledger;
  assert.deepEqual([after.holders, after.privateHolders], [[], 2]);
});

test("whose settings cannot be read has not published anything", async (t) => {
  t.mock.method(FileSettingsStore.prototype, "getMany", async () => { throw new Error("away"); });
  assert.deepEqual(sizes((await ask(feed)).body), { Robin: null, Wren: null });
  assert.equal((await ask(coin)).body.ledger.privateHolders, 2);
});

test("who holds a coin is told though nobody outside answers about its price", async (t) => {
  t.mock.method(globalThis, "fetch", () => new Promise<never>(() => {}));
  const began = performance.now();
  const { status, body } = await ask(coin);
  assert.deepEqual([status, body.market.read, body.candles, body.ledger.holders.length], [200, "unread", null, 1]);
  assert.ok(performance.now() - began < 7_000, "about a second, on a busy machine");
});
