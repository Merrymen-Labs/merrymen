/**
 * Opt-in real, disposable LOCAL PostgreSQL: the proving ground's four tables in the production dialect. What only
 * Postgres can show: its whole numbers and its floating ones come back as numbers, a batch that is turned away leaves
 * nothing behind, two processes writing the same look at the same moment write it once, and a run with stops ends with
 * the rows of the same run on sqlite. Never reads DATABASE_URL.
 *
 * Each run uses a schema of its own and drops it. Run with MERRYMEN_TEST_PG_URL=postgres://…@127.0.0.1:<port>/<db> and
 * the `pg` driver resolvable.
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { makePgDb, wrapSqlite, type Db } from "../db";
import { provingAnswer } from "./answer";
import { flip } from "./gate";
import { live, START } from "./chain-fixture";
import { AlreadyThere, makeProvingTables, readDays, saveBatch, type KeptLook } from "./store";

const url = process.env.MERRYMEN_TEST_PG_URL ?? process.env.MERRYMEN_TEST_POSTGRES_URL;
const TABLES = ["proving_looks", "proving_coins", "proving_trades", "proving_days"];
const empty = async (db: Db) => { for (const t of TABLES) await db.exec(`DROP TABLE IF EXISTS ${t}`); };

test("the proving ground on Postgres", { skip: url ? false : "no MERRYMEN_TEST_PG_URL" }, async (t) => {
  const db = await makePgDb(url!);
  await empty(db);
  await t.test("without its tables there is nothing to read, and making them twice is no fault", async () => {
    assert.equal(await readDays(db), null);
    await makeProvingTables(db);
    await makeProvingTables(db);
    assert.deepEqual(await readDays(db), { days: [], newest: null });
  });
  await t.test("the same look from two processes at once is written once, with all that belongs to it", async () => {
    const look: KeptLook = { n: 9, block: 146_000_000, at: 2, ether: 1_600.5, gas: 0.018, judged: true, choice: 7, pools: "[]" }, way = "trencher.0000000000";
    const row = (dollars: number) => ({ way, day: 1, trades: 1, open: 0, stake: 2.5, dollars, middle: null, ahead: 1, low: 1, mid: 2, high: 3, gate: null });
    const both = await Promise.allSettled([saveBatch(db, { look, days: [row(98)] }), saveBatch(db, { look, days: [row(99)] })]);
    assert.deepEqual(both.map((x) => x.status).sort(), ["fulfilled", "rejected"]);
    assert.ok(both.some((x) => x.status === "rejected" && x.reason instanceof AlreadyThere));
    const kept = await readDays(db);
    assert.equal(kept!.days[0]!.dollars, both[0]!.status === "fulfilled" ? 98 : 99);
    assert.deepEqual(kept!.newest, { at: 2, choice: 7 });
    assert.deepEqual([kept!.days[0]!.day, kept!.days[0]!.ahead, kept!.days[0]!.middle], [1, 1, null]);
  });
  await t.test("a run with stops ends as the same run on sqlite does", async () => {
    await empty(db);
    await makeProvingTables(db);
    const lite = wrapSqlite(new DatabaseSync(":memory:"));
    await makeProvingTables(lite);
    let k = 0;
    const { stops, clock } = await live(db, 130, (begun) => begun && flip(77, k++) < 1 / 30);
    assert.ok(stops > 20);
    await live(lite, 130);
    const sql = "SELECT way, no, look, out_look, why, gone FROM proving_trades ORDER BY way, no", plain = async (x: Db) => ((await x.prepare(sql).all()) as Record<string, unknown>[]).map((r) => Object.values(r).map(String).join(" ")).sort(); // sorted here: which of two names comes first is a matter of the database's own language
    assert.deepEqual(await plain(db), await plain(lite));
    const days = (await readDays(db))!, answer = provingAnswer(days, clock.ms / 1_000);
    assert.ok(answer.on && answer.ways.length === 6 && answer.at > START);
    assert.ok(days.days.every((d) => [d.day, d.trades, d.open, d.stake, d.dollars, d.low, d.mid, d.high].every((x) => typeof x === "number" && Number.isFinite(x))));
  });
  await empty(db);
});
