/**
 * A PAYMENT FOR THE AGENT IS MONEY TAKEN OUT, NEVER A LOSS: in the book, in the return and for the loss brake.
 *
 * Nothing here is the flat price's own code: the transfer an owner signs goes through the real reader of money going
 * in and out (deposit-scan.ts), the real store, the real brake and the real series of the return, exactly as money
 * taken home does. This holds them to it.
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, beforeEach, describe, it } from "node:test";
import type { Hex } from "viem";
import type { RawLog, ReconcileChain } from "../inflight-reconcile";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-plan-books-"));
process.env.MERRYMEN_HOME = HOME;
const store = await import("../store");
const { homePaths } = await import("../home");
const { scanAndBookDepositWindow } = await import("../deposit-scan");
const { scanFleetCapital, TRANSFER_TOPIC } = await import("../chain-capital");
const { accountSeries, periodChange } = await import("../period-pnl");
const { breakerTripped, drawdownOf } = await import("../strategies/types");
const { paymentOf } = await import("./chain");
const { PLAN_TOKEN } = await import("./settings");

const ACCOUNT = "0x00000000000000000000000000000000000d0055";
const OWNER = "0x00000000000000000000000000000000000d0066";
const PLAN = "0x1111111111111111111111111111111111111111";
const GRANT = { smartAccount: ACCOUNT, owner: OWNER, sessionKeyAddress: "0x00000000000000000000000000000000000000fe", chainId: 4663,
  caps: { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 14, maxDrawdownPct: 5, maxOpsPerDay: 24 }, grantedAt: 1_700_000_000, expiresAt: 2_000_000_000 } as never;
const topic = (a: string): Hex => `0x${a.slice(2).padStart(64, "0")}`;
const moved = (from: string, to: string, dollars: number, n: number): RawLog => ({ topics: [TRANSFER_TOPIC as Hex, topic(from), topic(to)], data: `0x${BigInt(dollars * 1e6).toString(16).padStart(64, "0")}`,
  transactionHash: `0x${n.toString(16).padStart(64, "0")}`, blockNumber: "0x64", logIndex: `0x${n.toString(16)}` });
const receipt = (logs: RawLog[], tx: string) => logs.filter((l) => l.transactionHash === tx).map((l) => ({ address: PLAN_TOKEN as Hex, topics: l.topics, data: l.data, logIndex: Number(l.logIndex), blockNumber: 100n }));
const chain = (logs: RawLog[]): ReconcileChain => ({
  getBlockNumber: async () => 100n,
  getLogs: async ({ topics }) => logs.filter((l) => (topics[1] === null || l.topics[1] === topics[1]) && (topics[2] === null || l.topics[2] === topics[2])),
  getReceiptLogs: async (tx) => receipt(logs, tx),
});
const scan = (logs: RawLog[]) => scanAndBookDepositWindow({ chain: chain(logs), smartAccount: ACCOUNT as Hex, usdgToken: PLAN_TOKEN as Hex, fromBlock: 100n, toBlock: 100n, knownKeys: new Set(), tradeTxHashes: new Set(), chainId: 4663 },
  { agentId: ACCOUNT, mode: "live" });
const all = <T>(q: string): T[] => { const db = new DatabaseSync(homePaths.db()); try { return db.prepare(q).all() as T[]; } finally { db.close(); } };

const IN = moved(OWNER, ACCOUNT, 100, 1), PAID = moved(ACCOUNT, PLAN, 15, 2), HOMEWARD = moved(ACCOUNT, OWNER, 15, 3);

before(async () => { await store.initStore(); });
beforeEach(async () => {
  const db = new DatabaseSync(homePaths.db());
  try { for (const t of ["agents", "flows", "journal", "risk_periods"]) db.exec(`DELETE FROM ${t}`); } finally { db.close(); }
  await store.ensureAgent(GRANT);
});
after(() => { store.closeStoreForTest(); rmSync(HOME, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }); });

describe("a payment for the agent, in the books", () => {
  it("is booked once as money that went out, by its receipt, and it is the very transfer the plan counts", async () => {
    await scan([IN]);
    await Promise.all([scan([IN, PAID]), scan([IN, PAID])]);
    await scan([IN, PAID]);
    const flows = all<{ direction: string; amount_usdg: number; source: string; tx_hash: string }>("SELECT direction, amount_usdg, source, tx_hash FROM flows ORDER BY id");
    assert.deepEqual(flows.map((f) => [f.direction, f.amount_usdg, f.source, f.tx_hash]), [["in", 100, "chain-log", IN.transactionHash], ["out", 15, "chain-log", PAID.transactionHash]]);
    assert.equal(await store.getNetContributionsUsdg(ACCOUNT), 85);
    assert.deepEqual(paymentOf({ ...PAID, address: PLAN_TOKEN, topics: [...PAID.topics] as string[], blockNumber: "0x64", logIndex: "0x2" }, [PLAN]), { txHash: PAID.transactionHash, logIndex: 2, account: ACCOUNT, paidTo: PLAN, amountRaw: 15_000_000n, block: 100 });
  });

  it("does not trip the loss brake, and a real loss of the same size does", async () => {
    await scan([IN]);
    const brake = async (equity: number) => breakerTripped({ drawdown: drawdownOf({ peakUsdg: BigInt(Math.round((await store.getAgentFinancials(ACCOUNT)).hwmUsdg * 1e6)), equityUsdg: BigInt(equity * 1e6), equityKnown: true, maxDrawdownBps: 500 }) });
    assert.equal(await brake(100), false);
    assert.equal(await brake(85), true); // 15 dollars gone and nobody took them out
    await scan([IN, PAID]);
    assert.equal(await brake(85), false);
    assert.equal(await brake(80), true); // the brake is as tight as before, measured from what is left
  });

  it("is no loss in the return, whether the money goes home or pays for the agent", async () => {
    for (const out of [PAID, HOMEWARD]) {
      const local = [[1_000, 100], [1_300, 100], [1_600, 85], [1_900, 85]].map(([at, v]) => ({ at: at!, equity: v!, cash: v!, book: "live" as const }));
      const localFlows = [{ at: 1_500, signed: -Number(BigInt(out.data)) / 1e6, evidenced: true }];
      const c = periodChange(accountSeries({ carried: [], carriedTail: [], local, localFlows, tradeTimes: { paper: [], live: [] } }), 900);
      assert.deepEqual(c.kind === "change" && [c.change, c.flows, c.trading, c.unattributed], [-15, -15, 0, 0]);
    }
  });

  it("and the reader of the whole fleet calls both money taken out", async () => {
    const logs = [IN, PAID, HOMEWARD].map((l) => ({ ...l, address: PLAN_TOKEN }));
    const got = await scanFleetCapital(async (method, params) => {
      if (method === "eth_getLogs") { const t = (params[0] as { topics: (string | string[] | null)[] }).topics; return logs.filter((l) => t.every((want, i) => want === null || (Array.isArray(want) ? want.includes(l.topics[i]!) : want === l.topics[i]))); }
      if (method === "eth_getTransactionReceipt") return { status: "0x1", blockNumber: "0x64", transactionHash: params[0], logs: logs.filter((l) => l.transactionHash === params[0]) };
      return { timestamp: "0x65000000" };
    }, { accounts: [ACCOUNT], usdgToken: PLAN_TOKEN, fromBlock: 0n, toBlock: 100n });
    const own = got.get(ACCOUNT)!;
    assert.equal(own.complete, true, own.notes.join("; "));
    assert.deepEqual([own.totals.grossContributionsRaw, own.totals.grossWithdrawalsRaw], ["100000000", "30000000"]);
  });
});
