/** An account's newest valuation, found without reading all of them. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { after, before, test } from "node:test";
import { wrapSqlite, type Db } from "../../../worker/src/db";
import { applyLedgerSchema } from "../../../worker/src/store";
import { newestMark } from "./newest-mark";

const A = "0xaAaAaAaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1";
const raw = new DatabaseSync(":memory:");
const asked: string[] = [];
let db: Db;
const mark = (account: string, epoch: number, at: number, mode: string | null, cash: number) => raw
  .prepare("INSERT INTO equity (agent_id, eth_wei, cash_usdg, vault_usdg, equity_usdg, at, epoch, mode) VALUES (?, '0', ?, 0, ?, ?, ?, ?)")
  .run(account, cash, cash, at, epoch, mode);

before(async () => {
  const inner = wrapSqlite(raw);
  await applyLedgerSchema(inner);
  db = { ...inner, exec: inner.exec.bind(inner), tx: inner.tx.bind(inner), prepare: (sql) => { asked.push(sql); return inner.prepare(sql); } };
  mark(A, 1, 100, "live", 1);
  mark(A, 1, 200, "live", 2);
  mark(A.toLowerCase(), 3, 300, "paper", 3); // the same account, in the other spelling
  mark(A, 3, 400, "paper", 4);
  mark("0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb2", 9, 900, "live", 9);
});
after(() => raw.close());

test("the newest of the newest run, in either spelling, and nobody else's", async () => {
  assert.deepEqual({ ...await newestMark(db, A, "at, cash_usdg") }, { at: 400, cash_usdg: 4 });
  assert.deepEqual({ ...await newestMark(db, A.toLowerCase(), "at") }, { at: 400 });
  assert.equal(await newestMark(db, "0xcccccccccccccccccccccccccccccccccccccc3", "at"), null);
});

test("asked for one book, it goes back through the runs until it finds one", async () => {
  assert.deepEqual({ ...await newestMark(db, A, "at, cash_usdg", "live") }, { at: 200, cash_usdg: 2 });
  assert.deepEqual({ ...await newestMark(db, A, "at", "paper") }, { at: 400 });
});

test("each question it asks is answered from the index", async () => {
  asked.length = 0;
  await newestMark(db, A, "at");
  assert.equal(asked.length, 2);
  for (const sql of asked) {
    const plan = (raw.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...(sql.includes("epoch = ?") ? [A, 3] : [A])) as { detail: string }[]).map((row) => row.detail).join("\n");
    assert.match(plan, /SEARCH equity USING (?:COVERING )?INDEX equity_agent_run_normalized/);
    assert.doesNotMatch(plan, /TEMP B-TREE/);
  }
});
