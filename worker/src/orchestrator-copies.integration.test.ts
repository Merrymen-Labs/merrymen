/** Copies on an agent's word and on the round, through the orchestrator's own functions, with books on disk. */
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, afterEach, it } from "node:test";
import type { ChildProcess } from "node:child_process";
import { wrapSqlite, type Db } from "./db";
import { newsOf } from "./ledger-copies";
import { applyLedgerSchema } from "./store";
import type { TenantLease } from "./tenant-lease";

const fleet = realpathSync(mkdtempSync(path.join(os.tmpdir(), "merrymen-copies-")));
process.env.MERRYMEN_HOME = fleet;
process.env.MERRYMEN_HOSTED = "1";
delete process.env.DATABASE_URL;
const {
  adoptChildForTest, childHome, drainFleetForTest, fleetHaltFile, hasLeaseForTest, honourFleetHalt, hurryCopyForTest, mirrorLedgersForTest, resetDrainForTest,
  setLiveMirrorStoreForTest, setRetirementMemoryStoreForTest,
} = await import("./orchestrator");
const address = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as `0x${string}`;
const hash = (n: number) => `0x${n.toString(16).padStart(64, "0")}`;
const NOW = Math.floor(Date.now() / 1000);
const procs: FakeProc[] = [];
class FakeProc extends EventEmitter {
  constructor() { super(); procs.push(this); }
  readonly signals: string[] = [];
  /** What it does on being told to stop: by default nothing. */
  onKill = (): void => {};
  kill(signal?: NodeJS.Signals | number) { this.signals.push(String(signal)); this.onKill(); return true; }
}
const open: DatabaseSync[] = [];
after(() => { for (const db of open) db.close(); rmSync(fleet, { recursive: true, force: true }); });

/** The shared side, which counts what it is asked, by the words asked for, and can be held or taken away. */
function sharedSide() {
  const raw = new DatabaseSync(":memory:"); open.push(raw);
  const real = wrapSqlite(raw), asked: string[] = [];
  let before: (sql: string, args: unknown[]) => Promise<void> | void = () => {};
  const watch = (db: Db): Db => ({
    exec: async (sql) => { asked.push(sql); await before(sql, []); return db.exec(sql); },
    tx: (fn) => db.tx((t) => fn(watch(t))),
    prepare(sql) {
      const s = db.prepare(sql), ask = async (args: unknown[]) => { asked.push(sql); await before(sql, args); };
      return { async run(...a) { await ask(a); return s.run(...a); }, async get(...a) { await ask(a); return s.get(...a); }, async all(...a) { await ask(a); return s.all(...a); } };
    },
  });
  const db = watch(real);
  setLiveMirrorStoreForTest({ shared: db, dek: null, dialect: "sqlite" });
  return { raw, db, asked, hold: (fn: typeof before) => { before = fn; } };
}
afterEach(() => setLiveMirrorStoreForTest(null));

let next = 0xa000;
async function agent() {
  const tenant = address(next++), account = address(next++), home = childHome(tenant), proc = new FakeProc();
  mkdirSync(home, { recursive: true });
  const book = new DatabaseSync(path.join(home, "merrymen.db")); open.push(book);
  book.exec("PRAGMA journal_mode = WAL");
  await applyLedgerSchema(wrapSqlite(book));
  book.prepare(`INSERT INTO agents (smart_account,owner_address,session_key_address,chain_id,caps,granted_at,expires_at,status,hwm_usdg,mode)
    VALUES (?,?,?,4663,'{}',1,9999999999,'armed',120,'live')`).run(account, tenant, address(0xc92));
  let healthy = true, released = 0;
  const lease: TenantLease = { tenant, backend: "postgres", healthy: () => healthy, async release() { released++; } };
  const join = (as = proc) => adoptChildForTest(tenant, account, as, lease);
  join();
  return {
    tenant, account, home, book, proc, join, released: () => released,
    loseLease: () => { healthy = false; },
    says: () => hurryCopyForTest(tenant, proc as unknown as ChildProcess),
    trade: (n: number, status = "landed", at = NOW) => book.prepare("INSERT INTO trades (agent_id,kind,target,amount_usdg,status,user_op_hash,created_at) VALUES (?,'swap','x',1,?,?,?)").run(account, status, hash(n), at),
    event: () => book.prepare("INSERT INTO events (agent_id,level,message,created_at) VALUES (?,'ok','x',?)").run(account, NOW),
    marker: () => existsSync(path.join(home, "ledger-source-blocked.json")),
  };
}
const until = async (what: string, is: () => unknown) => { for (const end = Date.now() + 20_000; !is(); await new Promise((r) => setTimeout(r, 5))) assert.ok(Date.now() < end, what); };
const count = (raw: DatabaseSync, table: string, account: string) => Number((raw.prepare(`SELECT count(*) n FROM ${table} WHERE agent_id = ?`).get(account) as { n: number }).n);
const ledgerQuestions = (asked: string[]) => asked.filter((q) => /\b(trades|positions|mirror_state|equity)\b/.test(q)).length;

it("A WORD COPIES THAT AGENT AT ONCE and no other, and its owner's number grows only when there is something to see", async () => {
  const s = sharedSide(), a = await agent(), b = await agent();
  a.trade(1); a.says();
  await new Promise((r) => setTimeout(r, 30));
  assert.throws(() => count(s.raw, "trades", a.account), "before the first round there are no tables, and that round copies everybody");
  await mirrorLedgersForTest();
  assert.equal(count(s.raw, "trades", a.account), 1);
  assert.equal(await newsOf(s.db, a.tenant), 1);
  assert.equal(await newsOf(s.db, b.tenant), 1, "told once after a start, whatever is in the book: the one before may have died with the word in its mouth");

  a.trade(2); b.trade(3); a.says(); a.says(); a.says();
  await until("the trade is up", () => count(s.raw, "trades", a.account) === 2);
  await until("and its owner told", () => Number((s.raw.prepare("SELECT seq FROM owner_news WHERE tenant = ?").get(a.tenant) as { seq: number }).seq) === 2);
  assert.equal(count(s.raw, "trades", b.account), 0, "nobody else is copied for it");
  assert.equal(a.marker(), false);

  a.book.prepare("INSERT INTO equity (agent_id,eth_wei,cash_usdg,vault_usdg,positions_usdg,equity_usdg,at) VALUES (?,'0',1,0,0,1,?)").run(a.account, NOW);
  await mirrorLedgersForTest();
  assert.equal(count(s.raw, "equity", a.account), 1, "a valuation is copied");
  assert.equal(await newsOf(s.db, a.tenant), 2, "and is no news: there is one every tick");
  assert.equal(await newsOf(s.db, b.tenant), 2);
});

it("a holding that came, went or changed is news, and its price is none", async () => {
  const s = sharedSide(), a = await agent();
  const hold = (raw: string, price: number) => { a.book.exec("DELETE FROM positions"); a.book.prepare("INSERT INTO positions (agent_id,symbol,token,raw_balance,ui_multiplier,price_usd,value_usdg,updated_at) VALUES (?,'COIN','0x1',?,'1',?,10,?)").run(a.account, raw, price, NOW); };
  const seq = async () => await newsOf(s.db, a.tenant);
  hold("10", 1); await mirrorLedgersForTest(); assert.equal(await seq(), 1);
  hold("10", 2); await mirrorLedgersForTest(); assert.equal(await seq(), 1);
  assert.equal((s.raw.prepare("SELECT price_usd FROM positions WHERE agent_id = ?").get(a.account) as { price_usd: number }).price_usd, 2);
  hold("9", 2); await mirrorLedgersForTest(); assert.equal(await seq(), 2);
  a.book.exec("DELETE FROM positions"); await mirrorLedgersForTest(); assert.equal(await seq(), 3);
});

it("A BOOK THAT HAS NOT CHANGED IS PASSED OVER, one that has is not, and one that could not be copied whole is copied again", async () => {
  const s = sharedSide(), a = await agent();
  a.trade(11);
  await mirrorLedgersForTest();
  s.asked.length = 0;
  await mirrorLedgersForTest();
  assert.equal(ledgerQuestions(s.asked), 0);
  a.event();
  await mirrorLedgersForTest();
  assert.equal(count(s.raw, "events", a.account), 1);
  // One table fails: the others are copied, and nothing is passed over until it is there.
  a.event();
  s.hold((sql) => { if (/INSERT INTO events/.test(sql)) throw new Error("no room"); });
  await mirrorLedgersForTest();
  assert.equal(count(s.raw, "events", a.account), 1);
  s.hold(() => {});
  await mirrorLedgersForTest();
  assert.equal(count(s.raw, "events", a.account), 2);
  // The number could not be written: it is owed, though the book does not change any more.
  const seq = (await newsOf(s.db, a.tenant))!;
  a.event();
  s.hold((sql) => { if (/owner_news/.test(sql)) throw new Error("away"); });
  await mirrorLedgersForTest();
  s.hold(() => {});
  assert.equal(count(s.raw, "events", a.account), 3);
  await mirrorLedgersForTest();
  assert.equal((await newsOf(s.db, a.tenant))!, seq + 1);
});

it("the tables are planned once, and again after the database was away", async () => {
  const s = sharedSide(); await agent();
  const plans = () => s.asked.filter((q) => /CREATE TABLE IF NOT EXISTS mirror_state/.test(q)).length;
  await mirrorLedgersForTest(); await mirrorLedgersForTest(); await mirrorLedgersForTest();
  assert.equal(plans(), 1);
  const a = await agent(); a.trade(21);
  s.hold(() => { throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" }); });
  await mirrorLedgersForTest();
  assert.deepEqual(a.proc.signals, [], "nobody is stopped for it");
  s.hold(() => {});
  await mirrorLedgersForTest();
  assert.equal(plans(), 2);
  assert.equal(count(s.raw, "trades", a.account), 1);
  await mirrorLedgersForTest();
  assert.equal(plans(), 2);
});

it("ONE OWNER WHOSE COPY STANDS STILL AND ONE WHOSE BOOK IS BROKEN HOLD UP NOBODY", async () => {
  const s = sharedSide(), slow = await agent(), broken = await agent(), others = await Promise.all(Array.from({ length: 12 }, agent));
  await mirrorLedgersForTest();
  let go!: () => void;
  const gate = new Promise<void>((r) => (go = r));
  s.hold((_, args) => (args.includes(slow.tenant) ? gate : undefined));
  broken.book.exec("DROP TABLE trades");
  slow.trade(31); others.forEach((o, i) => o.trade(40 + i));
  const pass = mirrorLedgersForTest();
  await until("everybody else is copied", () => others.every((o) => count(s.raw, "trades", o.account) === 1));
  assert.equal(count(s.raw, "trades", slow.account), 0);
  // And their next word is heard while the slow one still stands.
  others[0]!.trade(60); others[0]!.says();
  await until("news beside a copy that stands still", () => count(s.raw, "trades", others[0]!.account) === 2);
  go();
  await pass;
  assert.equal(count(s.raw, "trades", slow.account), 1);
});

it("NEVER TWO COPIES OF ONE OWNER AT ONCE, whatever asks for them, and nothing is there twice", async () => {
  const s = sharedSide(), a = await agent();
  await mirrorLedgersForTest();
  // A copy reads the marks of its tables first and writes them behind the rows: two at once would read the same one.
  let inside = 0, most = 0;
  s.hold(async (sql, args) => { if (args[0] === a.tenant && /SELECT last_id, last_stamp FROM mirror_state/.test(sql)) { inside++; most = Math.max(most, inside); await new Promise((r) => setTimeout(r, 1)); inside--; } });
  const passes: Promise<void>[] = [];
  for (let n = 0; n < 40; n++) {
    a.trade(1_000 + n); a.event(); a.says();
    if (n % 10 === 0) passes.push(mirrorLedgersForTest());
    await new Promise((r) => setTimeout(r, 3));
  }
  await Promise.all(passes);
  await mirrorLedgersForTest();
  assert.equal(most, 1);
  assert.equal(count(s.raw, "trades", a.account), 40);
  assert.equal(count(s.raw, "events", a.account), 40);
});

it("without its lease nothing is copied on a word, nor for a process that is not the owner's worker any more", async () => {
  const s = sharedSide(), a = await agent();
  await mirrorLedgersForTest();
  a.trade(71);
  hurryCopyForTest(a.tenant, new FakeProc() as unknown as ChildProcess);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(count(s.raw, "trades", a.account), 0, "a word from a process that was replaced");
  a.loseLease(); a.says();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(count(s.raw, "trades", a.account), 0);
  assert.equal(hasLeaseForTest(a.tenant), true);
});

it("A TRADE THAT IS SETTLED LATE OR IN A CROWD DOES NOT STAY PENDING, and what is settled stays as it is", async () => {
  const s = sharedSide(), a = await agent();
  const statusOf = (n: number) => (s.raw.prepare("SELECT status FROM trades WHERE user_op_hash = ?").get(hash(n)) as { status: string }).status;
  const old = NOW - 9 * 86_400;
  a.trade(80, "submitted", old);
  for (let n = 0; n < 350; n++) a.trade(100 + n, "submitted", old + n);
  await mirrorLedgersForTest();
  assert.equal(statusOf(80), "submitted");
  // All at once, days later, and with 300 younger settled ones in front of them.
  for (let n = 0; n < 300; n++) a.trade(500 + n, "landed");
  a.book.exec("UPDATE trades SET status = 'landed', tx_hash = '0xabc' WHERE status = 'submitted'");
  await mirrorLedgersForTest();
  assert.equal(statusOf(80), "landed");
  assert.equal(Number((s.raw.prepare("SELECT count(*) n FROM trades WHERE agent_id = ? AND status = 'landed'").get(a.account) as { n: number }).n), 651);
  a.book.prepare("UPDATE trades SET status = 'reverted' WHERE user_op_hash = ?").run(hash(80));
  await mirrorLedgersForTest();
  assert.equal(statusOf(80), "landed", "only what waits is ever changed");
});

it("A LEASE DOES NOT GO WHILE ITS OWNER'S BOOK IS STILL BEING COPIED: a fleet that is halted lets it go when the copy ends", async () => {
  const s = sharedSide(), a = await agent(), b = await agent();
  await mirrorLedgersForTest();
  let go!: () => void, held = false;
  const gate = new Promise<void>((r) => (go = r));
  s.hold((sql, args) => { if (args.includes(a.account) && /INSERT INTO events/.test(sql)) { held = true; return gate; } });
  a.event(); a.says();
  await until("the copy is under way", () => held);
  writeFileSync(fleetHaltFile(), "");
  try {
    await honourFleetHalt();
    assert.ok(a.proc.signals.length && b.proc.signals.length, "the workers are stopped at once");
    assert.deepEqual([b.released(), hasLeaseForTest(b.tenant)], [1, false]);
    assert.deepEqual([a.released(), hasLeaseForTest(a.tenant)], [0, true], "another holder would copy the same rows now");
    await honourFleetHalt();
    assert.equal(a.released(), 0);
    go();
    await until("and goes behind it", () => a.released() === 1);
    assert.equal(hasLeaseForTest(a.tenant), false);
    assert.equal(count(s.raw, "events", a.account), 1);
    assert.equal(a.marker(), false, "the copy ended as every other, so nothing is in doubt");
  } finally { rmSync(fleetHaltFile(), { force: true }); }
});

it("THE FIRST COPY OF EVERY WORKER TELLS ITS OWNER, for rows also go up without one", async () => {
  const s = sharedSide(), a = await agent();
  await mirrorLedgersForTest(); await mirrorLedgersForTest();
  assert.equal(await newsOf(s.db, a.tenant), 1);
  // As after a crash: what the last worker booked was copied before the next one was started.
  a.join(new FakeProc());
  await mirrorLedgersForTest();
  assert.equal(await newsOf(s.db, a.tenant), 2);
  await mirrorLedgersForTest();
  assert.equal(await newsOf(s.db, a.tenant), 2);
});

it("A DATABASE PUT BACK WITHOUT ONE OF OUR TABLES stops nobody: it is planned again, and the copy goes on", async () => {
  for (const code of ["42P01", "42703"]) {
    const s = sharedSide(), a = await agent();
    await mirrorLedgersForTest();
    a.trade(95);
    let there = false;
    s.hold((sql) => {
      if (/CREATE TABLE IF NOT EXISTS mirror_state/.test(sql)) there = true;
      else if (!there && /mirror_state/.test(sql)) throw Object.assign(new Error("does not exist"), { code });
    });
    await mirrorLedgersForTest();
    assert.deepEqual([a.proc.signals, a.marker()], [[], false]);
    await mirrorLedgersForTest();
    assert.equal(count(s.raw, "trades", a.account), 1);
  }
});

it("MORE DECISIONS IN FIVE MINUTES THAN ONE BATCH all come up, also when the book does not change any more", async () => {
  const s = sharedSide(), a = await agent();
  const put = a.book.prepare("INSERT INTO decisions (id,agent_id,source,at) VALUES (?,?,'strategy',?)");
  for (let n = 0; n < 1_300; n++) put.run(`${a.account}-${n}`, a.account, NOW - 100 + (n % 7));
  for (let pass = 0; pass < 4; pass++) await mirrorLedgersForTest();
  assert.equal(count(s.raw, "decisions", a.account), 1_300);
  s.asked.length = 0;
  await mirrorLedgersForTest();
  assert.equal(ledgerQuestions(s.asked), 0, "and then it is passed over as any other");
});

// The last one: a drain is once for a process.
it("WHAT COMES UP WITH THE STOP IS NEWS TOO, and a number that cannot be written holds the stop up by nothing", async () => {
  const s = sharedSide(), a = await agent(), b = await agent();
  await mirrorLedgersForTest();
  // The workers of the tests before are still there: those told to stop have gone by now, and the others go with these.
  for (const proc of procs) if (proc.signals.length) proc.emit("exit", 0, null);
  for (const proc of procs) proc.onKill = () => {
    for (const one of [a, b]) if (one.proc === proc) one.trade(one === a ? 91 : 92);
    proc.onKill = () => {};
    setImmediate(() => proc.emit("exit", 0, null));
  };
  setRetirementMemoryStoreForTest({ shared: s.db, dek: null, dialect: "sqlite" });
  s.hold((sql, args) => { if (/owner_news/.test(sql) && args.includes(b.tenant)) throw new Error("away"); });
  try {
    await drainFleetForTest("SIGTERM", { budgetMs: 20_000, exit: () => {} });
    s.hold(() => {});
    assert.deepEqual([count(s.raw, "trades", a.account), await newsOf(s.db, a.tenant)], [1, 2]);
    assert.deepEqual([count(s.raw, "trades", b.account), await newsOf(s.db, b.tenant)], [1, 1]);
    assert.deepEqual([a.released(), b.released()], [1, 1]);
  } finally { setRetirementMemoryStoreForTest(null); resetDrainForTest(); }
});
