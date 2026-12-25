/**
 * WHAT IS BOOKED IS BOOKED ONCE, AND IN ONE PIECE — against a real sqlite file.
 *
 * A process can end anywhere, and whatever it had written by then is what the
 * next one starts from. So every booking that is one fact is one transaction:
 * the flow and the peak it moves, the fee and the peak it was charged up to.
 * And whatever two parts of the worker can both see — a transfer home, a
 * landing — is written by the first of them and found by the second.
 *
 * "The process ended between the two" is played by a trigger that refuses the
 * second write: what a transaction rolls back there is what a killed process
 * never commits.
 *
 * MERRYMEN_HOME is set before any store import runs getDb(); node's --test runs
 * each file in its own process, so the override never leaks.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, describe, it } from "node:test";
import { reconstruct, verifyChain } from "./audit";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-booked-once-"));
process.env.MERRYMEN_HOME = HOME;
delete process.env.DATABASE_URL;
const store = await import("./store");
const { homePaths } = await import("./home");

let raw: DatabaseSync;
before(async () => {
  await store.initStore();
  raw = new DatabaseSync(homePaths.db());
});
after(() => {
  raw.close();
  store.closeStoreForTest();
  rmSync(HOME, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

let next = 1;
/** An account that was given 100 USDG: booked, on both peaks, with a risk period standing. */
async function agent(): Promise<string> {
  const id = await store.ensureAgent({
    smartAccount: `0x${(next++).toString(16).padStart(40, "0")}`,
    owner: "0x00000000000000000000000000000000000000b1",
    sessionKeyAddress: "0x00000000000000000000000000000000000000c1",
    serialized: "x",
    caps: { perTradeUsdg: 50, dailyUsdg: 500, expiryDays: 14, maxDrawdownPct: 10, maxOpsPerDay: 48 },
    grantedAt: 1_000_000,
    expiresAt: 2_000_000_000,
    chainId: 4663,
  } as never);
  raw.prepare("UPDATE agents SET mode = 'live' WHERE smart_account = ?").run(id);
  assert.equal((await store.bookUnloggedFlow({ agentId: id, direction: "in", amountUsdg: 100, source: "inferred", mode: "live" })).kind, "booked");
  raw.prepare(
    `INSERT INTO risk_periods (id, agent_id, started_at, baseline_usdg, hwm_usdg, withdrawn_usdg, reason)
     VALUES (?, ?, 1700000000, 100, 100, 0, 'owner-authorised')`,
  ).run(`risk-${id}`, id);
  return id;
}
const count = (table: "flows" | "fee_accruals" | "trades", id: string) =>
  Number((raw.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE agent_id = ?`).get(id) as { n: number }).n);
const written = async (id: string, kind: string) => (await store.readJournal(id, 1)).filter((e) => e.kind === kind).length;
const peak = async (id: string) => (await store.getAgentFinancials(id)).hwmUsdg;
const accrued = async (id: string) => (await store.getAgentFinancials(id)).accruedFeeUsdg;
const riskPeak = (id: string) => store.getRiskPeriodPeak(id);
/** Run `during` while every write of `what` is refused. */
async function refusing(what: string, during: () => Promise<void>): Promise<void> {
  raw.exec(`CREATE TRIGGER refused BEFORE ${what} BEGIN SELECT RAISE(ABORT, 'refused here'); END`);
  try {
    await during();
  } finally {
    raw.exec("DROP TRIGGER refused");
  }
}
const tx = (n: number) => `0x${n.toString(16).padStart(64, "0")}`;

describe("a flow no log names, and the peak it moves", () => {
  it("one booking: the row, its journal fact and both peaks, and the peak it left comes back with it", async () => {
    const id = await agent();
    const booked = await store.bookUnloggedFlow({ agentId: id, direction: "in", amountUsdg: 25, source: "inferred", mode: "live" });
    assert.deepEqual(booked, { kind: "booked", epoch: 1, hwmUsdg: 125 });
    assert.equal(await peak(id), 125);
    assert.equal(await riskPeak(id), 125);
    assert.equal(await store.getNetContributionsUsdg(id), 125);
    const journal = await store.readJournal(id, 1);
    assert.equal(reconstruct(journal).netContributionsUsdg, 125);
    assert.deepEqual(verifyChain(journal), []);
  });

  for (const [what, refused] of [
    ["the lifetime peak", "UPDATE OF hwm_usdg ON agents"],
    ["the risk period's peak", "UPDATE OF hwm_usdg ON risk_periods"],
    ["the journal's fact", "INSERT ON journal"],
  ] as const) {
    it(`a deposit whose ${what} was not written is not booked at all, and the same money is booked afterwards`, async () => {
      const id = await agent();
      const deposit = { agentId: id, direction: "in" as const, amountUsdg: 25, source: "inferred" as const, mode: "live" as const };
      await refusing(refused, async () => {
        await assert.rejects(store.bookUnloggedFlow(deposit), /refused here/);
      });
      assert.equal(count("flows", id), 1, "only the opening money");
      assert.equal(await written(id, "flow"), 1);
      assert.equal(await peak(id), 100);
      assert.equal(await riskPeak(id), 100);
      assert.equal((await store.bookUnloggedFlow(deposit)).kind, "booked");
      assert.equal(await peak(id), 125);
      assert.equal(await riskPeak(id), 125);
      assert.equal(count("flows", id), 2);
    });
  }

  it("refuses what it cannot book, with nothing moved: no amount, no agent, no real capital", async () => {
    const id = await agent();
    const row = { agentId: id, direction: "in" as const, amountUsdg: 25, source: "inferred" as const };
    for (const amountUsdg of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.equal((await store.bookUnloggedFlow({ ...row, amountUsdg, mode: "live" })).kind, "refused");
    }
    assert.equal((await store.bookUnloggedFlow({ ...row, agentId: "0xnobody", mode: "live" })).kind, "refused");
    assert.equal((await store.bookUnloggedFlow({ ...row, mode: "paper" })).kind, "refused");
    raw.prepare("UPDATE agents SET mode = 'paper' WHERE smart_account = ?").run(id);
    assert.equal((await store.bookUnloggedFlow(row)).kind, "refused", "the agent's own mode, when the caller names none");
    assert.equal(count("flows", id), 1);
    assert.equal(await peak(id), 100);
  });
});

describe("a transfer home, whoever books it first", () => {
  const home = (id: string, hash: string, amountUsdg = 40) =>
    store.bookUnloggedFlow({ agentId: id, direction: "out", amountUsdg, source: "transfer-intent", txHash: hash, mode: "live" });
  const byItsLog = (id: string, hash: string, source: "transfer-intent" | "chain-log" = "transfer-intent", amountUsdg = 40) =>
    store.bookCapitalFlow({ agentId: id, direction: "out", amountUsdg, source, txHash: hash, blockNumber: 9_000_001, logIndex: 7, mode: "live", chainId: 4663 });

  it("lowers both peaks by what went home, once, however often it is asked for", async () => {
    const id = await agent();
    assert.deepEqual(await home(id, tx(1)), { kind: "booked", epoch: 1, hwmUsdg: 60 });
    assert.deepEqual(await home(id, tx(1)), { kind: "already" });
    assert.deepEqual(await home(id, tx(1).toUpperCase().replace("0X", "0x")), { kind: "already" }, "in any spelling of its hash");
    assert.equal(await peak(id), 60);
    assert.equal(await riskPeak(id), 60);
    assert.equal(await store.getNetContributionsUsdg(id), 60);
    assert.equal(await written(id, "flow"), 2);
    assert.equal((await home(id, tx(2), 10)).kind, "booked", "another transfer is another flow");
    assert.equal(await peak(id), 50);
  });

  it("booked from its receipt first, the one who sent it finds it", async () => {
    const id = await agent();
    assert.equal((await byItsLog(id, tx(3))).kind, "booked");
    assert.deepEqual(await home(id, tx(3)), { kind: "already" });
    assert.equal(await peak(id), 60);
    assert.equal(count("flows", id), 2);
  });

  for (const source of ["transfer-intent", "chain-log"] as const) {
    it(`booked by the one who sent it first, its receipt finds it (${source})`, async () => {
      const id = await agent();
      assert.equal((await home(id, tx(4))).kind, "booked");
      assert.deepEqual(await byItsLog(id, tx(4), source), { kind: "already" });
      assert.equal(await peak(id), 60);
      assert.equal(await riskPeak(id), 60);
      assert.equal(count("flows", id), 2);
      assert.equal((await byItsLog(id, tx(5), source)).kind, "booked", "the same amount in another transaction is other money");
      assert.equal((await byItsLog(id, tx(4), source, 5)).kind, "booked", "and so is another amount in the same one");
    });
  }

  it("a peak that could not be lowered leaves no flow behind, and the next try books both", async () => {
    const id = await agent();
    await refusing("UPDATE OF hwm_withdrawn_usdg ON agents", async () => {
      await assert.rejects(home(id, tx(6)), /refused here/);
    });
    assert.equal(count("flows", id), 1);
    assert.equal(await store.hasFlowForTx(id, tx(6)), false, "so whoever asks next still books it");
    assert.equal(await riskPeak(id), 100);
    assert.equal((await byItsLog(id, tx(6))).kind, "booked");
    assert.equal(await peak(id), 60);
  });
});

describe("a performance fee and the peak it was charged up to", () => {
  const profitTo = (from: number, to: number, bps = 2_000) => ({
    profitUsdg: to - from, feeUsdg: ((to - from) * bps) / 10_000, hwmBeforeUsdg: from, hwmAfterUsdg: to,
  });

  it("are one booking, and the same profit is charged once", async () => {
    const id = await agent();
    assert.equal(await store.addFeeAccrual(id, profitTo(100, 110)), "booked");
    assert.equal(await peak(id), 110);
    assert.equal(await accrued(id), 2);
    assert.equal(await store.addFeeAccrual(id, profitTo(100, 110)), "already", "a process that starts from the old peak");
    assert.equal(await store.addFeeAccrual(id, profitTo(100, 112)), "already", "or finds a little more above it");
    assert.equal(await peak(id), 110);
    assert.equal(await accrued(id), 2);
    assert.equal(count("fee_accruals", id), 1);
    assert.equal(await written(id, "fee"), 1);
    assert.equal(await store.addFeeAccrual(id, profitTo(110, 112)), "booked", "what is new above the peak still is");
    assert.equal(await accrued(id), 2.4);
  });

  for (const refused of ["INSERT ON fee_accruals", "INSERT ON journal", "UPDATE OF hwm_usdg ON agents"]) {
    it(`neither stands when one of them was not written (${refused.toLowerCase()})`, async () => {
      const id = await agent();
      await refusing(refused, async () => {
        assert.equal(await store.addFeeAccrual(id, profitTo(100, 110)), "failed");
      });
      assert.equal(await peak(id), 100);
      assert.equal(await accrued(id), 0);
      assert.equal(count("fee_accruals", id), 0);
      assert.equal(await store.addFeeAccrual(id, profitTo(100, 110)), "booked");
      assert.equal(await peak(id), 110);
      assert.equal(await accrued(id), 2);
    });
  }

  it("a profit measured before money went home raises the lowered peak by the profit, not back over what left", async () => {
    const id = await agent();
    await store.bookUnloggedFlow({ agentId: id, direction: "out", amountUsdg: 40, source: "transfer-intent", txHash: tx(20), mode: "live" });
    assert.equal(await store.addFeeAccrual(id, profitTo(100, 110)), "booked");
    assert.equal(await peak(id), 70, "60 left in it, and the 10 it made");
    assert.equal(await accrued(id), 2);
  });

  it("figures the two sides spell a hair apart are the same peak", async () => {
    const id = await agent();
    for (let i = 0; i < 30; i++) await store.bookUnloggedFlow({ agentId: id, direction: "in", amountUsdg: 0.1, source: "inferred", mode: "live" });
    const stored = await peak(id);
    assert.equal(await store.addFeeAccrual(id, profitTo(Math.floor(stored * 1e6) / 1e6, 104)), "booked");
  });

  it("nobody to charge is a write that failed, never one that was done", async () => {
    assert.equal(await store.addFeeAccrual("0xnobody", profitTo(100, 110)), "failed");
  });
});

describe("one operation, however many saw it land", () => {
  const op = (id: string, over: Record<string, unknown>) => store.addTrade({
    agent_id: id, kind: "swap", target: "0xrouter", amount_usdg: 10, user_op_hash: tx(900), ...over,
  } as never);
  const rows = (id: string) => (raw.prepare("SELECT status, tx_hash FROM trades WHERE agent_id = ? ORDER BY id").all(id) as { status: string; tx_hash: string | null }[]).map((r) => ({ ...r }));

  for (const outcome of ["landed", "reverted"] as const) {
    it(`${outcome}: the answer lands on the row it was sent under, one journal entry and one spend`, async () => {
      const id = await agent();
      assert.equal(await op(id, { status: "submitted" }), true);
      assert.equal(await op(id, { status: outcome, tx_hash: tx(901), gas_wei: "7" }), true);
      assert.deepEqual(rows(id), [{ status: outcome, tx_hash: tx(901) }]);
      assert.equal(await written(id, "fill"), 1);
      assert.equal(await store.getSpentTodayUsdg(id), outcome === "landed" ? 10 : 0);
    });
  }

  it("an operation written off and then found landed after all still gets its row", async () => {
    const id = await agent();
    await op(id, { status: "submitted" });
    await op(id, { status: "dropped", reject_rule: "dropped: a later op used its nonce (resolved)" });
    await op(id, { status: "landed", tx_hash: tx(902) });
    assert.deepEqual(rows(id).map((r) => r.status), ["dropped", "landed"]);
    assert.equal(await store.getSpentTodayUsdg(id), 10);
  });

  it("a trade without an operation behind it is a row each time (practice fills have no hash)", async () => {
    const id = await agent();
    for (let i = 0; i < 2; i++) await store.addTrade({ agent_id: id, kind: "swap", target: "0xrouter", amount_usdg: 10, status: "paper" } as never);
    assert.equal(count("trades", id), 2);
  });
});

/**
 * THE ORDER AROUND THEM, in main(), which no test can start: each of these
 * leaves every test above green when it is turned round.
 */
describe("index.ts, in the order that lets a process end anywhere", () => {
  const code = readFileSync(new URL("./index.ts", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .split(/\r?\n/)
    .map((l) => l.replace(/(^|[^:])\/\/.*$/, "$1"))
    .join("\n");
  const cut = (from: string, to: string) => {
    const at = code.indexOf(from);
    assert.ok(at > 0, from);
    const end = code.indexOf(to, at);
    assert.ok(end > at, to);
    return code.slice(at, end);
  };
  const locked = cut("  async function processIntentLocked(", "\n  }\n");
  const resolver = cut("  const resolveStrandedOps = async (", "\n  };\n");

  it("a transfer home is booked while its row is still 'submitted', and the cash it moved is taken over beside a row that stands", () => {
    const booking = locked.indexOf("sentHome = await bookUnloggedFlow({");
    const row = locked.indexOf("const written = await recordTrade({", booking);
    const shift = locked.indexOf("lastCashUsdg -= intent.amountUsdg;", row);
    const landed = locked.indexOf('status: "landed",', booking);
    assert.ok(booking > 0 && row > booking && landed > row && shift > landed);
    assert.match(locked.slice(booking, row), /if \(sentHome\.kind === "booked"\) capitalPeakDirty = true;/);
    assert.doesNotMatch(locked, /\bhighWaterMarkUsdg = /, "the peak in memory is the next check's to read");
  });

  it("the resolver settles only what the lane has let go of, and the lane lets go whatever happened", () => {
    assert.match(resolver, /const stranded = \(await listSubmittedOps\(agentId\)\)\.filter\(\(r\) => !opsInHand\.has\(r\.userOpHash\)\);/);
    const hook = locked.indexOf("onSubmitted: async (userOpHash, op) => {");
    const inHand = locked.indexOf("opsInHand.add(userOpHash);", hook);
    const submitted = locked.indexOf('status: "submitted",', hook);
    assert.ok(hook > 0 && inHand > hook && submitted > inHand, "named before its row can be read");
    assert.match(locked.slice(locked.lastIndexOf("} finally {")), /^\} finally \{\s*releaseBudget\(\);\s*opsInHand\.clear\(\);\s*\}/);
    assert.equal(code.split("opsInHand.add(").length - 1, 1);
  });

  it("the fee's peak is the booking's own: the lifetime mark is written beside it only when the fee could not be", () => {
    const accrue = cut("highWaterMarkUsdg = await ratchet.accrue(accrual, highWaterMarkUsdg, async () => {", "const circle =");
    const already = accrue.indexOf('if (fee === "already") {');
    const failed = accrue.indexOf('if (fee === "failed") {');
    const alone = accrue.indexOf("await setAgentHwm(");
    assert.ok(already > 0 && failed > already && alone > failed);
    assert.match(accrue.slice(already, failed), /capitalPeakDirty = true;\s*return;/);
    assert.equal(accrue.split("await setAgentHwm(").length - 1, 1);
  });
});
