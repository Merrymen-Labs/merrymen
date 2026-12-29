/** The operator's answer about the flat price, through its real handler: who may ask, what it says with the plan off, and (on a local Postgres named by MERRYMEN_TEST_PG_URL) what it says with payments on the books. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { makePgDb } from "../../../../../../worker/src/db";
import { bookPayments, makePlanTables, noteAlive, notePrice, setMark } from "../../../../../../worker/src/plan/store";
import { applyLedgerSchema } from "../../../../../../worker/src/store";
import { GET } from "./route";

const TOKEN = "ops-token-0123456789abcdef0123456789abcdef";
const PG = process.env.MERRYMEN_TEST_PG_URL;
const NAMES = ["MERRYMEN_HOME", "MERRYMEN_OPS_TOKEN", "DATABASE_URL", "MERRYMEN_HOSTED", "MERRYMEN_PLAN", "MERRYMEN_PLAN_ADDRESS", "MERRYMEN_PLAN_SINCE"];
const saved = Object.fromEntries(NAMES.map((k) => [k, process.env[k]]));
const get = (authorization?: string, q = "") => GET(new Request(`https://app.merrymen.dev/api/ops/plan${q}`, { headers: authorization ? { authorization } : {} }));
let home: string;
before(() => { home = mkdtempSync(path.join(tmpdir(), "mm-ops-plan-")); });
beforeEach(() => { for (const k of NAMES) delete process.env[k]; process.env.MERRYMEN_HOME = home; process.env.MERRYMEN_OPS_TOKEN = TOKEN; });
after(() => { for (const k of NAMES) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } rmSync(home, { recursive: true, force: true }); });

describe("GET /api/ops/plan", () => {
  it("does not exist without the operator's token, and takes no other", async () => {
    delete process.env.MERRYMEN_OPS_TOKEN;
    const none = await get(`Bearer ${TOKEN}`);
    assert.deepEqual([none.status, await none.text(), none.headers.get("cache-control")], [404, "", "no-store"]);
    process.env.MERRYMEN_OPS_TOKEN = "short";
    assert.equal((await get("Bearer short")).status, 404);
    process.env.MERRYMEN_OPS_TOKEN = TOKEN;
    for (const a of [undefined, "Bearer nobody", TOKEN, `Basic ${TOKEN}`]) {
      const r = await get(a);
      assert.deepEqual([r.status, r.headers.get("cache-control")], [401, "no-store"]);
    }
  });
  it("with the plan off it says so, and counts nobody", async () => {
    const r = await get(`Bearer ${TOKEN}`, "?who=1");
    const said = await r.json();
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("cache-control"), "no-store");
    assert.deepEqual([said.mode, said.agents, said.last30Days, said.who], ["off", { paid: 0, free: 0, notBegun: 0, resting: 0, endingIn3Days: 0 }, { payments: 0, usd: 0, fromUnknown: 0 }, undefined]);
  });
  it("watching: who would be paid until when, and what came in", { skip: !PG }, async () => {
    const schema = `mm_ops_plan_${randomBytes(6).toString("hex")}`, url = new URL(PG!), now = Math.floor(Date.now() / 1000), day = 86_400;
    assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname), "only a disposable local Postgres");
    const pg = createRequire(import.meta.url)("pg") as { Client: new (c: { connectionString: string }) => { connect(): Promise<void>; query(q: string): Promise<unknown>; end(): Promise<void> } };
    const admin = new pg.Client({ connectionString: url.toString() });
    await admin.connect();
    await admin.query(`CREATE SCHEMA ${schema}`);
    url.searchParams.set("options", `-c search_path=${schema}`);
    const db = await makePgDb(url.toString()), to = "0x1111111111111111111111111111111111111111", a = "0x" + "a1".repeat(20), b = "0x" + "b2".repeat(20), c = "0x" + "c3".repeat(20);
    try {
      await applyLedgerSchema(db);
      await makePlanTables(db);
      await db.exec(`CREATE TABLE agent_account (smart_account TEXT PRIMARY KEY, tenant TEXT NOT NULL, claimed_at BIGINT NOT NULL)`);
      for (const [account, owner] of [[a, "0x" + "aa".repeat(20)], [b, "0x" + "bb".repeat(20)], [c, "0x" + "cc".repeat(20)]]) await db.prepare(`INSERT INTO agent_account VALUES (?, ?, ?)`).run(account!, owner!, now - 20 * day);
      for (const account of [a, b]) await db.prepare(`INSERT INTO trades (agent_id, kind, target, amount_usdg, status, fill_side, created_at) VALUES (?, 'swap', 'x', 5, 'landed', 'buy', ?)`).run(account, now - 10 * day);
      await notePrice(db, { usd6: 15_000_000n, days: 30 }, now - 20 * day);
      await noteAlive(db, now);
      await setMark(db, `scan:${to}`, "123", now);
      await bookPayments(db, [{ txHash: "0x" + "1".repeat(64), logIndex: 1, account: a, paidTo: to, amountRaw: 15_000_000n, block: 100, at: now - 5 * day }], "scan", now);
      Object.assign(process.env, { DATABASE_URL: url.toString(), MERRYMEN_HOSTED: "1", MERRYMEN_PLAN: "watch", MERRYMEN_PLAN_ADDRESS: to });
      const said = await (await get(`Bearer ${TOKEN}`, "?who=1")).json();
      assert.deepEqual([said.mode, said.agents, said.last30Days], ["watch", { paid: 1, free: 0, notBegun: 1, resting: 1, endingIn3Days: 0 }, { payments: 1, usd: 15, fromUnknown: 0 }]);
      assert.deepEqual(said.read, [{ address: to, upToBlock: 123, at: now }]);
      assert.deepEqual(said.who.map((w: { account: string; state: string; until: number | null; paid: number }) => [w.account, w.state, w.until, w.paid]), [[b, "resting", now - 3 * day, 0], [a, "paid", now + 27 * day, 15], [c, "not begun", null, 0]]);
      assert.equal("who" in await (await get(`Bearer ${TOKEN}`)).json(), false);
    } finally {
      await admin.query(`DROP SCHEMA ${schema} CASCADE`);
      await admin.end();
    }
  });
});
