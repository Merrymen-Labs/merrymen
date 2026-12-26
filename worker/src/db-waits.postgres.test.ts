/**
 * WHAT THIS PROCESS DOES WHEN POSTGRES GOES AWAY OR IS SLOW, with the real
 * driver: against a server that drops its connections or stops answering
 * (silent-postgres-fixture.ts, no database needed), and against a real one for
 * the limits the server enforces itself:
 *
 *   MERRYMEN_TEST_PG_URL=postgres://... npx tsx --test worker/src/db-waits.postgres.test.ts
 *
 * `pg` is a runtime-only dependency: where it is not installed there is
 * nothing here to test, and the suite skips itself.
 */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { DatabaseSilentError, isTransientDbError, makePgDb, resetPgPoolsForTest, setPgWaits, withAdvisoryLock } from "./db";
import { connectPgClient } from "./pg-kept";
import { silentPostgres, type SilentPostgres } from "./silent-postgres-fixture";

process.env.MERRYMEN_STORE_DEK ??= Buffer.alloc(32, 7).toString("base64");
const { PgGrantStore } = await import("./grant-store");
const { PgIdentityStore } = await import("./identity-store");

const driver = "pg";
const noDriver = await import(driver).then(() => false as const, () => "pg is not installed here");
const target = process.env.MERRYMEN_TEST_PG_URL;

const servers: SilentPostgres[] = [];
const server = async () => { const s = await silentPostgres(); servers.push(s); return s; };
afterEach(async () => {
  resetPgPoolsForTest();
  setPgWaits({ connectMs: 15_000, statementMs: null, quietMs: null, max: null });
  for (const s of servers.splice(0)) await s.close();
});
const until = async (what: string, ok: () => boolean) => {
  const deadline = Date.now() + 10_000;
  while (!ok()) { if (Date.now() > deadline) assert.fail(`never reached: ${what}`); await sleep(5); }
};
const took = async (what: Promise<unknown>) => { const t = Date.now(); await what; return Date.now() - t; };

describe("Postgres goes away", { skip: noDriver }, () => {
  it("AN IDLE CONNECTION THE SERVER CLOSES IS NOT THE END OF THE PROCESS: the next statement opens a new one", async () => {
    const pg = await server();
    pg.answer = () => "here";
    const db = await makePgDb(pg.url);
    assert.deepEqual(await db.prepare("SELECT v").get(), { v: "here" });
    pg.drop();
    // Without a listener the pool's 'error' event is an uncaught exception, which fails this test file.
    await until("the connection is gone", () => pg.open() === 0);
    await sleep(50);
    assert.deepEqual(await db.prepare("SELECT v").get(), { v: "here" });
    assert.equal(pg.greeted(), 2);
  });

  it("ONE THAT DIES IN THE MIDDLE OF A TRANSACTION FAILS THAT TRANSACTION, NOT THE PROCESS, and is not used again", async () => {
    const pg = await server();
    pg.answer = () => "here";
    const db = await makePgDb(pg.url);
    await assert.rejects(db.tx(async (tx) => {
      await tx.prepare("SELECT 1").get();
      pg.drop();
      await until("the connection is gone", () => pg.open() === 0);
      await sleep(50); // The event arrives while nothing is being asked.
      await tx.prepare("SELECT 2").get();
    }), (e: unknown) => isTransientDbError(e));
    assert.ok(!pg.seen.includes("COMMIT"));
    assert.deepEqual(await db.prepare("SELECT v").get(), { v: "here" });
  });

  it("A SERVER THAT TAKES A STATEMENT AND NEVER ANSWERS is an error after the limit, and its connection is not used again", async () => {
    setPgWaits({ statementMs: 150 });
    const pg = await server();
    const db = await makePgDb(pg.url);
    await db.prepare("SELECT 1").get();
    pg.mode = "mute";
    const ms = await took(assert.rejects(db.prepare("SELECT 2").get(), (e: unknown) => isTransientDbError(e)));
    assert.ok(ms >= 140 && ms < 3_000, `${ms} ms`);
    pg.mode = "answer";
    pg.answer = () => "again";
    assert.deepEqual(await db.prepare("SELECT v").get(), { v: "again" });
    assert.equal(pg.greeted(), 2, "a new connection, not the one that still owes an answer");
  });

  it("A ROLLBACK NOBODY ANSWERED CLOSES THE CONNECTION: the next caller never gets one with a transaction still open", async () => {
    setPgWaits({ statementMs: 100 });
    const pg = await server();
    const db = await makePgDb(pg.url);
    await assert.rejects(db.tx(async () => { pg.mode = "mute"; throw new Error("the caller's own"); }), /the caller's own/);
    pg.mode = "answer";
    pg.answer = () => "clean";
    assert.deepEqual(await db.prepare("SELECT v").get(), { v: "clean" });
    assert.equal(pg.greeted(), 2);
    assert.deepEqual(pg.seen.slice(0, 2), ["BEGIN", "ROLLBACK"]);
  });

  it("A TRANSACTION WHOSE STATEMENT WAS NEVER ANSWERED IS WAITED FOR ONCE: closing its connection rolls it back", async () => {
    setPgWaits({ statementMs: 300 }); // the client's own limit is 600 ms
    const pg = await server();
    const db = await makePgDb(pg.url);
    const ms = await took(assert.rejects(db.tx(async (tx) => { pg.mode = "mute"; await tx.prepare("SELECT 1").get(); }), (e: unknown) => isTransientDbError(e)));
    assert.ok(ms >= 550 && ms < 1_100, `${ms} ms`);
    assert.deepEqual(pg.seen, ["BEGIN", "SELECT 1"]);
    await until("the connection is closed", () => pg.open() === 0);
  });

  it("ONCE A WAIT HAS RUN OUT, NOBODY ELSE WAITS: all others fail at once and are not sent, then one asks again", async () => {
    setPgWaits({ statementMs: 150, quietMs: 1_500 });
    const pg = await server();
    const db = await makePgDb(pg.url);
    await db.prepare("SELECT 1").get();
    pg.mode = "mute";
    await assert.rejects(db.prepare("SELECT 2").get(), /Query read timeout/);
    const quietSince = Date.now(), sent = pg.seen.length;
    const ms = await took((async () => {
      for (let i = 0; i < 50; i++) await assert.rejects(db.prepare("SELECT many").all(), DatabaseSilentError);
      await assert.rejects(db.tx(async () => assert.fail("never begun")), DatabaseSilentError);
      await assert.rejects(db.exec("CREATE TABLE t (v TEXT)"), DatabaseSilentError);
      await assert.rejects(withAdvisoryLock(db, 1, 2, async () => assert.fail("never held")), (e: unknown) => isTransientDbError(e));
    })());
    assert.ok(ms < 1_000, `${ms} ms for 53 callers`);
    assert.equal(pg.seen.length, sent, "none of them was sent");
    pg.mode = "answer";
    pg.answer = () => "again";
    await sleep(Math.max(0, quietSince + 1_600 - Date.now()));
    assert.deepEqual(await db.prepare("SELECT v").get(), { v: "again" });
    assert.deepEqual(await db.prepare("SELECT v").get(), { v: "again" });
  });

  it("WHAT HAS BEGUN GOES ON while others are not sent", async () => {
    setPgWaits({ statementMs: 100, quietMs: 60_000 });
    const pg = await server();
    const db = await makePgDb(pg.url);
    pg.answer = () => "here";
    await db.tx(async (tx) => {
      pg.mode = "mute";
      await assert.rejects(db.prepare("SELECT 2").get(), /Query read timeout/);
      pg.mode = "answer";
      await assert.rejects(db.prepare("SELECT 3").get(), DatabaseSilentError);
      assert.deepEqual(await tx.prepare("SELECT v").get(), { v: "here" });
    });
    assert.equal(pg.seen.at(-1), "COMMIT");
    assert.deepEqual(await db.prepare("SELECT v").get(), { v: "here" }, "and an answer to anybody ends the quiet");
  });

  it("A CONNECTION THE SERVER CLOSES IS NO SILENCE: the next caller asks at once", async () => {
    setPgWaits({ statementMs: 5_000, quietMs: 60_000 });
    const pg = await server();
    const db = await makePgDb(pg.url);
    await db.prepare("SELECT 1").get();
    pg.mode = "mute";
    const lost = assert.rejects(db.prepare("SELECT 2").get(), (e: unknown) => isTransientDbError(e));
    await until("it was sent", () => pg.seen.includes("SELECT 2"));
    pg.drop();
    await lost;
    pg.mode = "answer";
    pg.answer = () => "here";
    assert.deepEqual(await db.prepare("SELECT v").get(), { v: "here" });
  });

  // The supervisor's pass begins with the list of grants: a wait there without
  // an end was a fleet nobody looked after, and a stop nobody carried out.
  const T = "0x00000000000000000000000000000000000000a1" as const;
  const limits = { connectMs: 1_000, statementMs: 100 };
  for (const [name, open] of [
    ["THE GRANTS", (url: string) => { const s = new PgGrantStore(url, "spot", (u) => connectPgClient(u, limits)); return () => s.listTenants(); }],
    ["THE IDENTITIES", (url: string) => { const s = new PgIdentityStore(url, (u) => connectPgClient(u, limits)); return () => s.get(T); }],
  ] as const) {
    it(`${name} ARE NOT WAITED FOR WITHOUT END: the silent connection is closed, and the next call has another`, async () => {
      const pg = await server();
      const read = open(pg.url), first = await read();
      pg.mode = "mute";
      const ms = await took(assert.rejects(read(), (e: unknown) => isTransientDbError(e)));
      assert.ok(ms < 3_000, `${ms} ms`);
      await until("the silent connection is closed", () => pg.open() === 0);
      pg.mode = "answer";
      assert.deepEqual(await read(), first);
      assert.equal(pg.greeted(), 2);
    });
  }

  it("A SERVER THAT NEVER GREETS is an error after connectMs, for every process", async () => {
    setPgWaits({ connectMs: 150 });
    const pg = await server();
    pg.mode = "deaf";
    const db = await makePgDb(pg.url);
    const ms = await took(assert.rejects(db.prepare("SELECT 1").get(), (e: unknown) => isTransientDbError(e)));
    assert.ok(ms >= 140 && ms < 3_000, `${ms} ms`);
  });

  it("A HOLDER WHOSE UNLOCK GETS NO ANSWER lets go by closing its connection, and keeps its result", async () => {
    setPgWaits({ statementMs: 100 });
    const pg = await server();
    pg.answer = (sql) => (/pg_try_advisory_lock/.test(sql) ? { name: "ok", is: true } : null);
    const db = await makePgDb(pg.url);
    assert.equal(await withAdvisoryLock(db, 1, 2, async () => { pg.mode = "mute"; return "done"; }), "done");
    await until("the connection that held the lock is closed", () => pg.open() === 0);
    pg.mode = "answer";
    assert.equal(await withAdvisoryLock(db, 1, 2, async () => "next"), "next");
    assert.equal(pg.greeted(), 2);
  });

  it("WITHOUT A LIMIT ASKED FOR, a statement may take as long as it takes", async () => {
    const pg = await server();
    const db = await makePgDb(pg.url);
    await db.prepare("SELECT 1").get();
    pg.mode = "mute";
    let settled = false;
    const slow = db.prepare("SELECT slow").get().then(() => { settled = true; }, () => { settled = true; });
    await sleep(400);
    assert.equal(settled, false);
    pg.drop();
    await slow;
  });

  it("a limit is a whole number of milliseconds", () => {
    for (const bad of [0, -1, 1.5, Number.NaN]) {
      assert.throws(() => setPgWaits({ statementMs: bad }), /not a limit/);
      assert.throws(() => setPgWaits({ connectMs: bad }), /not a limit/);
    }
    assert.throws(() => setPgWaits({ connectMs: null as unknown as number }), /not a limit/);
  });
});

describe("a real Postgres is slow", { skip: noDriver || (target ? false : "MERRYMEN_TEST_PG_URL is not set") }, () => {
  const sessionLimit = async (db: Awaited<ReturnType<typeof makePgDb>>) =>
    ((await db.prepare("SELECT current_setting('statement_timeout') AS t").get()) as { t: string }).t;

  it("THE SERVER ENDS A STATEMENT THAT IS MERELY SLOW, and its connection stays in use", async () => {
    setPgWaits({ statementMs: 200, max: 1 });
    const db = await makePgDb(target!);
    const pid = ((await db.prepare("SELECT pg_backend_pid() AS p").get()) as { p: number }).p;
    await db.tx(async (tx) => {
      assert.equal(((await tx.prepare("SELECT pg_backend_pid() AS p").get()) as { p: number }).p, pid);
      await assert.rejects(tx.prepare("SELECT pg_sleep(2)").get(), (e: unknown) => (e as { code?: string }).code === "57014" && isTransientDbError(e));
      throw new Error("over");
    }).catch((e: Error) => assert.equal(e.message, "over"));
    assert.equal(((await db.prepare("SELECT pg_backend_pid() AS p").get()) as { p: number }).p, pid, "rolled back and pooled, not thrown away");
  });

  it("BUILDING A SCHEMA IS NOT HELD TO IT, and the limit is back for the next statement, also after a build that failed", async () => {
    setPgWaits({ statementMs: 200, max: 1 });
    const db = await makePgDb(target!);
    assert.equal(await sessionLimit(db), "200ms");
    await db.exec("SELECT pg_sleep(0.6)");
    assert.equal(await sessionLimit(db), "200ms");
    await assert.rejects(db.exec("CREATE TABLE broken (no_such_type nothing_like_it)"));
    assert.equal(await sessionLimit(db), "200ms");
    // Held by an advisory lock too, where the statements run on one pinned connection.
    await withAdvisoryLock(db, 7, 7, async (locked) => {
      await locked.exec("SELECT pg_sleep(0.6)");
      assert.equal(await sessionLimit(locked), "200ms");
      await assert.rejects(locked.prepare("SELECT pg_sleep(2)").get(), (e: unknown) => (e as { code?: string }).code === "57014");
    });
  });

  it("INSIDE A TRANSACTION A SCHEMA CHANGE KEEPS THE CALLER'S OWN LIMIT", async () => {
    setPgWaits({ statementMs: 5_000, max: 1 });
    const db = await makePgDb(target!);
    await assert.rejects(db.tx(async (tx) => {
      await tx.exec("SET LOCAL statement_timeout = '100ms'");
      await tx.exec("SELECT pg_sleep(1)");
    }), (e: unknown) => (e as { code?: string }).code === "57014");
    assert.equal(await sessionLimit(db), "5s");
  });

  it("WITHOUT A LIMIT ASKED FOR the server has none either", async () => {
    const db = await makePgDb(target!);
    assert.equal(await sessionLimit(db), "0");
  });
});
