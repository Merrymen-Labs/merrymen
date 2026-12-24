/**
 * HAS THIS ACCOUNT EVER TRADED FOR REAL? — against a real sqlite file, through
 * the store's own writer.
 *
 * store.ts everTradedForReal is what lets an account practise (worker-admission.ts
 * admissionFor): a wrong "no" would put an account that holds real positions on a
 * pretend book, where nothing watches them. So the "yes" is asked of every way a
 * real operation or a real position is written down, and the "no" of everything a
 * practising agent writes.
 *
 * MERRYMEN_HOME is set before any store import; node's --test runs each file in
 * its own process, so the override never leaks.
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-ever-signed-"));
process.env.MERRYMEN_HOME = HOME;

const {
  addTrade, closeStoreForTest, ensureAgent, everTradedForReal, initStore, setBasis, setPositionFloor, setTrenchEntry, upsertClassPosition,
} = await import("./store");
const { homePaths } = await import("./home");
const { admissionFor } = await import("./worker-admission");
const { DatabaseSync } = await import("node:sqlite");

const ACCOUNT = "0x00000000000000000000000000000000000e5191";
const OTHER = "0x00000000000000000000000000000000000e5192";
const TARGET = "0x00000000000000000000000000000000000000ff";
const HASH = `0x${"ab".repeat(32)}`;
const grantOf = (smartAccount: string) => ({
  smartAccount,
  owner: "0x00000000000000000000000000000000000000fd",
  sessionKeyAddress: "0x00000000000000000000000000000000000000fe",
  chainId: 4663,
  caps: { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 14, maxDrawdownPct: 5, maxOpsPerDay: 24 },
  grantedAt: 1_700_000_000,
  expiresAt: 2_000_000_000,
}) as never;

function sql(statement: string, ...params: (string | number | null)[]): void {
  const db = new DatabaseSync(homePaths.db());
  try {
    db.prepare(statement).run(...params);
  } finally {
    db.close();
  }
}
function count(table: string): number {
  const db = new DatabaseSync(homePaths.db());
  try {
    return Number((db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n);
  } finally {
    db.close();
  }
}
const trade = (over: Record<string, unknown>) =>
  addTrade({ agent_id: ACCOUNT, kind: "swap", target: TARGET, amount_usdg: 8.33, status: "paper", ...over } as never);

before(async () => {
  await initStore();
  await ensureAgent(grantOf(ACCOUNT));
  await ensureAgent(grantOf(OTHER));
});
const TABLES = ["trades", "cost_basis", "position_floors", "trench_positions", "class_positions"];
beforeEach(() => { for (const table of TABLES) sql(`DELETE FROM ${table}`); });
after(() => {
  closeStoreForTest();
  rmSync(HOME, { recursive: true, force: true });
});

describe("an account that has only practised", () => {
  it("has not: not when new, not after pretend fills, not after refusals on either rail, not with a pretend book full of positions", async () => {
    assert.equal(await everTradedForReal(ACCOUNT), false, "a new account");
    await trade({ status: "paper", sim_quote_out: "bought 0.05 TSLA" });
    await trade({ status: "rejected", reject_rule: "rollout-hold" });
    await trade({ status: "rejected", reject_rule: "live-not-enabled" });
    await trade({ status: "rejected", reject_rule: "daily-cap" });
    assert.equal(await everTradedForReal(ACCOUNT), false);
    // Through the store's own writers, as the paper arm calls them: the default
    // strategy trades launches, so its pretend book has every one of these.
    await setBasis(ACCOUNT, "paper", "TSLA", { qtyRaw: 10n ** 16n, costUsdg: 8_330_000n });
    await setPositionFloor(ACCOUNT, "paper", "TSLA", { stopBps: 1500, rung: "thin", why: "w" });
    await setTrenchEntry(ACCOUNT, "paper", "CASHCAT", 25_000);
    for (const table of ["cost_basis", "position_floors", "trench_positions"]) {
      assert.equal(count(table), 1, `${table} was written`);
    }
    assert.equal(await everTradedForReal(ACCOUNT), false);
    assert.equal((await admissionFor({ level: "paper", why: "w" }, () => everTradedForReal(ACCOUNT))).level, "paper");
  });
});

describe("an account that has signed for real", () => {
  it("is known by every status only the live rail writes, whatever became of the operation", async () => {
    for (const status of ["submitted", "landed", "reverted", "dropped"]) {
      sql("DELETE FROM trades");
      await trade({ status: "paper" });
      sql("INSERT INTO trades (agent_id, kind, target, amount_usdg, status) VALUES (?, 'swap', ?, 5, ?)", ACCOUNT, TARGET, status);
      assert.equal(await everTradedForReal(ACCOUNT), true, status);
    }
    assert.equal((await admissionFor({ level: "paper", why: "w" }, () => everTradedForReal(ACCOUNT))).level, "observe");
  });

  it("and by a hash, whatever the status beside it says: nothing unsigned has one", async () => {
    for (const column of ["user_op_hash", "tx_hash"]) {
      sql("DELETE FROM trades");
      sql(`INSERT INTO trades (agent_id, kind, target, amount_usdg, status, ${column}) VALUES (?, 'swap', ?, 5, 'rejected', ?)`, ACCOUNT, TARGET, HASH);
      assert.equal(await everTradedForReal(ACCOUNT), true, column);
    }
  });

  it("IN ANY EPOCH: accounting that was started again still has the position it bought before", async () => {
    await trade({ kind: "swap", status: "submitted", user_op_hash: HASH });
    sql("UPDATE agents SET epoch = epoch + 1 WHERE smart_account = ?", ACCOUNT);
    await trade({ status: "paper" });
    assert.equal(await everTradedForReal(ACCOUNT), true);
    sql("UPDATE agents SET epoch = 1 WHERE smart_account = ?", ACCOUNT);
  });

  it("another account's trades are not this one's", async () => {
    await trade({ agent_id: OTHER, status: "submitted", user_op_hash: HASH });
    assert.equal(await everTradedForReal(OTHER), true);
    assert.equal(await everTradedForReal(ACCOUNT), false);
  });
});

/**
 * A TENANT ADMITTED AGAIN AFTER ITS BOOK WAS LOST has no trades here, whatever it
 * did before: Postgres kept them, and a worker cannot read Postgres. What the
 * orchestrator puts back is the cost of what it still holds, so that is asked.
 */
describe("an account whose book was lost and put back", () => {
  it("is known by any real position on it, with no trade to go by", async () => {
    const holds: Array<[string, () => Promise<void> | void]> = [
      ["a live cost", () => setBasis(ACCOUNT, "live", "TSLA", { qtyRaw: 10n ** 16n, costUsdg: 8_330_000n })],
      ["a floor under a live position", () => setPositionFloor(ACCOUNT, "live", "TSLA", { stopBps: 1500, rung: "thin", why: "w" })],
      ["a live launch position", () => setTrenchEntry(ACCOUNT, "live", "CASHCAT", 25_000)],
      ["a token the class vault bought", () =>
        upsertClassPosition(ACCOUNT, { token: "0x000000000000000000000000000000000000c1a5", symbol: "CASHCAT", decimals: 18, curve: null, quoteToken: null })],
    ];
    for (const [what, write] of holds) {
      for (const table of TABLES) sql(`DELETE FROM ${table}`);
      assert.equal(await everTradedForReal(ACCOUNT), false, `before ${what}`);
      await write();
      assert.equal(await everTradedForReal(ACCOUNT), true, what);
      assert.equal(await everTradedForReal(OTHER), false, `${what}, of another account`);
    }
  });
});

it("A LEDGER THAT CANNOT BE READ THROWS, whichever part of it, and is never a no: the account is held at observe", async () => {
  for (const table of TABLES) {
    sql(`ALTER TABLE ${table} RENAME TO ${table}_away`);
    try {
      await assert.rejects(everTradedForReal(ACCOUNT), new RegExp(`no such table: ${table}`), table);
      assert.equal((await admissionFor({ level: "paper", why: "w" }, () => everTradedForReal(ACCOUNT))).level, "observe", table);
    } finally {
      sql(`ALTER TABLE ${table}_away RENAME TO ${table}`);
    }
  }
});
