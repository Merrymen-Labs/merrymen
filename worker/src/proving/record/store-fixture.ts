/** What the records' tables have to hold, on either database. */
import assert from "node:assert/strict";
import type { TestContext } from "node:test";
import type { Db } from "../../db";
import { recordAnswer, summary, type Summary } from "./answer";
import { Ledger, type Row } from "./lines";
import { makeRecordTables, readLines, readMemory, readStanding, saveLine, saveMemory } from "./store";

export async function storeHolds(t: TestContext, db: Db): Promise<void> {
  const out: { row: Row; now: Summary }[] = [];
  let now = Date.UTC(2027, 0, 5);
  const keeper = (rows: Row[] = []) => { const l = new Ledger("day", () => (now += 1_000), (row, s) => { out.push({ row, now: summary(s) }); }); l.read(rows); return l; };
  const send = async () => { for (const x of out.splice(0)) await saveLine(db, x.row, x.now); };

  await t.test("before anybody kept one there is none, and making the tables twice is no fault", async () => {
    assert.equal(await readStanding(db), null);
    assert.deepEqual(recordAnswer(null), { on: false });
    await makeRecordTables(db);
    await makeRecordTables(db);
    assert.deepEqual(recordAnswer(await readStanding(db)), { on: false });
  });
  await t.test("lines are added one after the other, the same one twice is one, and they come back as they were", async () => {
    const l = keeper();
    l.open();
    l.add({ kind: "note", say: "one" });
    const twice = out[1]!;
    await send();
    await saveLine(db, twice.row, twice.now);
    const rows = await readLines(db, "day", 1, 0);
    assert.deepEqual(rows.map((r) => [r.n, r.kind]), [[1, "begin"], [2, "note"]]);
    assert.equal(keeper(rows).hash, l.hash);
    assert.deepEqual((await readLines(db, "day", 1, 1)).length, 1);
    assert.deepEqual((await readStanding(db))!.records.map((r) => [r.record, r.number, r.n, r.hash]), [["day", 1, 2, l.hash]]);
  });
  await t.test("the database refuses to change or to delete a line, whoever asks", async () => {
    for (const sql of ["UPDATE record_lines SET line = 'x' WHERE n = 1", "DELETE FROM record_lines WHERE n = 2"]) await assert.rejects(db.prepare(sql).run(), /never changed or deleted/);
    assert.equal((await readLines(db, "day", 1, 0)).length, 2);
  });
  await t.test("of two keepers one is turned away, and goes on from what the other wrote", async () => {
    const rows = await readLines(db, "day", 1, 0), a = keeper(rows), b = keeper(rows);
    a.add({ kind: "note", say: "a" });
    b.add({ kind: "note", say: "b" });
    b.add({ kind: "note", say: "b again" });
    const [x, y, z] = out.splice(0), both = await Promise.allSettled([saveLine(db, x!.row, x!.now), saveLine(db, y!.row, y!.now)]);
    assert.deepEqual(both.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
    if (both[0]!.status === "fulfilled") await assert.rejects(saveLine(db, z!.row, z!.now), /does not fit the one before/);
    const kept = await readLines(db, "day", 1, 0);
    assert.equal(kept.length, 3);
    keeper(kept).add({ kind: "note", say: "on" });
    await send();
    assert.equal((await readLines(db, "day", 1, 0)).length, 4);
  });
  await t.test("a line that was tampered with on its way, skips one or is no line of a record is turned away, and leaves nothing", async () => {
    const l = keeper(await readLines(db, "day", 1, 0));
    l.add({ kind: "note", say: "good" });
    l.add({ kind: "note", say: "next" });
    const [good, next] = out.splice(0);
    await assert.rejects(saveLine(db, { ...good!.row, line: good!.row.line.replace("good", "bad") }, good!.now), /not what its fingerprint says/);
    await assert.rejects(saveLine(db, next!.row, next!.now), /does not fit/);
    await assert.rejects(saveLine(db, { ...good!.row, record: "other" as never }, good!.now), /not a line/);
    assert.deepEqual([(await readLines(db, "day", 1, 0)).length, (await readStanding(db))!.records[0]!.n], [4, 4]);
  });
  await t.test("what is remembered may be written over, under a plain name only", async () => {
    await saveMemory(db, "patient-1", "a".repeat(100_000), 5);
    await saveMemory(db, "patient-1", "b", 6);
    await saveMemory(db, "alive", "1", Date.UTC(2027, 0, 6));
    assert.deepEqual([await readMemory(db, "patient-1"), await readMemory(db, "none")], ["b", null]);
    await assert.rejects(saveMemory(db, "../x", "b", 6), /not a memory/);
    const answer = recordAnswer(await readStanding(db));
    assert.ok(answer.on && answer.at === "2027-01-06T00:00:00.000Z" && answer.records[0]!.last.n === 4);
  });
}
