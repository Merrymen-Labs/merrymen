/** The records' tables on sqlite; the same on Postgres in store.postgres.test.ts. */
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { wrapSqlite } from "../../db";
import { storeHolds } from "./store-fixture";

test("the records' tables on sqlite", (t) => storeHolds(t, wrapSqlite(new DatabaseSync(":memory:"))));
