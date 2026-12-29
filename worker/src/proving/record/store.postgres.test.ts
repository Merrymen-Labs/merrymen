/**
 * Opt-in real, disposable LOCAL PostgreSQL: the records' three tables in the production dialect, where two keepers really
 * write at the same moment. Never reads DATABASE_URL. It works in a schema of its own and drops it. Run with
 * MERRYMEN_TEST_PG_URL=postgres://…@127.0.0.1:<port>/<db> and the `pg` driver resolvable.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { makePgDb } from "../../db";
import { storeHolds } from "./store-fixture";

const url = process.env.MERRYMEN_TEST_PG_URL ?? process.env.MERRYMEN_TEST_POSTGRES_URL;

test("the records' tables on Postgres", { skip: url ? false : "no MERRYMEN_TEST_PG_URL" }, async (t) => {
  const plain = await makePgDb(url!), name = `records_${process.pid}`, own = new URL(url!);
  own.searchParams.set("options", `-c search_path=${name}`);
  await plain.exec(`CREATE SCHEMA ${name}`);
  try {
    const db = await makePgDb(own.href);
    await storeHolds(t, db);
    await t.test("nor can the table be emptied", async () => { await assert.rejects(db.prepare("TRUNCATE record_lines").run(), /never changed or deleted/); });
  } finally { await plain.exec(`DROP SCHEMA ${name} CASCADE`); }
});
