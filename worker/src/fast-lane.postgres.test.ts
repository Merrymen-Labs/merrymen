/**
 * THE QUESTION ABOUT HELD COINS, against the finder's own tables. Opt-in like
 * finder.postgres.test.ts and with the same variable, MERRYMEN_TEST_PG_URL.
 *
 * A disposable LOCAL Postgres only, in a schema of its own, dropped after.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import test from "node:test";
import { CHAINS } from "../../packages/core/src/index";
import { makePgDb } from "./db";
import { startFastLane, type AgentHere, type PriceHint } from "./fast-lane";
import { COIN_SCHEMA } from "./finder/store";

const url = process.env.MERRYMEN_TEST_PG_URL, addr = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;

test("Postgres: held coins are asked for in one short question, and only what is fresh and moved is told", { skip: !url, timeout: 120_000 }, async (t) => {
  const target = new URL(url!);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname), "disposable LOCAL PostgreSQL only");
  const pg = createRequire(import.meta.url)("pg"), admin = new pg.Client({ connectionString: target.toString() });
  await admin.connect();
  const schema = `mm_lane_${randomBytes(8).toString("hex")}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  const scoped = new URL(target); scoped.searchParams.set("options", `-c search_path=${schema} -c statement_timeout=20000`);
  const db = await makePgDb(scoped.toString()), got: PriceHint[] = [], said: string[] = [], ms: number[] = [];
  const holder = { proc: { connected: true, send: (m: PriceHint) => { got.push(m); return true; } }, coins: [addr(5), addr(7), addr(999_999)] } as unknown as AgentHere;
  const until = async (ok: () => boolean) => { for (let i = 0; i < 400 && !ok(); i++) await new Promise((r) => setTimeout(r, 25)); assert.ok(ok(), JSON.stringify({ got, said })); };
  const timed = { ...db, prepare: (sql: string) => { const q = db.prepare(sql); return { ...q, get: q.get.bind(q), all: async (...a: unknown[]) => { const from = performance.now(); try { return await q.all(...a); } finally { ms.push(performance.now() - from); } } }; } } as typeof db;
  const stop = startFastLane({ env: { MERRYMEN_FINDER: "1" }, db: async () => timed, agents: () => [holder], log: (l) => said.push(l), everyMs: 20 })!;
  t.after(async () => { stop(); await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end(); });
  await until(() => said.includes("fast look at held coins: no finder has written here yet"));
  await db.exec(COIN_SCHEMA);
  const now = () => Math.floor(Date.now() / 1000);
  await db.exec(`INSERT INTO coin (chain, address, first_seen) SELECT '${CHAINS.robinhood}', '0x' || lpad(to_hex(n), 40, '0'), 1 FROM generate_series(1, 50000) n`);
  // The same address on the other chain is another coin.
  await db.exec(`INSERT INTO coin (chain, address, first_seen) VALUES ('${CHAINS.solana}', '${addr(5)}', 1)`);
  await db.exec(`INSERT INTO coin_now (coin_id, chain, price, price_at, size_usd) SELECT id, chain, CASE WHEN chain = '${CHAINS.solana}' THEN 99 ELSE 0.01 END, 1, CASE WHEN address = '${addr(7)}' THEN NULL ELSE 80000 END FROM coin`);
  await db.exec("ANALYZE coin"); await db.exec("ANALYZE coin_now");
  await db.prepare("INSERT INTO finder_mark (source, at) VALUES (?, ?)").run(CHAINS.robinhood, now() - 100);
  await until(() => said.some((l) => /old/.test(l))); assert.equal(got.length, 0);
  await db.prepare("UPDATE finder_mark SET at = ?").run(now()); await until(() => got.length === 2);
  assert.deepEqual(got.map((h) => [h.coin, h.price, h.sizeUsd]).sort(), [[addr(5), 0.01, 80_000], [addr(7), 0.01, null]]);
  await db.exec(`UPDATE coin_now SET price = 0.0088 WHERE coin_id = (SELECT id FROM coin WHERE chain = '${CHAINS.robinhood}' AND address = '${addr(5)}')`);
  await db.prepare("UPDATE finder_mark SET at = ?").run(now()); await until(() => got.length === 3); assert.deepEqual([got[2]!.coin, got[2]!.price], [addr(5), 0.0088]);
  const l = ms.slice(-20).sort((a, b) => a - b); t.diagnostic(`one question among 50,000 coins: ${l[10]!.toFixed(1)} ms in the middle, ${l.at(-1)!.toFixed(1)} at most`);
});
