import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { before, beforeEach, test } from "node:test";
import { readAccountRecord } from "./account-record";
import { wrapSqlite, type Db } from "./db";
import { applyLedgerSchema } from "./store";

const ACCOUNT = "0xAbCdEf0123456789aBcDeF0123456789AbCdEf01";
const OTHER = `0x${"2".repeat(40)}`;
const KEY = `0x${"3".repeat(40)}`;
const raw = new DatabaseSync(":memory:");
const db: Db = wrapSqlite(raw);
before(() => applyLedgerSchema(db));
beforeEach(() => raw.exec("DELETE FROM agents"));

const row = (account: string, owner: string, chainId = 4663, grantedAt = 1) =>
  raw.prepare("INSERT INTO agents (smart_account, owner_address, session_key_address, chain_id, caps, granted_at, expires_at) VALUES (?, ?, '0x1', ?, '{}', ?, 2)")
    .run(account, owner, chainId, grantedAt);

test("the account's own chain and owner, however its address is written", async () => {
  row(ACCOUNT, KEY, 46630);
  row(OTHER, `0x${"4".repeat(40)}`);
  for (const asked of [ACCOUNT, ACCOUNT.toLowerCase()]) {
    assert.deepEqual(await readAccountRecord(db, asked), { smartAccount: ACCOUNT, chainId: 46630, owner: KEY });
  }
});

test("written twice, the newer word counts", async () => {
  row(ACCOUNT, KEY, 4663, 5);
  row(ACCOUNT.toLowerCase(), KEY, 4663, 9);
  assert.equal((await readAccountRecord(db, ACCOUNT))?.smartAccount, ACCOUNT.toLowerCase());
});

test("an owner's address finds nothing: only the account is ever asked for", async () => {
  row(ACCOUNT, KEY);
  assert.equal(await readAccountRecord(db, KEY), null);
});

test("an account nobody wrote down, or without an owner or a chain, is no record", async () => {
  assert.equal(await readAccountRecord(db, ACCOUNT), null);
  row(ACCOUNT, "");
  row(OTHER, KEY, 0);
  assert.equal(await readAccountRecord(db, ACCOUNT), null);
  assert.equal(await readAccountRecord(db, OTHER), null);
});

test("a ledger that does not answer is an error, never an unknown account", async () => {
  await assert.rejects(readAccountRecord(wrapSqlite(new DatabaseSync(":memory:")), ACCOUNT));
});
