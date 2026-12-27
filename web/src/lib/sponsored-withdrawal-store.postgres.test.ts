/**
 * REAL POSTGRES: the fees of withdrawals are counted and remembered there as in a file, also by two servers at once.
 * Opt-in like its neighbours: MERRYMEN_TEST_PG_URL names a LOCAL database; a schema of its own, dropped after.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { makePgDb, type Db } from "../../../worker/src/db";
import { feeStoreCases } from "./sponsored-withdrawal-store-cases";

const url = process.env.MERRYMEN_TEST_PG_URL ?? process.env.MERRYMEN_TEST_POSTGRES_URL, schema = `withdraw_fees_${randomBytes(6).toString("hex")}`, had = process.env.DATABASE_URL;
describe("the fees of withdrawals, in Postgres", { skip: !url }, () => {
  let root: Db;
  before(async () => {
    const target = new URL(url!);
    assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(target.hostname), "only a disposable LOCAL Postgres is allowed");
    root = await makePgDb(url!);
    await root.exec(`CREATE SCHEMA ${schema}`);
    target.searchParams.set("options", `-c search_path=${schema}`);
    process.env.DATABASE_URL = target.toString();
  });
  after(async () => {
    if (had === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = had;
    await root?.exec(`DROP SCHEMA ${schema} CASCADE`);
  });
  feeStoreCases(it, assert);
});
