/** A database nobody has written to: the orchestrator makes its tables before anybody runs, or no first agent could ever be proved new. */
import assert from "node:assert/strict";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, it } from "node:test";
import { wrapSqlite } from "./db";
import { newTenantRefusal } from "./new-tenant-admission";

const fleet = realpathSync(mkdtempSync(path.join(os.tmpdir(), "merrymen-first-")));
process.env.MERRYMEN_HOME = fleet;
process.env.MERRYMEN_HOSTED = "1";
delete process.env.DATABASE_URL;
const { mirrorLedgersForTest, setLiveMirrorStoreForTest } = await import("./orchestrator");
const raw = new DatabaseSync(":memory:");
after(() => { setLiveMirrorStoreForTest(null); raw.close(); rmSync(fleet, { recursive: true, force: true }); });

it("with no agent running, the first round makes the tables, and the first owner is new", async () => {
  const db = wrapSqlite(raw), at = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;
  const scope = { tenant: at(1), account: at(2), owner: at(1), chainId: 4663, homes: [path.join(fleet, "children", at(1))], archiveRoots: [path.join(fleet, "archive")] };
  assert.equal((await newTenantRefusal(db, scope))?.fact, false, "an empty database cannot answer");
  setLiveMirrorStoreForTest({ shared: db, dek: null, dialect: "sqlite" });
  await mirrorLedgersForTest();
  assert.equal(await newTenantRefusal(db, scope), null);

  // Once is enough: with still nobody running, the next rounds ask nothing.
  let asked = 0;
  setLiveMirrorStoreForTest({ shared: { ...db, exec: async (sql) => { asked++; return db.exec(sql); } }, dek: null, dialect: "sqlite" });
  await mirrorLedgersForTest();
  assert.equal(asked, 0);
});
