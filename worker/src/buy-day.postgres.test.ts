/**
 * REAL POSTGRES: THE NOTES OF A BUY'S WAY AND THEIR COUNT. Opt-in, like
 * cost-meter.postgres.test.ts:
 *
 *   MERRYMEN_TEST_PG_URL=postgres://merrymen@localhost:55432/merrymen_pgtest \
 *     npx tsx --test worker/src/buy-day.postgres.test.ts
 *
 * Skipped without it. A disposable LOCAL Postgres only, in a schema of its own,
 * dropped after; never DATABASE_URL.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { CASH } from "../../packages/core/src/index";
import { BuyNotes, countBuys, FleetBuys } from "./buy-day";
import { makePgDb, wrapSqlite } from "./db";
import { applyLedgerSchema } from "./store";

const url = process.env.MERRYMEN_TEST_PG_URL;
const DAY = "2026-12-24", NOON = Date.parse(`${DAY}T12:00:00Z`) / 1000;
const ME = "0x00000000000000000000000000000000000000a1", coin = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;

test("Postgres: carried up from a worker's book twice, counted once, and said", { skip: !url, timeout: 60_000 }, async () => {
  const target = new URL(url!);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname), "disposable LOCAL PostgreSQL only");
  const pg = createRequire(import.meta.url)("pg");
  const admin = new pg.Client({ connectionString: target.toString() });
  await admin.connect();
  const schema = `mm_buy_day_${randomBytes(8).toString("hex")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const scoped = new URL(target);
  scoped.searchParams.set("options", `-c search_path=${schema} -c statement_timeout=20000`);
  try {
    const shared = await makePgDb(scoped.toString()), child = wrapSqlite(new DatabaseSync(":memory:"));
    await applyLedgerSchema(shared);
    await applyLedgerSchema(shared);
    await applyLedgerSchema(child);
    const notes = new BuyNotes({ book: () => child, agent: () => ME, pretend: () => false, nowSec: () => NOON });
    notes.searched([1, 2, 3].map(coin));
    notes.stopped(coin(1), "token-paused");
    notes.yes("a", null, coin(2));
    await notes.trial("a");
    await notes.flush();
    let at = NOON + 60;
    const said: string[] = [], fleet = new FleetBuys((l) => said.push(l), () => at);
    await fleet.carry("t", child, shared);
    await new FleetBuys(() => {}, () => at).carry("t", child, shared);
    // A deploy: the same worker with an empty book, which knows less and learns something new.
    const second = wrapSqlite(new DatabaseSync(":memory:"));
    await applyLedgerSchema(second);
    const after = new BuyNotes({ book: () => second, agent: () => ME, pretend: () => false, nowSec: () => NOON });
    after.searched([1, 4].map(coin));
    after.searched(null);
    after.blocked("market-unread");
    await after.flush();
    await new FleetBuys(() => {}, () => at).carry("t", second, shared, true);
    await shared.prepare("INSERT INTO agents (smart_account, owner_address, session_key_address, chain_id, caps, granted_at, expires_at, mode) VALUES (?, '0x', '0x', 4663, '{}', 0, 0, 'live')").run(ME);
    await shared.prepare("INSERT INTO decisions (id, agent_id, source, action, at) VALUES ('a', ?, 'brain', 'buy', ?)").run(ME, NOON);
    await shared
      .prepare(`INSERT INTO trades (agent_id, decision_id, kind, target, sell_token, buy_token, amount_usdg, status, created_at, budget_settled_at, user_op_hash, fill_side, fill_qty_raw)
                VALUES (?, 'a', 'swap', '', ?, ?, 5, 'landed', ?, ?, '0xop', 'buy', '9')`)
      .run(ME, CASH.USDG, coin(2), NOON + 7, NOON + 10);
    const { real } = (await countBuys(shared, DAY, { nowSec: at })).get(ME)!;
    assert.deepEqual([real.answered, real.asked, real.lost.look], [2, 3, { "token-paused": 1, "nothing-written": 1, "market-unread": 1 }]);
    assert.deepEqual([real.found, real.looked, real.yes, real.tried, real.sent, real.landed, real.booked, real.toSent, real.toLanded], [4, 1, 1, 1, 1, 1, 1, [7], [3]]);
    at += 3600;
    await fleet.pass(shared, [ME]);
    assert.equal(said.length, 2, said.join("\n"));
    assert.match(said[1]!, /found 4 \(the coin feed answered 2 of 3 times\), looked at 1, yes 1, through the trial 1, sent 1, landed 1, in the book 1; middle time from yes to sent 7 s, from sent to landed 3 s; lost 3 before a look \(market-unread 1\)/);
  } finally {
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
