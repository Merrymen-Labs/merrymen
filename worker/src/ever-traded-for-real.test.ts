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
  addEquity, addFlow, addTrade, closeStoreForTest, ensureAgent, everTradedForReal, getPaperBook, initStore, realMoneyOnBooks,
  recordOwnerOperation, resetPaperLedger, setAgentHwm, setAgentMode, setBasis, setPositionFloor, setTrenchEntry, upsertClassPosition,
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
    assert.equal((await admissionFor({ level: "paper", why: "w" }, async () => await everTradedForReal(ACCOUNT) ? "traded" : "none")).level, "paper");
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
    assert.equal((await admissionFor({ level: "paper", why: "w" }, async () => await everTradedForReal(ACCOUNT) ? "traded" : "none")).level, "observe");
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

/**
 * AND HAS IT EVER HELD REAL MONEY? (store.ts realMoneyOnBooks, over
 * initial-capital-history.ts realMoneyOnRecord, which the supervisor asks of the
 * shared ledger too.) An account that was funded and never traded may not
 * practise either, and everything a practising agent writes must answer no: a
 * "yes" there would hold a new agent back at its next restart, for good.
 */
describe("an account whose real money is on the books", () => {
  const mark = (mode: "live" | "paper", cash: number, over: Record<string, number> = {}) =>
    addEquity(ACCOUNT, { ethWei: 0n, cashUsdg: cash, vaultUsdg: 0, positionsUsdg: 0, equityUsdg: cash, mode, ...over });
  const clean = async () => {
    for (const table of ["trades", "flows", "equity", "paper_book", "owner_operations"]) sql(`DELETE FROM ${table}`);
    sql("UPDATE agents SET hwm_usdg = 0, epoch = 1 WHERE smart_account = ?", ACCOUNT);
    await setAgentMode(ACCOUNT, "paper", 1_800_000_000, true);
  };

  it("NOTHING A PRACTISING AGENT WRITES IS REAL MONEY: its stake, its fills, its cash put aside, its restart, an empty real account", async () => {
    await clean();
    assert.equal(await realMoneyOnBooks(ACCOUNT), false, "a new account");
    await setAgentMode(ACCOUNT, "live", 1_800_000_000, true);
    await mark("live", 0);
    await setAgentMode(ACCOUNT, "paper", 1_800_000_001, true);
    await getPaperBook(ACCOUNT, 1000);
    await trade({ status: "paper", basis_source: "paper" });
    await trade({ kind: "vault-deposit", status: "paper" });
    await trade({ status: "rejected", reject_rule: "rollout-hold" });
    await mark("paper", 940, { vaultUsdg: 50, equityUsdg: 990 });
    assert.equal(await resetPaperLedger(ACCOUNT, 1000), 2);
    await mark("paper", 1000);
    assert.equal(await realMoneyOnBooks(ACCOUNT), false);
    // Its owner changed the limits: an operation their key signed, and no money.
    assert.equal(await recordOwnerOperation({ agent_id: ACCOUNT, chain_id: 4663, user_op_hash: HASH, tx_hash: HASH, block_number: 1, block_time: 1_800_000_000,
      log_index: 0, nonce: "1", validator: "root", disposition: "acknowledged", review_reason: null, usdg_legs_json: "[]", covers_logs_json: "[]",
      token_moves_json: "[]", paymaster: "0x0000000000000000000000000000000000000000", gas_wei: "1", source: "arm-reconcile", recorded_epoch: 2 }), "inserted");
    assert.equal(count("owner_operations"), 1);
    assert.equal(await realMoneyOnBooks(ACCOUNT), false);
  });

  it("is known by any one mark it leaves, in any period", async () => {
    const marks: Array<[string, () => Promise<unknown> | unknown]> = [
      ["a deposit read from its receipt", () => addFlow({ agentId: ACCOUNT, direction: "in", amountUsdg: 50, source: "chain-log", txHash: HASH, mode: "live" })],
      ["a peak", () => setAgentHwm(ACCOUNT, 50)],
      ["a look that saw cash", () => mark("live", 50)],
      ["a look that saw savings", () => mark("live", 0, { vaultUsdg: 50, equityUsdg: 50 })],
      ["a look that saw shares", () => mark("live", 0, { positionsUsdg: 50, equityUsdg: 50 })],
      ["a look from before the two books were told apart", () =>
        sql("INSERT INTO equity (agent_id, eth_wei, cash_usdg, vault_usdg, equity_usdg, mode) VALUES (?, '0', 50, 0, 50, NULL)", ACCOUNT)],
      ["an operation it signed", () => trade({ status: "submitted", user_op_hash: HASH })],
      ["a deposit of an earlier period", async () => {
        await addFlow({ agentId: ACCOUNT, direction: "in", amountUsdg: 50, source: "chain-log", txHash: HASH, mode: "live" });
        sql("UPDATE agents SET hwm_usdg = 0, epoch = 2 WHERE smart_account = ?", ACCOUNT);
      }],
    ];
    for (const [what, write] of marks) {
      await clean();
      assert.equal(await realMoneyOnBooks(ACCOUNT), false, `before ${what}`);
      await setAgentMode(ACCOUNT, "live", 1_800_000_000, true);
      await write();
      assert.equal(await realMoneyOnBooks(ACCOUNT), true, what);
      assert.equal(await realMoneyOnBooks(OTHER), false, `${what}, of another account`);
      assert.equal(await realMoneyOnBooks(ACCOUNT.toUpperCase().replace("0X", "0x")), true, `${what}, asked in another spelling`);
    }
    await clean();
  });

  it("a table that cannot be read throws, and is never a no", async () => {
    await clean();
    for (const table of ["agents", "flows", "trades", "equity"]) {
      sql(`ALTER TABLE ${table} RENAME TO ${table}_away`);
      try {
        await assert.rejects(realMoneyOnBooks(ACCOUNT), new RegExp(`no such table: ${table}`), table);
      } finally {
        sql(`ALTER TABLE ${table}_away RENAME TO ${table}`);
      }
    }
  });
});

it("A LEDGER THAT CANNOT BE READ THROWS, whichever part of it, and is never a no: the account is held at observe", async () => {
  for (const table of TABLES) {
    sql(`ALTER TABLE ${table} RENAME TO ${table}_away`);
    try {
      await assert.rejects(everTradedForReal(ACCOUNT), new RegExp(`no such table: ${table}`), table);
      assert.equal((await admissionFor({ level: "paper", why: "w" }, async () => await everTradedForReal(ACCOUNT) ? "traded" : "none")).level, "observe", table);
    } finally {
      sql(`ALTER TABLE ${table}_away RENAME TO ${table}`);
    }
  }
});
