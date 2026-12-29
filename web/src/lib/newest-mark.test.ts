/** An account's newest valuation, found without reading all of them. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { after, before, test } from "node:test";
import { wrapSqlite, type Db } from "../../../worker/src/db";
import { applyLedgerSchema } from "../../../worker/src/store";
import { newestMark, STRETCH_SEC } from "./newest-mark";

const A = "0xaAaAaAaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa1";
const raw = new DatabaseSync(":memory:");
const asked: { sql: string; with: unknown[] }[] = [];
let db: Db;
const mark = (account: string, epoch: number, at: number, mode: string | null, cash: number) => raw
  .prepare("INSERT INTO equity (agent_id, eth_wei, cash_usdg, vault_usdg, equity_usdg, at, epoch, mode) VALUES (?, '0', ?, 0, ?, ?, ?, ?)")
  .run(account, cash, cash, at, epoch, mode);

before(async () => {
  const inner = wrapSqlite(raw);
  await applyLedgerSchema(inner);
  db = { ...inner, exec: inner.exec.bind(inner), tx: inner.tx.bind(inner), prepare: (sql) => {
    const one = inner.prepare(sql);
    return { all: one.all.bind(one), run: one.run.bind(one), get: (...given) => { asked.push({ sql, with: given }); return one.get(...given); } };
  } };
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

test("the newest line of one book is the same one that a look at every line finds", async () => {
  // Three runs with both books in each, lines of the same second, days without any, and one line from long before.
  let seed = 7; const chance = (below: number) => { seed = (seed * 48_271) % 2_147_483_647; return seed % below; };
  const plain = raw.prepare("SELECT id, at, mode, cash_usdg FROM equity WHERE LOWER(agent_id) = ? AND mode = ? ORDER BY epoch DESC, at DESC, id DESC LIMIT 1");
  for (let who = 0; who < 40; who += 1) {
    const account = `0x${"d".repeat(38)}${String(who).padStart(2, "0")}`;
    let at = 1_700_000_000; if (who % 5 === 0) mark(account, 1, 3, "live", 0);
    for (let line = 0, epoch = 1, book = "paper"; line < 60; line += 1) {
      at += [0, 240, 86_400, STRETCH_SEC, 40 * 86_400][chance(5)]!;
      if (chance(25) === 0) epoch += 1;
      if (chance(who % 2 ? 9 : 400) === 0) book = book === "paper" ? "live" : "paper";
      mark(chance(2) ? account : account.toUpperCase().replace("0X", "0x"), epoch, at, chance(30) === 0 ? null : book, line);
    }
    for (const book of ["live", "paper"] as const)
      assert.deepEqual({ ...await newestMark(db, account, "id, at, mode, cash_usdg", book) }, { ...plain.get(account, book) as object | undefined }, `${account} ${book}`);
  }
});

test("each question it asks is answered from the index, and one book is looked for a stretch at a time", async () => {
  const plans = () => asked.map(({ sql, with: given }) => (raw.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...given as string[]) as { detail: string }[]).map((row) => row.detail).join("\n"));
  asked.length = 0;
  await newestMark(db, A, "at");
  assert.equal(asked.length, 2);
  // Three years of practice, a line a day and none that is live: every question but the first names a run, and the ones that read lines name a stretch.
  const B = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee5"; for (let day = 0; day < 1_000; day += 1) mark(B, 1, 1_600_000_000 + day * 86_400, "paper", 1);
  assert.equal(await newestMark(db, B, "at", "live"), null);
  const read = asked.filter(({ sql }) => sql.includes("mode = ?"));
  assert.equal(read.length, Math.ceil(1_000 * 86_400 / STRETCH_SEC));
  for (const { with: given } of read) assert.equal(Number(given[4]) - Number(given[3]), STRETCH_SEC);
  for (const plan of plans()) {
    assert.match(plan, /SEARCH equity USING (?:COVERING )?INDEX equity_agent_run_normalized/);
    assert.doesNotMatch(plan, /TEMP B-TREE/);
  }
  assert.ok(plans().some((plan) => /epoch=\? AND at>\? AND at<\?/.test(plan)));
});
