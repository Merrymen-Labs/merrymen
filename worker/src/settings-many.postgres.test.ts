/**
 * Many tenants' settings in one read, on the hosted store (PgSettingsStore.getMany).
 *
 * Opt-in, disposable LOCAL PostgreSQL only:
 *   MERRYMEN_TEST_PG_URL=postgres://... npx tsx --test worker/src/settings-many.postgres.test.ts
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { test } from "node:test";

const url = process.env.MERRYMEN_TEST_PG_URL;
interface Client {
  connect(): Promise<void>;
  query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  end(): Promise<void>;
}

test("one read answers for all of them, and says which it could not open", { skip: !url, timeout: 60_000 }, async () => {
  const target = new URL(url!);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(target.hostname), "only a disposable local PostgreSQL is allowed");
  process.env.MERRYMEN_STORE_DEK = Buffer.alloc(32, 7).toString("base64");
  const pg = createRequire(import.meta.url)("pg") as { Client: new (config: { connectionString: string }) => Client };
  const schema = `mm_settings_many_${randomBytes(8).toString("hex")}`;
  const admin = new pg.Client({ connectionString: target.toString() });
  await admin.connect();
  await admin.query(`CREATE SCHEMA ${schema}`);
  const scoped = new URL(target);
  scoped.searchParams.set("options", `-c search_path=${schema}`);
  const { connectPgClient } = await import("./pg-kept");
  const { PgSettingsStore } = await import("./settings-store");
  const asked: string[] = [];
  const connect = async () => {
    const c = await connectPgClient(scoped.toString());
    return { query: (sql: string, params?: unknown[]) => { asked.push(sql); return c.query(sql, params); }, end: () => (c as unknown as Client).end() };
  };
  const tenant = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as `0x${string}`;
  try {
    const spot = new PgSettingsStore(scoped.toString(), "spot", connect);
    for (let n = 1; n <= 40; n++) await spot.put(tenant(n), { publicBook: n % 2 === 0, agentName: `Agent ${n}` });
    await admin.query(`UPDATE ${schema}.tenant_settings SET sealed = 'not ours' WHERE tenant = $1`, [tenant(7)]);
    asked.length = 0;
    const got = await spot.getMany(Array.from({ length: 41 }, (_, i) => tenant(i + 1)));
    assert.equal(asked.length, 1);
    assert.equal(got.size, 40);
    assert.equal(got.has(tenant(7)), false, "there, and not readable: not in the map");
    assert.equal(got.get(tenant(41)), null, "nothing stored");
    assert.equal(got.get(tenant(6))!.agentName, "Agent 6");
    assert.equal([...got.values()].filter((s) => s?.publicBook === true).length, 20);
    asked.length = 0;
    assert.equal((await spot.getMany([])).size, 0);
    assert.equal(asked.length, 0, "nobody asked for: nothing asked");

    const perps = new PgSettingsStore(scoped.toString(), "perps", connect);
    assert.deepEqual([...await perps.getMany([tenant(1)])], [[tenant(1), null]]);
    const tables = await admin.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = $1`, [schema]);
    assert.ok(!tables.rows.some((r) => r.table_name === "perps_tenant_settings"), "a read makes no table");
  } finally {
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  }
});
