import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { translateSchema, wrapSqlite } from "../../../worker/src/db";
import { LocalTable, SharedTable, smallTable } from "./small-table";

const SPEC = { file: "probe.sqlite", schema: "CREATE TABLE IF NOT EXISTS probe (who TEXT PRIMARY KEY, n INTEGER NOT NULL);", lock: 7 };

test("the shared table is made once, and what it holds is there for the next server", async () => {
  const raw = new DatabaseSync(":memory:");
  let opened = 0;
  const connect = async () => {
    opened++;
    return wrapSqlite(raw);
  };
  const one = new SharedTable(SPEC, connect);
  await Promise.all([1, 2, 3].map((n) => one.use((db) => db.prepare("INSERT INTO probe VALUES (?, ?)").run(`w${n}`, n))));
  assert.equal(opened, 1);
  const two = new SharedTable(SPEC, connect);
  assert.equal(((await two.use((db) => db.prepare("SELECT COUNT(*) AS n FROM probe").get())) as { n: number }).n, 3);
  raw.close();
});

test("a shared database that was away is asked again, and never answered for", async () => {
  const raw = new DatabaseSync(":memory:");
  let tries = 0;
  const table = new SharedTable(SPEC, async () => {
    if (++tries === 1) throw new Error("connection refused");
    return wrapSqlite(raw);
  });
  await assert.rejects(table.use(async () => "ran"), /connection refused/);
  assert.equal(await table.use(async () => "ran"), "ran");
  raw.close();
});

test("on Postgres the whole-number columns are wide ones", () => {
  assert.match(translateSchema(SPEC.schema), /n BIGINT NOT NULL/);
});

test("an owner's own machine keeps a file of its own beside the ledger, and a file it cannot open throws", async () => {
  const home = mkdtempSync(path.join(os.tmpdir(), "merrymen-small-table-"));
  try {
    const table = new LocalTable(SPEC, path.join(home, "not-made-yet"));
    await table.use((db) => db.prepare("INSERT INTO probe VALUES ('a', 1)").run());
    assert.equal(((await table.use((db) => db.prepare("SELECT n FROM probe").get())) as { n: number }).n, 1);
    assert.ok(existsSync(path.join(home, "not-made-yet", "probe.sqlite")));
    assert.ok(!existsSync(path.join(home, "not-made-yet", "merrymen.db")));
    mkdirSync(path.join(home, "probe.sqlite"));
    await assert.rejects(new LocalTable(SPEC, home).use(async () => "ran"));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("where it is kept is asked on every use, so one install never answers for another", async () => {
  const homes = [1, 2].map(() => mkdtempSync(path.join(os.tmpdir(), "merrymen-small-table-")));
  const saved = { home: process.env.MERRYMEN_HOME, url: process.env.DATABASE_URL };
  delete process.env.DATABASE_URL;
  const table = smallTable(SPEC);
  const count = async () => ((await table.use((db) => db.prepare("SELECT COUNT(*) AS n FROM probe").get())) as { n: number }).n;
  try {
    process.env.MERRYMEN_HOME = homes[0];
    await table.use((db) => db.prepare("INSERT INTO probe VALUES ('a', 1)").run());
    assert.equal(await count(), 1);
    process.env.MERRYMEN_HOME = homes[1];
    assert.equal(await count(), 0);
  } finally {
    if (saved.home === undefined) delete process.env.MERRYMEN_HOME;
    else process.env.MERRYMEN_HOME = saved.home;
    if (saved.url !== undefined) process.env.DATABASE_URL = saved.url;
    for (const home of homes) rmSync(home, { recursive: true, force: true });
  }
});
