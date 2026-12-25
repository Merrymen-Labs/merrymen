/**
 * THE SMALL STORES WHEN POSTGRES GOES AWAY (pg-kept.ts), through the real `pg`
 * driver, against a server that drops its connections, stops answering or does
 * not even greet (silent-postgres-fixture.ts, no database needed).
 *
 * `pg` is a runtime-only dependency: where it is not installed there is
 * nothing here to test, and the suite skips itself.
 */
import assert from "node:assert/strict";
import { afterEach, before, describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { PgFollowStore } from "./follow-store";
import { PgImageStore } from "./image-store";
import { postgresAnswers } from "./pg-heard";
import { connectPgClient, keptPgClient, type PgLimits } from "./pg-kept";
import { PgSettingsStore } from "./settings-store";
import { silentPostgres, type SilentPostgres } from "./silent-postgres-fixture";

const driver = "pg";
const noDriver = await import(driver).then(() => false as const, () => "pg is not installed here");
const T = "0x00000000000000000000000000000000000000a1" as const;

const servers: SilentPostgres[] = [];
const server = async () => { const s = await silentPostgres(); servers.push(s); return s; };
afterEach(async () => { for (const s of servers.splice(0)) await s.close(); });
before(() => { process.env.MERRYMEN_STORE_DEK ??= Buffer.alloc(32, 7).toString("base64"); });

const gone = async (pg: SilentPostgres) => {
  pg.drop();
  const deadline = Date.now() + 10_000;
  while (pg.open() > 0) { if (Date.now() > deadline) assert.fail("the connection is still open"); await sleep(5); }
  await sleep(50); // its event arrives while nobody asks anything
};
const short: PgLimits = { connectMs: 150, statementMs: 100 };
const briefly = (url: string) => connectPgClient(url, short);

describe("one connection, kept and replaced", { skip: noDriver }, () => {
  it("callers that arrive together share one connection, and its tables are made once", async () => {
    const pg = await server();
    const client = keptPgClient(() => connectPgClient(pg.url), async (c) => { await c.query("CREATE TABLE x"); });
    const [a, b] = await Promise.all([client(), client()]);
    assert.equal(a, b);
    await (await client()).query("SELECT 1");
    assert.equal(pg.greeted(), 1);
    assert.equal(pg.seen.filter((s) => s === "CREATE TABLE x").length, 1);
  });

  it("a server that does not even greet ends the wait, leaves nothing open, and the next call tries again", async () => {
    const pg = await server();
    pg.mode = "deaf";
    const client = keptPgClient(() => briefly(pg.url));
    await assert.rejects(client(), /timeout expired/);
    await sleep(30);
    assert.equal(pg.open(), 0);
    pg.mode = "answer";
    await (await client()).query("SELECT 1");
  });

  it("a statement nobody answers ends, and the connection it was sent on is never used again", async () => {
    const pg = await server();
    const client = keptPgClient(() => briefly(pg.url));
    const c = await client();
    pg.mode = "mute";
    await assert.rejects(c.query("INSERT once"), /Query read timeout/);
    pg.mode = "answer";
    await (await client()).query("SELECT 1");
    assert.equal(pg.greeted(), 2);
    assert.equal(pg.seen.filter((s) => s === "INSERT once").length, 1, "what was lost is never sent a second time");
  });

  it("what the server answered is heard by whoever waits for the database (pg-heard.ts), and a wait that ran out is not", async () => {
    const pg = await server();
    const c = await keptPgClient(() => briefly(pg.url))();
    const before = postgresAnswers();
    await c.query("SELECT 1");
    assert.equal(postgresAnswers(), before + 1);
    pg.mode = "mute";
    await assert.rejects(c.query("SELECT 2"), /Query read timeout/);
    assert.equal(postgresAnswers(), before + 1);
  });

  it("a statement the server turned down leaves the connection as it is", async () => {
    let asked = 0;
    const client = keptPgClient(async () => {
      asked += 1;
      return { query: async () => { throw Object.assign(new Error("duplicate key"), { code: "23505" }); } };
    });
    await assert.rejects((await client()).query("INSERT"), /duplicate key/);
    await assert.rejects((await client()).query("INSERT"), /duplicate key/);
    assert.equal(asked, 1);
  });
});

/** Each store: one harmless read, before and after its connection is gone. */
const stores: [string, (url: string) => () => Promise<unknown>][] = [
  ["settings", (url) => { const s = new PgSettingsStore(url, "spot"); return () => s.get(T); }],
  ["the Perps wallet's settings", (url) => { const s = new PgSettingsStore(url, "perps"); return () => s.get(T); }],
  ["follows", (url) => { const s = new PgFollowStore(url); return () => s.following(T); }],
  ["pictures", (url) => { const s = new PgImageStore(url); return () => s.get(T, "avatar"); }],
];
describe("a restart of Postgres is one failed call at most, not a store that is gone for good", { skip: noDriver }, () => {
  for (const [name, open] of stores) {
    it(name, async () => {
      const pg = await server();
      const read = open(pg.url);
      const first = await read();
      await gone(pg);
      assert.deepEqual(await read(), first);
      assert.equal(pg.greeted(), 2);
    });
  }

  it("the settings' tables are looked for again on the new connection", async () => {
    const pg = await server();
    const s = new PgSettingsStore(pg.url, "spot");
    await s.get(T);
    await gone(pg);
    await s.put(T, { agentName: "Much" });
    assert.equal(pg.seen.filter((q) => q.includes("CREATE TABLE IF NOT EXISTS tenant_settings")).length, 2);
  });
});
