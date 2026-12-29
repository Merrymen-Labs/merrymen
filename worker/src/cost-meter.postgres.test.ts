/**
 * REAL POSTGRES: WHAT AN AGENT COSTS US, where the fleet and the web keep it.
 * Opt-in, like fleet-heartbeat.postgres.test.ts:
 *
 *   MERRYMEN_TEST_PG_URL=postgres://merrymen@localhost:55432/merrymen_pgtest \
 *     npx tsx --test worker/src/cost-meter.postgres.test.ts
 *
 * Skipped without it. A disposable LOCAL Postgres only, in a schema of its
 * own, dropped after; never DATABASE_URL.
 *
 * What only Postgres can say: that the ledger's own schema makes the table
 * there, that the upserts know which row each name means, and that its 64-bit
 * figures, which arrive as text, are added and not joined.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { addSpend, costLines, CostMeter, feesPaidFor, FleetCosts } from "./cost-meter";
import { makePgDb, wrapSqlite } from "./db";
import { applyLedgerSchema } from "./store";

const url = process.env.MERRYMEN_TEST_PG_URL;
const NOON = Date.parse("2026-12-24T12:00:00Z") / 1000;

test("Postgres: the days, added to, carried up and said", { skip: !url, timeout: 60_000 }, async () => {
  const target = new URL(url!);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname), "disposable LOCAL PostgreSQL only");
  const pg = createRequire(import.meta.url)("pg");
  const admin = new pg.Client({ connectionString: target.toString() });
  await admin.connect();
  const schema = `mm_cost_meter_${randomBytes(8).toString("hex")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const scoped = new URL(target);
  scoped.searchParams.set("options", `-c search_path=${schema} -c statement_timeout=10000`);
  const db = await makePgDb(scoped.toString());
  const child = new DatabaseSync(":memory:");
  try {
    await applyLedgerSchema(db);
    // The web's own row, twice: added.
    await addSpend(db, "0xa", "web", { what: "talks", usd6: 300 }, NOON);
    await addSpend(db, "0xa", "web", { what: "talks", usd6: null }, NOON + 1);

    child.exec(`CREATE TABLE cost_days (agent_id TEXT, day TEXT, place TEXT, looks INTEGER DEFAULT 0, looks_usd6 INTEGER DEFAULT 0, asks INTEGER DEFAULT 0, asks_usd6 INTEGER DEFAULT 0,
      talks INTEGER DEFAULT 0, talks_usd6 INTEGER DEFAULT 0, unpriced INTEGER DEFAULT 0, fees INTEGER DEFAULT 0, fees_usd6 INTEGER DEFAULT 0, updated_at INTEGER, PRIMARY KEY (agent_id, day, place))`);
    const book = wrapSqlite(child as never), lines: string[] = [];
    let now = NOON;
    const fleet = new FleetCosts("watch", (l) => lines.push(l), () => now);
    for (const usd6 of [4000, 5000]) {
      await addSpend(book, "0xa", "worker", { what: "looks", usd6 }, now);
      await fleet.carry("t", book, db);
      now += 60;
    }
    const rows = (await db.prepare("SELECT place, looks, looks_usd6, talks, talks_usd6, unpriced FROM cost_days ORDER BY place").all()) as Record<string, unknown>[];
    assert.deepEqual(rows.map((r) => [r.place, ...["looks", "looks_usd6", "talks", "talks_usd6", "unpriced"].map((c) => Number(r[c]))]), [["web", 0, 0, 2, 300, 1], ["worker", 2, 9000, 0, 0, 0]]);

    // Fees out of the ledger's own trades, each operation once.
    for (const [op, wei] of [["0xAA", "10000000000000"], ["0xaa", "10000000000000"], ["0xbb", "5000000000000"], ["0xcc", null]] as const)
      await db.prepare("INSERT INTO trades (agent_id, kind, target, amount_usdg, user_op_hash, status, sponsored_gas_wei, created_at) VALUES (?, 'swap', 'X', 1, ?, 'landed', ?, ?)").run("0xb", op, wei, NOON);
    assert.deepEqual((await feesPaidFor(db, "0xb", NOON - 60, NOON + 60)).map((f) => f.wei).sort((a, b) => Number(a - b)), [5_000_000_000_000n, 10_000_000_000_000n]);
    await new CostMeter({ position: "watch", book: () => db, agent: () => "0xb", nowSec: () => NOON }).countFees(async () => 4000n * 10n ** 8n);

    assert.deepEqual((await costLines(db, "2026-12-24"))[0],
      "cost| 2026-12-24 2 agents: thinking $0.009 (2 looks, 0 questions), messages $0.000 (2), network fees $0.060 (2), together $0.069; 1 answers without a price are not in it; the last 30 days $0.069");
    assert.deepEqual(lines, []);
  } finally {
    child.close();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
