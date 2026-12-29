/**
 * REAL POSTGRES: WHAT THE NEW SCREENS READ, AND THE TWO SMALL TABLES THE WEB
 * KEEPS. Opt-in, like the other web Postgres suites:
 *
 *   MERRYMEN_TEST_PG_URL=postgres://postgres@127.0.0.1:54329/merrymen_pgtest \
 *     npx tsx --test --test-force-exit web/src/lib/owner-reads.postgres.test.ts
 *
 * Skipped without it. A LOCAL Postgres only, in a schema of its own, dropped
 * after. The stores keep their connections for as long as a server runs, so
 * the run has to be told to end.
 *
 * ONE LIST OF QUESTIONS, ASKED OF BOTH. The same owner, trades and answers go
 * to SQLite in every run and to Postgres where one is named, through the real
 * routes and stores. So a difference here is a difference between the two
 * databases. What each address answers in full is tested beside it.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { after, before, mock, test, type TestContext } from "node:test";
import { CASH, CHAINS, TRADEABLE_V2 } from "@merrymen/core";
import { lookFrom } from "@/world/look";
import { makePgDb, wrapSqlite, type Db } from "../../../worker/src/db";
import { writeFleetHeartbeat } from "../../../worker/src/fleet-heartbeat";
import { getGrantStore } from "../../../worker/src/grant-store";
import { getIdentityStore } from "../../../worker/src/identity-store";
import * as finder from "../../../worker/src/finder/store";
import { getSettingsStore } from "../../../worker/src/settings-store";
import { applyLedgerSchema } from "../../../worker/src/store";
import { emptyGeckoBuckets } from "../../../worker/src/venues/geckoterminal";
import { healthOf, readHealth } from "./health";
import { readTheses } from "./read-theses";
import { grantOf, openTestInstall, type TestInstall } from "./route-testing";
import { setMarketReadersForTest, type MarketReaders } from "./services/market-intel";
import { dollarsChanged } from "./shown-dollars";
import { SharedTable } from "./small-table";
import { takeVoiceTurn, type VoiceTurn } from "./voice-count-store";

type Address = `0x${string}`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
type Row = Record<string, string | number | null>;
type Handler = (req: Request) => Promise<Response>;

const url = process.env.MERRYMEN_TEST_PG_URL ?? process.env.MERRYMEN_TEST_POSTGRES_URL;
interface PgClient {
  connect(): Promise<void>;
  query(sql: string): Promise<unknown>;
  end(): Promise<void>;
}
// LOADED ONLY WHEN A DATABASE IS NAMED: `pg` is not a dependency, so a plain
// `npm test` skips cleanly.
const pg = (url ? createRequire(import.meta.url)("pg") : null) as { Client: new (c: { connectionString: string }) => PgClient } | null;

const OWNER: Address = `0x${"d1".repeat(20)}`;
const OTHER: Address = `0x${"d2".repeat(20)}`;
const ACCOUNT: Address = `0x${"E1".repeat(20)}`;
const KEY = `0x${"4".repeat(40)}`;
const PEPE = `0x${"9e".repeat(20)}`;
const WOOF = `0x${"9f".repeat(20)}`;
const MEOW = `0x${"a0".repeat(20)}`;

let it: TestInstall;
let GET: Record<"eligible" | "feed" | "grants" | "look" | "opening" | "theses" | "board" | "trades" | "quiet", Handler>;
let dress: Handler;
let page: { agent(slug: string): Handler; coin(address: string): Handler };
before(async () => {
  mock.method(globalThis, "fetch", async () => { throw new Error("no network in this test"); });
  it = await openTestInstall();
  // Only now: the permission's route settles where its files are when it is loaded.
  const [eligible, grants, look, opening, trades, quiet, feed, theses, board, agent, coin] = await Promise.all([
    import("../app/api/eligible/route"), import("../app/api/grants/route"), import("../app/api/look/route"),
    import("../app/api/opening/route"), import("../app/api/trades/route"), import("../app/api/why-quiet/route"),
    import("../app/api/feed/route"), import("../app/api/theses/route"), import("../app/api/leaderboard/route"),
    import("../app/api/agents/[slug]/route"), import("../app/api/tokens/[address]/route"),
  ]);
  GET = {
    eligible: eligible.GET, grants: grants.GET, look: look.GET, opening: opening.GET, trades: trades.GET, quiet: quiet.GET,
    feed: feed.GET, theses: theses.GET, board: board.GET,
  };
  page = {
    agent: (slug) => (req) => agent.GET(req, { params: Promise.resolve({ slug }) }),
    coin: (address) => (req) => coin.GET(req, { params: Promise.resolve({ address }) }),
  };
  dress = look.PUT;
});
after(() => {
  setMarketReadersForTest(null);
  it.close();
  mock.restoreAll();
});

test("SQLite: every read and both small tables", { timeout: 60_000 }, (t) => everyRead(t, wrapSqlite(it.ledger)));

test("Postgres: every read and both small tables", { skip: !url, timeout: 120_000 }, async (t) => {
  const target = new URL(url!);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname), "only a disposable LOCAL Postgres is allowed");
  const schema = `mm_owner_reads_${randomBytes(6).toString("hex")}`;
  const admin = new pg!.Client({ connectionString: target.toString() });
  await admin.connect();
  await admin.query(`CREATE SCHEMA ${schema}`);
  try {
    const scoped = new URL(target);
    scoped.searchParams.set("options", `-c search_path=${schema} -c statement_timeout=20000`);
    process.env.DATABASE_URL = scoped.toString();
    process.env.MERRYMEN_STORE_DEK = Buffer.alloc(32, 41).toString("base64");
    it.hosted(true);
    const db = await makePgDb(scoped.toString());
    await applyLedgerSchema(db);
    await everyRead(t, db);

    await t.test("four servers that start at once make one small table", async () => {
      const spec = { file: "never.sqlite", schema: "CREATE TABLE IF NOT EXISTS four_servers (who TEXT PRIMARY KEY, n INTEGER NOT NULL);", lock: 1_297_692_999 };
      await Promise.all([1, 2, 3, 4].map((n) =>
        new SharedTable(spec, () => makePgDb(scoped.toString())).use((d) => d.prepare("INSERT INTO four_servers (who, n) VALUES (?, ?)").run(`server ${n}`, n))));
      const kept = (await db.prepare("SELECT COUNT(*) AS n FROM four_servers").get()) as { n: number };
      assert.equal(kept.n, 4);
    });
  } finally {
    delete process.env.DATABASE_URL;
    it.hosted(true);
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});

async function everyRead(t: TestContext, db: Db): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const put = (table: string, row: Row) => {
    const columns = Object.keys(row);
    return db.prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`).run(...Object.values(row));
  };
  const said = async (get: Handler, path: string, as: Address | null = OWNER): Promise<Response> => {
    const res = await get(it.request(path, as));
    assert.equal(res.status, 200, `${path}: ${await res.clone().text()}`);
    return res;
  };
  const ask = async <T>(get: Handler, path: string, as: Address | null = OWNER) => (await (await said(get, path, as)).json()) as T;

  // The worker's row carries the permission it works under, so both are told the same.
  const signed = { grantedAt: now - 86_400, expiresAt: now + 86_400 };
  await getGrantStore("spot").put(OWNER, grantOf(ACCOUNT, { ...signed, grantFeatures: [TRADEABLE_V2], grantTokens: [PEPE as Address] }));
  const { slug } = await getIdentityStore().ensure(OWNER, ACCOUNT);
  await getSettingsStore("spot").put(OWNER, { liveTradingEnabled: true, customTokens: [{ symbol: "PEPE", address: PEPE as Address, decimals: 18 }] });
  await put("agents", {
    smart_account: ACCOUNT, name: "Robin", owner_address: KEY, session_key_address: KEY, chain_id: 4663, caps: "{}",
    granted_at: signed.grantedAt, expires_at: signed.expiresAt, status: "armed", mode: "live", beat_at: now - 30, live_blocker: null, sponsor_gas: 0,
  });
  await put("equity", { agent_id: ACCOUNT, eth_wei: "5", cash_usdg: 100, vault_usdg: 0, equity_usdg: 100, mode: "live", at: now - 60 });
  // The ledger may write an account in another way than the permission does.
  for (const [symbol, token, value] of [["PEPE", PEPE, 12], ["WOOF", WOOF, 3]] as const) {
    await put("positions", { agent_id: ACCOUNT.toLowerCase(), symbol, token, raw_balance: "1", ui_multiplier: "1", price_usd: 1, value_usdg: value });
  }
  await put("decisions", { id: "why", agent_id: ACCOUNT, source: "strategist", action: "buy", symbol: "PEPE", size_usdg: 5, reason: "Volume came back.", at: now - 7_200 });
  // Seven, the newest last: two of them practice, one only sent, and two at the same second.
  const ages = [7_100, 6_000, 5_000, 4_000, 4_000, 3_000, 2_000];
  for (const [n, age] of ages.entries()) {
    const practice = n === 1 || n === 5, sent = n === 6;
    await put("trades", {
      id: 101 + n, agent_id: n % 2 ? ACCOUNT.toLowerCase() : ACCOUNT, kind: "swap", target: PEPE, sell_token: CASH.USDG, buy_token: PEPE, amount_usdg: 5,
      user_op_hash: practice ? null : `0x${(n + 1).toString(16).padStart(64, "a")}`, tx_hash: practice || sent ? null : `0x${(n + 1).toString(16).padStart(64, "b")}`,
      status: practice ? "paper" : sent ? "submitted" : "landed", created_at: now - age, decision_id: n === 0 ? "why" : null,
      fill_side: "buy", fill_symbol: "PEPE", fill_qty_raw: "5000000000000000000", fill_cash_usdg: 5, fill_price_usd: 1, basis_source: practice ? "paper" : "receipt",
    });
  }

  await t.test("the trades, page by page, real and practice apart, and as a file", async () => {
    interface Page { trades: Array<{ id: string; state: string; why: string | null; cashUsdg: number | null }>; older: string | null }
    const seen: string[] = [];
    let older: string | null = null;
    do {
      const page: Page = await ask<Page>(GET.trades, `/api/trades?limit=2${older ? `&older=${older}` : ""}`);
      seen.push(...page.trades.map((one) => `${one.id} ${one.state}`));
      older = page.older;
    } while (older && seen.length < 20);
    assert.deepEqual(seen, ["107 sent", "105 landed", "104 landed", "103 landed", "101 landed"]);
    const all = await ask<Page>(GET.trades, "/api/trades");
    assert.deepEqual([all.trades.at(-1)!.why, all.trades.at(-1)!.cashUsdg, all.trades[0]!.cashUsdg], ["Volume came back.", 5, null]);
    assert.deepEqual((await ask<Page>(GET.trades, "/api/trades?practice=1")).trades.map((one) => one.id), ["106", "102"]);
    assert.equal((await (await said(GET.trades, "/api/trades?as=file")).text()).trim().split("\r\n").length, 6);
  });

  await t.test("the day: what landed, what is only on its way, and when it eases", async () => {
    const day = await ask<Record<string, number | null>>(GET.grants, "/api/grants");
    assert.deepEqual([day.spentUsdg, day.opsToday, day.pendingUsdg, day.dayEasesAt], [20, 4, 5, now - 7_100 + 86_400]);
  });

  await t.test("why it is quiet, from the agent's own newest words", async () => {
    await put("events", { agent_id: ACCOUNT, message: "nothing bought — I looked at 3 names and held all of them. A decision, not a quiet tick", created_at: now - 600 });
    await put("events", { agent_id: ACCOUNT, message: "Bought $5 of PEPE", created_at: now - 300 });
    assert.equal((await ask<{ code: string }>(GET.quiet, "/api/why-quiet")).code, "looked-and-held");
  });

  await t.test("may it buy this coin", async () => {
    const never = async () => { throw new Error("not for this address"); };
    const pool = {
      token: PEPE, name: "PEPE / WETH 1%", venue: "uniswap", priceUsd: 1, reserveUsd: 90_000, fdvUsd: 1, volume24hUsd: 80_000, change24hPct: 1, buyers24h: 150, ageDays: 3,
      graduated: false, onCurve: false, verdict: null, buckets: emptyGeckoBuckets(), poolId: PEPE, dex: "uniswap",
    };
    const readers: MarketReaders = {
      pools: async () => ({ byToken: new Map([[PEPE, pool]]), asked: 3, reached: 3, truncated: false, nowSec: now }), stocks: never, discoveries: never, candles: never, evidence: never,
    };
    setMarketReadersForTest(readers);
    const { coins } = await ask<{ coins: Record<string, { code: string; token?: null }> }>(GET.eligible, `/api/eligible?addresses=${PEPE},${WOOF}`);
    assert.deepEqual([coins[PEPE]!.code, coins[WOOF]!.code, coins[WOOF]!.token], ["ready", "not-allowed", null]);
    if (!process.env.DATABASE_URL) return; // the coin finder writes into Postgres only

    process.env.MERRYMEN_FINDER = "1";
    try {
      const codes = async () => { const b = await ask<{ coins: Record<string, { code: string; fix: string | null; token?: null }> }>(GET.eligible, `/api/eligible?addresses=${PEPE},${WOOF}`); return [PEPE, WOOF].map((a) => b.coins[a]!.code); };
      assert.deepEqual(await codes(), ["ready", "not-allowed"], "a finder without its tables knows nothing");
      await db.exec(finder.COIN_SCHEMA);
      const chain = CHAINS.robinhood, ids = await finder.saveCoins(db, [PEPE, WOOF].map((address) => ({ chain, address, firstSeen: now })));
      await finder.saveNow(db, [...ids.values()].map((coinId) => ({ coinId, chain, shown: true, price: 1, priceAt: now })));
      const pool = { chain, hook: null, coinFirst: true, spacing: 60, goal: null, madeAt: now };
      await finder.savePools(db, [{ ...pool, address: `0x${"71".repeat(20)}`, coinId: ids.get(PEPE)!, venue: "uniswap-v3", fee: 0.003, quote: CASH.WETH.toLowerCase() }, { ...pool, address: `0x${"72".repeat(32)}`, coinId: ids.get(WOOF)!, venue: "uniswap-v4", fee: 0.01, quote: `0x${"0".repeat(40)}` }]);
      assert.deepEqual(await codes(), ["ready", "not-allowed"], "nobody asked the chain yet");
      await finder.saveWaysAsked(db, [ids.get(WOOF)!], now);
      assert.deepEqual(await codes(), ["ready", "no-way-in"]);
      await finder.saveMark(db, chain, { block: 1, hash: null, at: now, since: now, ethUsd: null });
      await db.prepare("UPDATE pool SET size_usd = 6, size_at = ? WHERE coin_id = ?").run(now, ids.get(PEPE)!);
      assert.deepEqual(await codes(), ["not-checked", "no-way-in"], "the index saw $90,000 in another one");
    } finally {
      delete process.env.MERRYMEN_FINDER;
    }
  });

  await t.test("the last real trade anybody may see, with its coin", async () => {
    const { theses } = await readTheses({ real: true, limit: 5 });
    assert.deepEqual(theses.map((post) => [post.slug, post.reason, post.token, post.outcome]), [[slug, "Volume came back.", PEPE, "landed"]]);
  });

  await t.test("a look is kept, changed, and shown to strangers", async () => {
    for (const seed of [1, 2]) {
      const res = await dress(it.request("/api/look", OWNER, { method: "PUT", body: JSON.stringify({ owner: OWNER, look: lookFrom(seed) }) }));
      assert.equal(res.status, 200, await res.clone().text());
    }
    assert.deepEqual(await ask(GET.look, `/api/look?slugs=${slug},0123456789abcdef`, null), { looks: { [slug]: lookFrom(2) } });
  });

  await t.test("twelve recordings at once: an owner's day and everybody's day hold", async () => {
    const limits = { owner: 3, everyone: 5 }, today = new Date();
    const count = async (who: string) => {
      const turns = await Promise.all(Array.from({ length: 12 }, () => takeVoiceTurn(who, limits, today)));
      const how = (is: (turn: VoiceTurn) => boolean) => turns.filter(is).length;
      return [how((turn) => turn.ok), how((turn) => !turn.ok && turn.full === "everyone"), how((turn) => !turn.ok && turn.full === "owner")];
    };
    assert.deepEqual(await count(OWNER), [3, 0, 9]);
    assert.deepEqual(await count(OTHER), [2, 1, 9]);
    assert.deepEqual(await takeVoiceTurn(OWNER, limits, new Date(today.getTime() + 86_400_000)), { ok: true }, "a new day");
  });

  await t.test("what a new agent gets today is the orchestrator's own word", async () => {
    await writeFleetHeartbeat(
      db,
      { role: "orchestrator", commit: null, startedAt: 1, beatAt: now - 20, halted: false, rollout: { scope: "2 named (new at paper)" } as never, counts: null, lastShutdown: null },
      { create: true },
    );
    assert.deepEqual(await ask(GET.opening, "/api/opening", null), { level: "paper", asOf: now - 20, why: null });
  });

  await put("positions", { agent_id: ACCOUNT, symbol: "MEOW", token: MEOW, raw_balance: "1", ui_multiplier: "1", price_usd: 1, value_usdg: 7 });
  await t.test("the owner's own book, whole", async () => {
    const mine = await ask<Any>(GET.feed, "/api/feed");
    assert.deepEqual([mine.source, mine.agent.name, mine.equity.length, mine.positions.map((one: Any) => one.symbol), mine.readAgoS], ["sqlite", "Robin", 1, ["MEOW"], undefined]);
    assert.ok(mine.landed >= 3, `counted: ${mine.landed}`);
  });

  await t.test("what everybody sees: the feed, the board, the agent's page and the coin's", async () => {
    dollarsChanged(); // nothing of what the other database said is left
    const feed = await ask<Any>(GET.theses, "/api/theses", null);
    assert.deepEqual([feed.source, feed.theses.map((post: Any) => [post.slug, post.reason, post.sizeUsdg])], ["sqlite", [[slug, "Volume came back.", null]]]);
    const board = await ask<Any>(GET.board, "/api/leaderboard", null);
    assert.deepEqual([board.source === "none", board.agents.map((one: Any) => [one.name, one.slug])], [false, [["Robin", slug]]]);
    const robin = await ask<Any>(page.agent(slug), `/api/agents/${slug}`, null);
    assert.deepEqual([robin.name, robin.landed, robin.equityRead, robin.tradesRead, robin.flowsRead, robin.thesesRead, robin.theses.length], ["Robin", 4, true, true, true, true, 1]);
    const coin = await ask<Any>(page.coin(MEOW), `/api/tokens/${MEOW}`, null);
    assert.deepEqual(coin.ledger, { symbol: "MEOW", holders: [], privateHolders: 1, fillsRead: true });
    await getSettingsStore("spot").put(OWNER, { publicBook: true });
    dollarsChanged();
    assert.equal((await ask<Any>(GET.theses, "/api/theses", null)).theses[0].sizeUsdg, 5);
    assert.deepEqual((await ask<Any>(page.coin(MEOW), `/api/tokens/${MEOW}`, null)).ledger.holders.map((h: Any) => [h.name, h.valueUsdg]), [["Robin", 7]]);
  });
  await db.prepare("DELETE FROM positions WHERE token = ?").run(MEOW);

  await t.test("is anybody looking", async () => {
    assert.deepEqual(healthOf(await readHealth(db), now), { ok: true, web: true, database: true, agents: "looking", lastLookAgoS: 30 });
  });

  await t.test("after a stop: which account, whose key, and which coins to look for", async () => {
    await getGrantStore("spot").remove(OWNER);
    const { last } = await ask<{ last?: Record<string, unknown> }>(GET.grants, "/api/grants");
    assert.deepEqual(last, { smartAccount: ACCOUNT, chainId: 4663, owner: KEY, grantTokens: [PEPE, WOOF] });
  });
}
