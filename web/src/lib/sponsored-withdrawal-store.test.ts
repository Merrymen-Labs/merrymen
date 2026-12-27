import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { feeStoreCases } from "./sponsored-withdrawal-store-cases";

const had = { home: process.env.MERRYMEN_HOME, url: process.env.DATABASE_URL }, home = mkdtempSync(path.join(os.tmpdir(), "merrymen-fees-"));
before(() => { process.env.MERRYMEN_HOME = home; delete process.env.DATABASE_URL; });
after(() => {
  for (const [k, v] of [["MERRYMEN_HOME", had.home], ["DATABASE_URL", had.url]] as const) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});
describe("the fees of withdrawals, in a file", () => feeStoreCases(it, assert));
