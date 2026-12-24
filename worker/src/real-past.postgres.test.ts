/**
 * WHAT THE SHARED LEDGER SAYS OF REAL MONEY, asked of a real PostgreSQL: whether
 * an account may practise, and whether its first deposit can still be proved from
 * its receipts after it did. Both questions are written once for the child's
 * SQLite and the shared database, and only the shared one runs them here.
 *
 * Opt-in, disposable LOCAL PostgreSQL only. Never reads DATABASE_URL.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { test } from "node:test";
import { deriveBootstrapAccounting } from "./bootstrap-source";
import { makePgDb } from "./db";
import { realMoneyOnRecord } from "./initial-capital-history";
import { applyLedgerSchema } from "./store";

const url = process.env.MERRYMEN_TEST_PG_URL ?? process.env.MERRYMEN_TEST_POSTGRES_URL;
interface Client { connect(): Promise<void>; query(sql: string): Promise<unknown>; end(): Promise<void> }

test("Postgres: an account that practised, restarted its practice book and practised on has no real past", { skip: !url, timeout: 60_000 }, async t => {
  const target = new URL(url!);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(target.hostname), "only a disposable local PostgreSQL is allowed");
  const pg = createRequire(import.meta.url)("pg") as { Client: new (config: { connectionString: string }) => Client };
  const schema = `mm_real_past_${randomBytes(8).toString("hex")}`;
  const admin = new pg.Client({ connectionString: target.toString() });
  await admin.connect();
  await admin.query(`CREATE SCHEMA ${schema}`);
  t.after(async () => { try { await admin.query(`DROP SCHEMA ${schema} CASCADE`); } finally { await admin.end(); } });
  const scoped = new URL(target);
  scoped.searchParams.set("options", `-c search_path=${schema}`);
  const db = await makePgDb(scoped.toString());
  await applyLedgerSchema(db);

  const NOW = 1_800_000_000, OWNER = `0x${"b2".repeat(20)}`;
  const account = (n: number) => `0x${"A1".repeat(19)}${n.toString(16).padStart(2, "0")}`;
  const open = (who: string, epoch = 1) => db.prepare(
    `INSERT INTO agents (smart_account, owner_address, session_key_address, chain_id, caps, granted_at, expires_at, mode, epoch)
     VALUES (?, ?, ?, 4663, '{}', 1, 2, 'paper', ?)`).run(who, OWNER, OWNER, epoch);
  const mark = (who: string, cash: number, mode: string, epoch = 1) => db.prepare(
    `INSERT INTO equity (agent_id, eth_wei, cash_usdg, vault_usdg, positions_usdg, equity_usdg, epoch, mode, at)
     VALUES (?, '0', ?, 0, 0, ?, ?, ?, ?)`).run(who, cash, cash, epoch, mode, NOW - 100);
  const paper = (who: string, kind: string, basis: string | null) => db.prepare(
    "INSERT INTO trades (agent_id, kind, target, amount_usdg, status, basis_source) VALUES (?, ?, ?, 5, 'paper', ?)").run(who, kind, OWNER, basis);

  const practised = account(1);
  await open(practised, 3);
  await mark(practised, 0, "live");
  for (const epoch of [1, 2, 3]) await mark(practised, 1000, "paper", epoch);
  await paper(practised, "swap", "paper");
  for (const kind of ["vault-deposit", "vault-withdraw", "transfer"]) await paper(practised, kind, null);
  const a = await deriveBootstrapAccounting(db, practised, NOW);
  assert.ok(a.kind === "established", JSON.stringify(a));
  assert.equal(a.realMoney, false);
  assert.equal(a.initialCapitalEligible, true, "its first deposit can still be read from the chain");
  assert.equal(a.accountingEpoch, 3);
  assert.equal(await realMoneyOnRecord(db, practised.toLowerCase()), false);

  await t.test("a period nobody recorded the opening of is not known to be practice", async () => {
    const skipped = account(2);
    await open(skipped, 3);
    for (const epoch of [1, 3]) await mark(skipped, 1000, "paper", epoch);
    const b = await deriveBootstrapAccounting(db, skipped, NOW);
    assert.ok(b.kind === "established");
    assert.equal(b.initialCapitalEligible, undefined);
    assert.equal(b.realMoney, false, "and it is not real money either: it may practise on");
  });

  await t.test("and any mark real money leaves is found", async () => {
    const marks: Array<[string, (who: string) => Promise<unknown>]> = [
      ["a deposit of an earlier period", (who) => db.prepare("INSERT INTO flows (agent_id, direction, amount_usdg, source, epoch, at) VALUES (?, 'in', 50, 'chain-log', 1, ?)").run(who, NOW - 50)],
      ["a peak", (who) => db.prepare("UPDATE agents SET hwm_usdg = 50 WHERE smart_account = ?").run(who)],
      ["real cash seen once", (who) => mark(who, 50, "live")],
      ["an operation it signed", (who) => db.prepare("INSERT INTO trades (agent_id, kind, target, amount_usdg, status, user_op_hash) VALUES (?, 'swap', ?, 5, 'landed', '0xab')").run(who, OWNER)],
    ];
    for (const [i, [what, write]] of marks.entries()) {
      const who = account(10 + i);
      await open(who, 2);
      for (const epoch of [1, 2]) await mark(who, 1000, "paper", epoch);
      assert.equal(await realMoneyOnRecord(db, who), false, `before ${what}`);
      await write(who);
      const b = await deriveBootstrapAccounting(db, who, NOW);
      assert.ok(b.kind === "established" && b.realMoney === true, `${what}: ${JSON.stringify(b)}`);
    }
  });
});
