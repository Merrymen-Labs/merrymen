/**
 * Opt-in, disposable LOCAL PostgreSQL only. Never reads DATABASE_URL.
 *
 * THE RECORD'S LEVEL CHECK IN THE DATABASE PRODUCTION USES. The table was first
 * made when there were three levels, so its check refuses `paper`, and a new
 * tenant that cannot be recorded is held. admitNewTenant widens the check when it
 * meets that refusal. sqlite, which the other suite runs on, cannot replace a
 * check, so what Postgres names the constraint, how it prints it back, what it
 * says when it refuses, who waits for whose lock, and what two replicas do at
 * once are only answered here: through admitNewTenant, over the real ledger
 * schema, with nothing standing in for either.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { makePgDb, type Db } from "./db";
import { MIRROR_STATE_DDL } from "./ledger-mirror";
import { admitNewTenant, readNewTenantAdmissions, type NewTenantScope } from "./new-tenant-admission";
import { PAPER_CHECKPOINT_SCHEMA } from "./paper-checkpoint";
import { applyLedgerSchema } from "./store";
import { ADMISSION_LEVELS, type AdmissionLevel } from "./worker-admission";

const url = process.env.MERRYMEN_TEST_PG_URL ?? process.env.MERRYMEN_TEST_POSTGRES_URL;
interface Client {
  connect(): Promise<void>;
  query(sql: string): Promise<{ rows: Record<string, unknown>[] }>;
  end(): Promise<void>;
}

/** The table exactly as October's build made it: commit 82fa3f52e's DDL, word for word. */
const FIRST_DDL = `CREATE TABLE IF NOT EXISTS fleet_new_tenant_admissions (
  tenant TEXT PRIMARY KEY, smart_account TEXT NOT NULL, chain_id BIGINT NOT NULL,
  level_at_admission TEXT NOT NULL CHECK (level_at_admission IN ('observe', 'exits-only', 'trade')),
  admitted_at_ms BIGINT NOT NULL, evidence_digest TEXT NOT NULL
)`;
const USUAL_NAME = "fleet_new_tenant_admissions_level_at_admission_check";
const address = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;

test("Postgres: a record's level check follows the gate's levels", { skip: !url, timeout: 120_000 }, async (t) => {
  const target = new URL(url!);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(target.hostname), "only a disposable local PostgreSQL is allowed");
  const pg = createRequire(import.meta.url)("pg") as { Client: new (config: { connectionString: string }) => Client };
  const connect = async () => {
    const client = new pg.Client({ connectionString: target.toString() });
    await client.connect();
    return client;
  };
  const admin = await connect();
  const root = mkdtempSync(path.join(os.tmpdir(), "merrymen-admission-pg-"));
  const schemas: string[] = [];

  /** A schema of its own holding the whole ledger, October's table when asked, and as many separate replicas on it as asked for. */
  const place = async (o: { first?: boolean; replicas?: number } = {}): Promise<{ dbs: Db[]; schema: string }> => {
    const schema = `mm_admissions_${randomBytes(8).toString("hex")}`;
    schemas.push(schema);
    await admin.query(`CREATE SCHEMA ${schema}`);
    const scoped = new URL(target);
    scoped.searchParams.set("options", `-c search_path=${schema} -c statement_timeout=20000`);
    const dbs: Db[] = [];
    for (let i = 0; i < (o.replicas ?? 1); i++) {
      // A connection string of its own, so makePgDb hands back a pool of its own.
      scoped.searchParams.set("application_name", `admissions-test-${i}`);
      dbs.push(await makePgDb(scoped.toString()));
    }
    await applyLedgerSchema(dbs[0]!);
    await dbs[0]!.exec(MIRROR_STATE_DDL);
    await dbs[0]!.exec(PAPER_CHECKPOINT_SCHEMA);
    if (o.first) await dbs[0]!.exec(FIRST_DDL);
    return { dbs, schema };
  };
  let next = 0x7000;
  /** A tenant nothing anywhere has heard of. */
  const newcomer = (): NewTenantScope => {
    const n = (next += 0x10);
    return { tenant: address(n), account: address(n + 1), owner: address(n + 2), chainId: 4663,
      homes: [path.join(root, "children", address(n))], archiveRoots: [path.join(root, "archive")] };
  };
  const admit = (db: Db, level: AdmissionLevel, s = newcomer()) => admitNewTenant(db, { ...s, level, nowMs: 1, mayWrite: () => true });
  const checks = async (schema: string) =>
    (await admin.query(`SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint
      WHERE conrelid = '${schema}.fleet_new_tenant_admissions'::regclass AND contype = 'c' ORDER BY conname`)).rows;
  const levels = async (schema: string) =>
    (await admin.query(`SELECT level_at_admission AS l FROM ${schema}.fleet_new_tenant_admissions ORDER BY tenant`)).rows.map((r) => r.l);

  try {
    await t.test("a table made now records every level", async () => {
      const { dbs: [db], schema } = await place();
      for (const level of ADMISSION_LEVELS) assert.equal((await admit(db!, level)).admitted, true, level);
      assert.deepEqual(await levels(schema), [...ADMISSION_LEVELS]);
      assert.deepEqual((await checks(schema)).map((c) => c.conname), [USUAL_NAME]);
    });

    await t.test("OCTOBER'S TABLE REFUSES `paper`, IS WIDENED BY THAT REFUSAL, AND RECORDS THE TENANT IN THE SAME PASS, keeping every record", async () => {
      const { dbs: [db], schema } = await place({ first: true });
      await assert.rejects(
        db!.prepare("INSERT INTO fleet_new_tenant_admissions VALUES (?, ?, 4663, 'paper', 1, 'd')").run(address(3), address(1)),
        (e) => (e as { code?: string }).code === "23514", "the fault this answers");
      assert.equal((await admit(db!, "observe")).admitted, true);
      assert.equal((await admit(db!, "trade")).admitted, true);
      const before = await checks(schema);
      assert.deepEqual(before.map((c) => c.conname), [USUAL_NAME], "the name Postgres gave it");
      assert.doesNotMatch(String(before[0]!.def), /'paper'/, "and nothing was altered for a level it takes");

      const practising = newcomer();
      const r = await admit(db!, "paper", practising);
      assert.equal(r.admitted && r.fresh, true);
      assert.deepEqual(await levels(schema), ["observe", "trade", "paper"]);
      assert.ok((await readNewTenantAdmissions(db!)).has(practising.tenant));
      const after = await checks(schema);
      assert.deepEqual(after.map((c) => c.conname), [USUAL_NAME], "replaced, not joined by a second");
      for (const level of ADMISSION_LEVELS) assert.match(String(after[0]!.def), new RegExp(`'${level}'`));
      await assert.rejects(
        db!.prepare("INSERT INTO fleet_new_tenant_admissions VALUES (?, ?, 4663, 'held', 1, 'd')").run(address(4), address(1)),
        (e) => (e as { code?: string }).code === "23514", "widened, not removed");
    });

    await t.test("an old check under any other name is the one that goes", async () => {
      const { dbs: [db], schema } = await place({ first: true });
      await admin.query(`ALTER TABLE ${schema}.fleet_new_tenant_admissions RENAME CONSTRAINT ${USUAL_NAME} TO "Level, as first made"`);
      assert.equal((await admit(db!, "paper")).admitted, true);
      assert.deepEqual((await checks(schema)).map((c) => c.conname), [USUAL_NAME]);
    });

    await t.test("A TABLE SOMEBODY IS READING: two seconds, then held, with every other level still recorded, and recorded once the reader has gone", async () => {
      const { dbs: [db], schema } = await place({ first: true });
      const reader = await connect();
      try {
        await reader.query("BEGIN");
        await reader.query(`SELECT * FROM ${schema}.fleet_new_tenant_admissions`);
        const s = newcomer();
        const from = Date.now();
        assert.deepEqual(await admit(db!, "paper", s), { admitted: false, why: "the admission could not be recorded (error 55P03)", fact: false });
        assert.ok(Date.now() - from < 10_000, "it does not wait for the reader");
        assert.equal((await admit(db!, "observe")).admitted, true, "a level the old check takes is not stopped by any of this");
        await reader.query("ROLLBACK");
        assert.equal((await admit(db!, "paper", s)).admitted, true, "the next pass");
        assert.deepEqual((await levels(schema)).sort(), ["observe", "paper"]);
      } finally {
        await reader.end();
      }
    });

    await t.test("three replicas meeting it at once each record their own tenant, with one check between them", async () => {
      const { dbs, schema } = await place({ first: true, replicas: 3 });
      const answers = await Promise.all(dbs.map((db) => admit(db, "paper")));
      assert.deepEqual(answers.map((a) => a.admitted), [true, true, true], JSON.stringify(answers));
      assert.deepEqual(await levels(schema), ["paper", "paper", "paper"]);
      assert.deepEqual((await checks(schema)).map((c) => c.conname), [USUAL_NAME]);
    });
  } finally {
    for (const schema of schemas) await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
    rmSync(root, { recursive: true, force: true });
  }
});
