/**
 * COPIES THAT ARE CUT OFF, against a real, disposable LOCAL PostgreSQL: a supervisor killed in the middle of one, passes and
 * words on top of each other, and a database that is away for a while. Nothing is there twice, nothing is lost, and nobody's
 * worker is stopped for it. Never reads DATABASE_URL.
 *
 * Run with MERRYMEN_TEST_PG_URL=postgres://…@127.0.0.1:<port>/<db>.
 */
import assert from "node:assert/strict";
import { spawnSync, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { makePgDb, wrapSqlite, type Db } from "./db";
import { newsOf } from "./ledger-copies";
import { mirrorTenant } from "./ledger-mirror";
import { interruptedCopyDoubt } from "./ledger-safeguard";
import { applyLedgerSchema } from "./store";

const url = process.env.MERRYMEN_TEST_PG_URL ?? process.env.MERRYMEN_TEST_POSTGRES_URL;
/** Set in a supervisor of its own that makes one pass: at which question it is killed. */
const DIES_AT = Number(process.env.COPIES_DIES_AT ?? 0);
const address = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as `0x${string}`;
const hash = (n: number) => `0x${n.toString(16).padStart(64, "0")}`;
const NOW = Math.floor(Date.now() / 1000);
const TENANT = address(0xf01), ACCOUNT = address(0xf02);
class FakeProc extends EventEmitter { readonly signals: string[] = []; kill(s?: unknown) { this.signals.push(String(s)); return true; } }
const lease = (tenant: string) => ({ tenant: tenant as `0x${string}`, backend: "postgres" as const, healthy: () => true, async release() {} });

if (DIES_AT) {
  const { adoptChildForTest, mirrorLedgersForTest, setLiveMirrorStoreForTest } = await import("./orchestrator");
  let asked = 0;
  const count = () => { if (++asked === DIES_AT) process.kill(process.pid, "SIGKILL"); };
  const dying = (db: Db): Db => ({
    exec: (sql) => { count(); return db.exec(sql); }, tx: (fn) => db.tx((t) => fn(dying(t))),
    prepare(sql) { const s = db.prepare(sql); return { run: (...a) => { count(); return s.run(...a); }, get: (...a) => { count(); return s.get(...a); }, all: (...a) => { count(); return s.all(...a); } }; },
  });
  adoptChildForTest(TENANT, ACCOUNT, new FakeProc() as unknown as ChildProcess, lease(TENANT));
  setLiveMirrorStoreForTest({ shared: dying(await makePgDb(process.env.COPIES_URL!)), dek: null, dialect: "postgres" });
  await mirrorLedgersForTest();
  process.exit(0);
}

describe("copies that are cut off", { skip: !url }, () => {
  const fleet = realpathSync(mkdtempSync(path.join(os.tmpdir(), "merrymen-copies-pg-")));
  const schema = `mm_copies_${randomBytes(6).toString("hex")}`;
  const books: DatabaseSync[] = [];
  let shared: Db, admin: Db, scoped: string, orchestrator: typeof import("./orchestrator");

  before(async () => {
    const at = new URL(url!);
    assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(at.hostname), "only a disposable LOCAL PostgreSQL is allowed");
    delete process.env.DATABASE_URL;
    process.env.MERRYMEN_HOME = fleet; process.env.MERRYMEN_HOSTED = "1";
    admin = await makePgDb(at.toString());
    await admin.exec(`CREATE SCHEMA ${schema}`);
    at.searchParams.set("options", `-c search_path=${schema}`);
    scoped = at.toString();
    shared = await makePgDb(scoped);
    orchestrator = await import("./orchestrator");
  });
  after(async () => {
    orchestrator?.setLiveMirrorStoreForTest(null);
    for (const b of books) b.close();
    await admin?.exec(`DROP SCHEMA ${schema} CASCADE`);
    rmSync(fleet, { recursive: true, force: true });
  });

  async function book(tenant: `0x${string}`, account: `0x${string}`) {
    const home = orchestrator.childHome(tenant); mkdirSync(home, { recursive: true });
    const raw = new DatabaseSync(path.join(home, "merrymen.db")); books.push(raw);
    raw.exec("PRAGMA journal_mode = WAL");
    await applyLedgerSchema(wrapSqlite(raw));
    raw.prepare(`INSERT INTO agents (smart_account,owner_address,session_key_address,chain_id,caps,granted_at,expires_at,status,hwm_usdg,mode)
      VALUES (?,?,?,4663,'{}',1,9999999999,'armed',120,'live')`).run(account, tenant, address(1));
    const write = (from: number, n: number) => {
      for (let i = from; i < from + n; i++) {
        raw.prepare("INSERT INTO trades (agent_id,kind,target,amount_usdg,status,user_op_hash,created_at) VALUES (?,'swap','x',1,?,?,?)").run(account, i % 3 ? "landed" : "submitted", hash(i), NOW + i);
        raw.prepare("INSERT INTO events (agent_id,level,message,created_at) VALUES (?,'ok',?,?)").run(account, `event ${i}`, NOW + i);
        raw.prepare("INSERT INTO decisions (id,agent_id,source,at) VALUES (?,?,'strategy',?)").run(`${account}-${i}`, account, NOW + i);
      }
    };
    return { raw, home, write, settle: () => raw.exec("UPDATE trades SET status = 'landed', tx_hash = '0xabc' WHERE status = 'submitted'") };
  }
  /** Every row of the book is up, once, as it is there. */
  async function whole(raw: DatabaseSync, account: string, what: string) {
    for (const [table, columns, by] of [["trades", "user_op_hash, status", "user_op_hash"], ["events", "message", "message"], ["decisions", "id", "id"]] as const) {
      const want = raw.prepare(`SELECT ${columns} FROM ${table} ORDER BY ${by} COLLATE BINARY`).all().map((r) => ({ ...r }));
      const have = (await shared.prepare(`SELECT ${columns} FROM ${table} WHERE agent_id = ? ORDER BY ${by} COLLATE "C"`).all(account)).map((r) => ({ ...(r as object) }));
      assert.deepEqual(have, want, `${what}: ${table}`);
    }
  }

  it("KILLED IN THE MIDDLE OF A COPY, AT ANY POINT: the next supervisor finds it whole, and nothing is there twice", { timeout: 300_000 }, async () => {
    const { raw, home, write, settle } = await book(TENANT, ACCOUNT), marker = path.join(home, "ledger-source-blocked.json");
    orchestrator.adoptChildForTest(TENANT, ACCOUNT, new FakeProc() as unknown as ChildProcess, lease(TENANT));
    orchestrator.setLiveMirrorStoreForTest({ shared, dek: null, dialect: "postgres" });
    write(1, 5);
    await orchestrator.mirrorLedgersForTest();
    await whole(raw, ACCOUNT, "to begin with");
    const supervisor = (diesAt: number) => spawnSync(process.execPath, ["--import", "tsx", fileURLToPath(import.meta.url)],
      { env: { ...process.env, MERRYMEN_HOME: fleet, MERRYMEN_HOSTED: "1", COPIES_DIES_AT: String(diesAt), COPIES_URL: scoped }, encoding: "utf8", timeout: 60_000 });
    // Behind the plan of the tables, which a new process makes first and which has a few hundred questions of its own.
    const plan = await makingThePlan();
    let cut = 0;
    for (const [k, at] of [10, 25, 40, 60, 90].entries()) {
      write(100 * (k + 1), 6); settle();
      const seq = (await newsOf(shared, TENANT))!;
      const died = supervisor(plan + at);
      if (died.signal === "SIGKILL" && existsSync(marker)) {
        cut++;
        // What the next supervisor does before it starts the agent again (orchestrator.ts interruptedCopySettled).
        const child = wrapSqlite(raw), ino = String(lstatSync(path.join(home, "merrymen.db"), { bigint: true }).ino);
        assert.equal(await interruptedCopyDoubt({ marker: readFileSync(marker, "utf8"), book: ino, child, shared, tenant: TENANT }), null, `cut off at ${at}`);
        rmSync(marker);
      }
      const next = supervisor(1e9);
      assert.equal(next.status, 0, next.stderr);
      await whole(raw, ACCOUNT, `cut off at ${at}`);
      assert.ok((await newsOf(shared, TENANT))! > seq, "and the owner is told");
    }
    assert.ok(cut >= 2, `${cut} of them were cut off in the middle`);
  });

  /** How many questions a new process asks before its first copy: counted, for it changes with the tables. */
  async function makingThePlan(): Promise<number> {
    let asked = 0, atCopy = 0;
    const counting = (db: Db): Db => ({
      exec: (sql) => { asked++; return db.exec(sql); }, tx: (fn) => db.tx((t) => fn(counting(t))),
      prepare(sql) { const s = db.prepare(sql), one = () => { asked++; if (!atCopy && /FROM mirror_state/.test(sql)) atCopy = asked; }; return { run: (...a) => { one(); return s.run(...a); }, get: (...a) => { one(); return s.get(...a); }, all: (...a) => { one(); return s.all(...a); } }; },
    });
    books[0]!.exec("CREATE TABLE IF NOT EXISTS tick (n)");
    orchestrator.setLiveMirrorStoreForTest({ shared: counting(shared), dek: null, dialect: "postgres" });
    await orchestrator.mirrorLedgersForTest();
    orchestrator.setLiveMirrorStoreForTest({ shared, dek: null, dialect: "postgres" });
    assert.ok(atCopy > 0);
    return atCopy;
  }

  it("TWO WHO COPY ONE BOOK AT THE SAME MOMENT, whatever the lease says: the second takes its rows back, and nothing is there twice", async () => {
    for (const [round, first] of [true, false].entries()) {
      const tenant = address(0x4001 + round), account = address(0x4101 + round), { raw, write } = await book(tenant, account);
      write(500_000 + round * 1_000, 5);
      // The first time there is no mark yet, the second time there is one.
      if (!first) { await mirrorTenant({ tenant, child: wrapSqlite(raw), shared }); write(500_100 + round * 1_000, 5); }
      // Both have read the marks before either writes.
      let there = 0, open!: () => void;
      const both = new Promise<void>((r) => (open = r));
      const meet = (db: Db): Db => { let met = false; return { exec: (sql) => db.exec(sql), prepare: (sql) => db.prepare(sql), tx: async (fn) => { if (!met) { met = true; if (++there === 2) open(); await both; } return db.tx(fn); } }; };
      const reports = await Promise.all([0, 1].map(async () => mirrorTenant({ tenant, child: wrapSqlite(raw), shared: meet(await makePgDb(scoped)) })));
      await whole(raw, account, first ? "a first copy" : "a later one");
      assert.ok(reports.some((r) => /another copy/.test(Object.values(r.failed ?? {}).join())), "and it says so");
      const after = await mirrorTenant({ tenant, child: wrapSqlite(raw), shared });
      assert.equal(after.failed, undefined);
      await whole(raw, account, "and the next copy finds nothing to do");
    }
  });

  it("TWENTY OWNERS, passes and words on top of each other while they write: nothing twice, nothing lost, nobody stopped", { timeout: 120_000 }, async () => {
    const many = await Promise.all(Array.from({ length: 20 }, async (_, i) => {
      const tenant = address(0x1000 + i), account = address(0x2000 + i), proc = new FakeProc();
      const b = await book(tenant, account);
      orchestrator.adoptChildForTest(tenant, account, proc as unknown as ChildProcess, lease(tenant));
      return { ...b, tenant, account, proc, base: 10_000 * (i + 1) };
    }));
    // A database nobody has planned yet, and every owner's first copy at once.
    orchestrator.setLiveMirrorStoreForTest({ shared, dek: null, dialect: "postgres" });
    const passes: Promise<void>[] = [];
    for (let round = 0; round < 12; round++) {
      for (const m of many) { m.write(m.base + round * 3, 3); if (round % 4 === 3) m.settle(); orchestrator.hurryCopyForTest(m.tenant, m.proc as unknown as ChildProcess); }
      if (round % 3 === 0) passes.push(orchestrator.mirrorLedgersForTest());
      await new Promise((r) => setTimeout(r, 40));
    }
    await Promise.all(passes);
    await orchestrator.mirrorLedgersForTest();
    for (const m of many) { await whole(m.raw, m.account, m.tenant); assert.deepEqual(m.proc.signals, []); assert.equal(existsSync(path.join(m.home, "ledger-source-blocked.json")), false); }
  });

  it("THE DATABASE GOES AWAY AND COMES BACK while an agent trades: it trades on, and all of it is up with the next pass", { timeout: 120_000 }, async () => {
    const to = new URL(scoped), sockets = new Set<net.Socket>();
    let there = true;
    const door = net.createServer((c) => {
      if (!there) return void c.destroy();
      const s = net.connect(Number(to.port || 5432), to.hostname.replace(/[[\]]/g, ""));
      for (const [x, y] of [[c, s], [s, c]] as const) { sockets.add(x); x.on("error", () => y.destroy()); x.on("close", () => { sockets.delete(x); y.destroy(); }); x.pipe(y); }
    });
    await new Promise<void>((up) => door.listen(0, "127.0.0.1", up));
    const through = new URL(scoped); through.hostname = "127.0.0.1"; through.port = String((door.address() as net.AddressInfo).port);
    try {
      const tenant = address(0x3001), account = address(0x3002), proc = new FakeProc(), b = await book(tenant, account);
      orchestrator.adoptChildForTest(tenant, account, proc as unknown as ChildProcess, lease(tenant));
      orchestrator.setLiveMirrorStoreForTest({ shared: await makePgDb(through.toString()), dek: null, dialect: "postgres" });
      b.write(900_000, 10);
      await orchestrator.mirrorLedgersForTest();
      await whole(b.raw, account, "before");
      for (let round = 0; round < 4; round++) {
        // The first time in the middle of a pass.
        b.write(900_100 + round * 10, 10); b.settle();
        const pass = orchestrator.mirrorLedgersForTest();
        if (round === 0) await new Promise((r) => setTimeout(r, 15));
        there = false; for (const s of sockets) s.destroy();
        orchestrator.hurryCopyForTest(tenant, proc as unknown as ChildProcess);
        await pass;
      }
      there = true;
      const marker = path.join(b.home, "ledger-source-blocked.json");
      assert.equal(existsSync(marker), false, "a copy that ends in a fault leaves nothing in doubt");
      await orchestrator.mirrorLedgersForTest();
      await orchestrator.mirrorLedgersForTest();
      await whole(b.raw, account, "after");
      assert.deepEqual(proc.signals, []);
    } finally {
      there = false; for (const s of sockets) s.destroy();
      await new Promise((r) => door.close(r));
    }
  });
});
