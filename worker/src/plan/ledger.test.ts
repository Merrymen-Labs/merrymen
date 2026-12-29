/**
 * THE FLAT PRICE'S LEDGER AGAINST A CHAIN THAT ANSWERS AS IT PLEASES: a payment is counted once, whoever reports it
 * and however often it is read; it counts for whoever paid; and nobody rests on a ledger nobody could read.
 *
 * On SQLite always, and on a local Postgres when MERRYMEN_TEST_PG_URL names one (its own schema, dropped at the end).
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { after, before, beforeEach, describe, it } from "node:test";
import { TRANSFER_TOPIC, type RawChainLog, type RpcCall } from "../chain-capital";
import { makePgDb, wrapSqlite, type Db } from "../db";
import { PERPS_WALLETS_DDL } from "../perps-wallets";
import { applyLedgerSchema } from "../store";
import { fleetPlan, ownPlan } from "./answers";
import { PLAN_CONFIRMATIONS, readHandedIn, scanPayments } from "./chain";
import type { PlanWord } from "./gate";
import { PlanPass, planStandings, scanMark } from "./pass";
import { DAY, PLAN_TOKEN, planSettingsOf } from "./settings";
import { bookPayments, makePlanTables, markOf, noteAlive, planTablesThere } from "./store";

const PG = process.env.MERRYMEN_TEST_PG_URL;
const TO = "0x1111111111111111111111111111111111111111";
const A = "0x" + "a1".repeat(20), B = "0x" + "b2".repeat(20), OWNER_A = "0x" + "aa".repeat(20), OWNER_B = "0x" + "bb".repeat(20), A2 = "0x" + "a2".repeat(20), STRANGER = "0x" + "cc".repeat(20);
const T0 = 1_800_000_000;
const topic = (a: string) => "0x" + a.slice(2).padStart(64, "0");
const settings = (mode: string, o: Record<string, string> = {}) =>
  planSettingsOf({ MERRYMEN_HOSTED: "1", DATABASE_URL: "x", MERRYMEN_PLAN: mode, MERRYMEN_PLAN_ADDRESS: TO, MERRYMEN_PLAN_SINCE: "2026-01-01", ...o });

/** A chain of one block a second, begun long before T0. */
class Chain {
  head = 2_000_000;
  readonly t0 = T0 - 2_000_000;
  logs: RawChainLog[] = [];
  reverted = new Set<string>();
  broken: string | null = null;
  asked: string[] = [];
  private n = 0;
  at = (time: number) => time - this.t0;
  pay(from: string, dollars: number, time: number, o: { to?: string; token?: string } = {}): string {
    const tx = "0x" + (++this.n).toString(16).padStart(64, "f");
    this.logs.push({ address: o.token ?? PLAN_TOKEN, topics: [TRANSFER_TOPIC, topic(from), topic(o.to ?? TO)], data: "0x" + BigInt(Math.round(dollars * 1e6)).toString(16).padStart(64, "0"), blockNumber: "0x" + this.at(time).toString(16), transactionHash: tx, logIndex: "0x" + this.n.toString(16) });
    return tx;
  }
  rpc: RpcCall = async (method, params) => {
    this.asked.push(method);
    if (this.broken === method) throw new Error("the node does not answer");
    if (method === "eth_blockNumber") return "0x" + this.head.toString(16);
    if (method === "eth_getBlockByNumber") return { timestamp: "0x" + (this.t0 + Number(params[0])).toString(16) };
    if (method === "eth_getLogs") {
      const f = params[0] as { fromBlock: string; toBlock: string; address: string; topics: string[] };
      return this.logs.filter((l) => l.address.toLowerCase() === f.address.toLowerCase() && l.topics[2] === f.topics[2] && Number(l.blockNumber) >= Number(f.fromBlock) && Number(l.blockNumber) <= Number(f.toBlock) && Number(l.blockNumber) <= this.head && !this.reverted.has(l.transactionHash));
    }
    if (method === "eth_getTransactionReceipt") {
      const logs = this.logs.filter((l) => l.transactionHash === params[0]);
      if (logs.length === 0 || Number(logs[0]!.blockNumber) > this.head) return null;
      return { status: this.reverted.has(params[0] as string) ? "0x0" : "0x1", blockNumber: logs[0]!.blockNumber, transactionHash: params[0], logs: this.reverted.has(params[0] as string) ? [] : logs };
    }
    throw new Error(`nobody asks ${method}`);
  };
  /** The clock and the chain, moved together. */
  goTo(time: number) { this.head = this.at(time); }
}

for (const kind of ["sqlite", "postgres"] as const) {
  describe(`the ledger of the flat price, on ${kind}`, { skip: kind === "postgres" && !PG }, () => {
    let db: Db, chain: Chain, end = async () => {};
    const schema = `mm_plan_${randomBytes(6).toString("hex")}`;
    before(async () => {
      if (kind === "sqlite") { db = wrapSqlite(new DatabaseSync(":memory:")); }
      else {
        const url = new URL(PG!);
        assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname), "only a disposable local Postgres");
        const pg = createRequire(import.meta.url)("pg") as { Client: new (c: { connectionString: string }) => { connect(): Promise<void>; query(q: string): Promise<unknown>; end(): Promise<void> } };
        const admin = new pg.Client({ connectionString: url.toString() });
        await admin.connect();
        await admin.query(`CREATE SCHEMA ${schema}`);
        const own = new URL(url);
        own.searchParams.set("options", `-c search_path=${schema}`);
        db = await makePgDb(own.toString());
        end = async () => { await admin.query(`DROP SCHEMA ${schema} CASCADE`); await admin.end(); const pool = db as unknown as { pool?: { end?: () => Promise<void> } }; await pool.pool?.end?.(); };
      }
      await applyLedgerSchema(db);
      await db.exec(`CREATE TABLE IF NOT EXISTS agent_account (smart_account TEXT PRIMARY KEY, tenant TEXT NOT NULL, claimed_at BIGINT NOT NULL)`);
      await db.exec(PERPS_WALLETS_DDL);
    });
    after(() => end());
    const buy = (account: string, at: number, o: { status?: string; side?: string } = {}) =>
      db.prepare(`INSERT INTO trades (agent_id, kind, target, amount_usdg, status, fill_side, created_at) VALUES (?, 'swap', 'x', 5, ?, ?, ?)`).run(account, o.status ?? "landed", o.side ?? "buy", at);
    const rows = async () => Number((await db.prepare(`SELECT COUNT(*) AS n FROM plan_payments`).get() as { n: number }).n);
    beforeEach(async () => {
      chain = new Chain();
      for (const t of ["plan_payments", "plan_prices", "plan_standstills", "plan_marks"]) if (await planTablesThere(db)) await db.prepare(`DELETE FROM ${t}`).run();
      for (const t of ["agent_account", "perps_wallets", "trades"]) await db.prepare(`DELETE FROM ${t}`).run();
      await db.prepare(`INSERT INTO agent_account (smart_account, tenant, claimed_at) VALUES (?, ?, ?), (?, ?, ?)`).run(A, OWNER_A, T0 - 100, B, OWNER_B, T0 - 100);
    });
    const passOf = (mode: string, told: Map<string, PlanWord>, clock: { now: number }, o: Record<string, string> = {}, lines: string[] = []) =>
      new PlanPass({ settings: settings(mode, o), db: async () => db, rpc: chain.rpc, owners: () => [OWNER_A, OWNER_B], tell: (w, word) => { told.set(w, word); }, log: (l) => lines.push(l), now: () => clock.now });

    it("off: nobody is asked anything, no table is made", async () => {
      if (await planTablesThere(db)) for (const t of ["plan_payments", "plan_prices", "plan_standstills", "plan_marks"]) await db.exec(`DROP TABLE ${t}`);
      const never = () => { throw new Error("asked"); };
      const pass = new PlanPass({ settings: planSettingsOf({}), db: never, rpc: never, owners: never, tell: never, log: never });
      assert.equal(await pass.run(), "off");
      assert.equal(await planTablesThere(db), false);
      assert.equal((await fleetPlan(db, planSettingsOf({}), T0)).agents.paid, 0);
      assert.equal((await ownPlan(db, settings("on"), OWNER_A, T0)).state, "unread");
    });

    it("a payment is counted once: found by the scan, found again, and handed in afterwards", async () => {
      await makePlanTables(db);
      chain.goTo(T0 + DAY);
      const tx = chain.pay(A, 15, T0 + DAY - 1_000);
      const one = await scanPayments(chain.rpc, TO, null);
      assert.deepEqual(one.payments, [{ txHash: tx, logIndex: 1, account: A, paidTo: TO, amountRaw: 15_000_000n, block: chain.at(T0 + DAY - 1_000), at: T0 + DAY - 1_000 }]);
      assert.equal(await bookPayments(db, one.payments, "scan", T0), 1);
      const two = await scanPayments(chain.rpc, TO, one.upTo);
      assert.equal(two.payments.length, 1); // read again behind the mark, for a node that was behind
      assert.equal(await bookPayments(db, two.payments, "scan", T0), 0);
      const three = await readHandedIn(chain.rpc, tx, [TO]);
      assert.equal(three.kind === "paid" && await bookPayments(db, three.payments, "page", T0), 0);
      assert.equal(await rows(), 1);
    });

    it("handed in by the page first: unseen, too young, then counted, and the scan finds nothing new", async () => {
      await makePlanTables(db);
      const tx = chain.pay(A, 15, T0 + 50);
      chain.goTo(T0 + 40);
      assert.deepEqual(await readHandedIn(chain.rpc, tx, [TO]), { kind: "unseen" });
      chain.goTo(T0 + 50 + PLAN_CONFIRMATIONS - 1);
      assert.deepEqual(await readHandedIn(chain.rpc, tx, [TO]), { kind: "young", deep: PLAN_CONFIRMATIONS - 1 });
      assert.equal((await scanPayments(chain.rpc, TO, null)).payments.length, 0);
      chain.goTo(T0 + 50 + PLAN_CONFIRMATIONS);
      const r = await readHandedIn(chain.rpc, tx, [TO]);
      assert.equal(r.kind === "paid" && await bookPayments(db, r.payments, "page", T0), 1);
      assert.equal(await bookPayments(db, (await scanPayments(chain.rpc, TO, null)).payments, "scan", T0), 0);
    });

    it("reported by somebody else it still counts for whoever paid", async () => {
      await makePlanTables(db);
      await buy(A, T0); await buy(B, T0);
      chain.goTo(T0 + 8 * DAY);
      const r = await readHandedIn(chain.rpc, chain.pay(A, 15, T0 + 7 * DAY), [TO]); // B's page may name it as often as it likes
      if (r.kind === "paid") await bookPayments(db, r.payments, "page", T0);
      const now = T0 + 9 * DAY, all = await planStandings(db, settings("watch"), null, now);
      assert.equal(all.find((o) => o.owner === OWNER_A)!.standing.state, "paid");
      assert.equal(all.find((o) => o.owner === OWNER_B)!.standing.state, "resting");
      assert.equal(all.find((o) => o.owner === OWNER_B)!.last, null);
    });

    it("what is no payment to us is none: another token, another address, one that did not go through, nothing at all", async () => {
      chain.goTo(T0 + DAY);
      const other = chain.pay(A, 15, T0, { token: "0x" + "12".repeat(20) }), elsewhere = chain.pay(A, 15, T0, { to: STRANGER }), zero = chain.pay(A, 0, T0), failed = chain.pay(A, 15, T0);
      chain.reverted.add(failed);
      for (const tx of [other, elsewhere, zero, failed]) assert.deepEqual(await readHandedIn(chain.rpc, tx, [TO]), { kind: "none" });
      assert.equal((await scanPayments(chain.rpc, TO, null)).payments.length, 0);
    });

    it("a new account keeps what was paid and begins no second free week; money from the owner's own wallet counts, a stranger's counts for nobody", async () => {
      await makePlanTables(db);
      await buy(A, T0); await buy(A, T0 - 5, { status: "paper" }); await buy(A, T0 - 5, { status: "rejected" }); await buy(A, T0 - 5, { side: "sell" });
      await db.prepare(`INSERT INTO agent_account (smart_account, tenant, claimed_at) VALUES (?, ?, ?)`).run(A2, OWNER_A, T0 + 20 * DAY);
      await buy(A2, T0 + 20 * DAY);
      chain.goTo(T0 + 40 * DAY);
      chain.pay(A, 15, T0 + 6 * DAY); chain.pay(A2, 15, T0 + 30 * DAY); chain.pay(OWNER_A, 15, T0 + 31 * DAY); chain.pay(STRANGER, 15, T0 + 32 * DAY);
      await bookPayments(db, (await scanPayments(chain.rpc, TO, 0)).payments, "scan", T0);
      const now = T0 + 40 * DAY, [o] = await planStandings(db, settings("watch"), OWNER_A, now);
      assert.deepEqual([o!.firstBuyAt, o!.standing.periods, o!.standing.until], [T0, 3, T0 + (7 + 90) * DAY]);
      const f = await fleetPlan(db, settings("watch"), now, true);
      assert.deepEqual(f.last30Days, { payments: 3, usd: 45, fromUnknown: 15 });
      assert.deepEqual(f.agents, { paid: 1, free: 0, notBegun: 1, resting: 0, endingIn3Days: 0 });
      assert.equal(f.who!.find((w) => w.owner === OWNER_A)!.paid, 45);
    });

    it("a read that fails books nothing and moves no mark; the next one finds it", async () => {
      const clock = { now: T0 + DAY }, told = new Map<string, PlanWord>(), pass = passOf("watch", told, clock);
      chain.goTo(clock.now);
      assert.equal(await pass.run(), "done");
      const mark = await markOf(db, scanMark(TO));
      chain.pay(A, 15, clock.now + 100);
      for (const broken of ["eth_getLogs", "eth_getBlockByNumber", "eth_blockNumber"]) {
        clock.now += 400; chain.goTo(clock.now); chain.broken = broken;
        await pass.run();
        assert.deepEqual([await rows(), (await markOf(db, scanMark(TO)))!.value], [0, mark!.value], broken);
      }
      chain.broken = null; clock.now += 400; chain.goTo(clock.now);
      await pass.run();
      assert.equal(await rows(), 1);
      // Stopped between the booking and the mark: the same blocks are read again, and it stays one payment.
      await db.prepare(`UPDATE plan_marks SET value = ? WHERE name = ?`).run(mark!.value, scanMark(TO));
      clock.now += 400; chain.goTo(clock.now);
      await pass.run();
      assert.equal(await rows(), 1);
      assert.equal(told.size, 0); // watching: no worker hears a word
    });

    it("a node that stands still has read nothing: after an hour nobody rests, and no number counts as unpaid", async () => {
      await makePlanTables(db); await buy(A, T0);
      const clock = { now: T0 + 7 * DAY + 600 }, told = new Map<string, PlanWord>(), pass = passOf("on", told, clock);
      chain.goTo(clock.now); await noteAlive(db, clock.now); await pass.run(); assert.equal(told.get(OWNER_A)!.state, "resting");
      chain.pay(A, 15, clock.now + 100);
      for (let i = 0; i < 12; i++) { clock.now += 400; await noteAlive(db, clock.now); await pass.run(); }
      assert.equal((await ownPlan(db, settings("on"), OWNER_A, clock.now)).fresh, false); assert.equal(told.get(OWNER_A)!.state, "paid");
    });

    it("on: each worker is told; a payment ends the rest; and with payments nobody could read for an hour nobody rests", async () => {
      await buy(A, T0); await buy(B, T0);
      const clock = { now: T0 + 6 * DAY }, told = new Map<string, PlanWord>(), pass = passOf("on", told, clock);
      const step = async (sec: number) => { clock.now += sec; chain.goTo(clock.now); await noteAlive(db, clock.now); await pass.run(); };
      await makePlanTables(db);
      await step(0);
      assert.deepEqual(told.get(OWNER_A), { state: "free", until: T0 + 7 * DAY, at: clock.now });
      while (clock.now < T0 + 7 * DAY) await step(3_000);
      assert.equal(told.get(OWNER_A)!.state, "resting");
      chain.pay(A, 15, clock.now + 10);
      await step(600);
      assert.deepEqual([told.get(OWNER_A)!.state, told.get(OWNER_B)!.state], ["paid", "resting"]);
      assert.equal((await ownPlan(db, settings("on"), OWNER_B, clock.now)).state, "resting");
      chain.broken = "eth_getLogs";
      await step(3_000);
      assert.equal(told.get(OWNER_B)!.state, "resting");
      await step(3_000);
      assert.equal(told.get(OWNER_B)!.state, "paid");
      assert.equal((await ownPlan(db, settings("on"), OWNER_B, clock.now)).state, "unread");
    });

    it("the house stood still for two days: written down once, added for everybody; a new price is noted once", async () => {
      await buy(A, T0);
      const clock = { now: T0 + DAY }, told = new Map<string, PlanWord>(), lines: string[] = [], pass = passOf("on", told, clock, {}, lines);
      chain.goTo(clock.now); await pass.run();
      clock.now += 2 * DAY; chain.goTo(clock.now); // while it is silent, the page already knows
      assert.equal((await ownPlan(db, settings("on"), OWNER_A, clock.now)).until, T0 + 9 * DAY);
      await pass.run();
      assert.equal(told.get(OWNER_A)!.until, T0 + 9 * DAY);
      clock.now += 400; chain.goTo(clock.now); await pass.run();
      assert.equal(told.get(OWNER_A)!.until, T0 + 9 * DAY);
      assert.equal(lines.filter((l) => /did not run for 48 h/.test(l)).length, 1);
      const dearer = passOf("on", told, clock, { MERRYMEN_PLAN_USD: "20" }, lines);
      clock.now += 400; chain.goTo(clock.now); await dearer.run();
      clock.now += 400; chain.goTo(clock.now); await dearer.run();
      assert.deepEqual((await db.prepare(`SELECT usd6 FROM plan_prices ORDER BY from_at`).all() as { usd6: string }[]).map((r) => r.usd6), ["15000000", "20000000"]);
      assert.equal(await dearer.run(), "not yet");
    });

    it("two orchestrators during a deploy: one row for one payment, one for one standstill", async () => {
      await makePlanTables(db);
      await noteAlive(db, T0);
      const [x, y] = await Promise.all([noteAlive(db, T0 + 2 * DAY), noteAlive(db, T0 + 2 * DAY + 1)]);
      assert.equal(Number((await db.prepare(`SELECT COUNT(*) AS n FROM plan_standstills`).get() as { n: number }).n), 1);
      assert.ok(x || y);
      chain.goTo(T0 + DAY); chain.pay(A, 15, T0);
      const { payments } = await scanPayments(chain.rpc, TO, 0);
      const fresh = await Promise.all([bookPayments(db, payments, "scan", T0), bookPayments(db, payments, "page", T0)]);
      assert.equal(fresh[0]! + fresh[1]!, 1);
    });
  });
}
