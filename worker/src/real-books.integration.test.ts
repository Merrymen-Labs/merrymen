/**
 * THE REAL ACCOUNT'S BOOKS ACROSS A SPELL OF PRACTICE: against a real sqlite
 * ledger, with index.ts's OWN functions.
 *
 * reconcileFlows, observeRailAccount, keepRealBooks, openBooksFor and execMode
 * are closures inside main(), so nothing can import them. Their text is cut out
 * of index.ts here and run over the real store, the real rail and a chain that
 * keeps real Transfer logs. `tick` below is tick()'s order and nothing else;
 * rail-account.test.ts pins that index.ts has that order.
 *
 * WHAT WENT WRONG, each of these with real money: an agent went over to
 * practice, money came or went, and it came back. The deposit was never booked
 * and was charged a fee as profit; or the withdrawal read as a loss, and the
 * loss limit refused every buy.
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-real-books-"));
process.env.MERRYMEN_HOME = HOME;
const store = await import("./store");
const { homePaths } = await import("./home");
const { accrueAboveHwm } = await import("./fees");
const { CASH, MORPHO, STOCK_TOKENS } = await import("../../packages/core/src/index");
const { TRANSFER_TOPIC } = await import("./deposit-log");

// ── index.ts's own closures, as a module ─────────────────────────────────────

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = readFileSync(path.join(HERE, "index.ts"), "utf8");
function cut(start: string, end = "\n  };\n"): string {
  const at = SRC.indexOf(start);
  assert.ok(at >= 0, `index.ts still has: ${start}`);
  assert.equal(SRC.indexOf(start, at + 1), -1, `only once: ${start}`);
  const stop = SRC.indexOf(end, at);
  assert.ok(stop > at);
  return SRC.slice(at, stop + end.length);
}
const line = (re: RegExp): string => {
  const m = SRC.match(re);
  assert.ok(m, `index.ts still has ${re}`);
  return m[0];
};
const from = (rel: string) => JSON.stringify(pathToFileURL(path.resolve(HERE, rel)).href);

const LIFTED = `
import { erc20Abi } from ${JSON.stringify(import.meta.resolve("viem"))};
import { CASH, MORPHO, grantPonsClassVault } from ${from("../../packages/core/src/index.ts")};
import { activeClassPositions } from ${from("./class-active.ts")};
import { execModeOf } from ${from("./exec-mode.ts")};
import { RailAccount } from ${from("./rail-account.ts")};
import { attributeSettlements, expectedCashUsdg, lookAtCash, opsHoldInference, RECEIPT_STOP_ASKS, RECEIPT_STOP_MAX_BLOCKS, RECEIPT_STOP_SPAN, receiptFloorAfter, receiptsFrom, receiptWindow, wroteSince } from ${from("./flow-inference.ts")};
import { INITIAL_CONTRIBUTION_TRUTH, planFirstObservation } from ${from("./bootstrap-state.ts")};
import { askingAtMost, bookInferredReceipt, bookReceiptsTogether, scanAndBookDepositWindow } from ${from("./deposit-scan.ts")};
import { resumeFrom } from ${from("./deposit-log.ts")};
import { custodyAddressesOf } from ${from("./custody.ts")};
import { readAccountBalances } from ${from("./snapshot.ts")};
import { readPositions } from ${from("./positions.ts")};
import {
  bookUnloggedFlow, classPositions, getAgentEpoch, getAgentFinancials, hasFlowForTx, hasOpenBasis, inferredFlowSinceChainLog,
  knownFlowKeys, landedOpsBetween, lastChainLogBlock, keepCashLook, keptCashLook, lastKnownCashReading, listSubmittedOps, ownCashMovedSince, ownReadingFor, receiptsFromOf, recentTradeTxHashes, tradeOpsInTx,
} from ${from("./store.ts")};
const usdg = (n) => BigInt(Math.round(n * 1e6));
const usdgNum = (n) => Number(n) / 1e6;
const fmt = (n) => (Number(n) / 1e6).toFixed(2);
const errorText = (e) => (e instanceof Error ? e.message : String(e));
${line(/^const MATERIAL_DRIFT_USDG = .*$/m)}
${line(/^const SMALLEST_HOLDING_USDG = .*$/m)}
export function worker(o) {
  const events = [];
  const console = { log: (s) => o.log.push(s) };
  const addEvent = async (_id, level, text) => { events.push({ level, text }); };
  const isHostedMode = () => o.hosted;
  const gasSponsored = () => false;
  const makeReconcileChain = (client) => client.chain;
  const cfg = o.cfg;
  const watchTokens = o.watchTokens;
  let active = null;
  let lastGasWei = 10n ** 18n;
  let highWaterMarkUsdg = 0n;
  let heldBreakerLiftUsdg = 0n;
  let capitalPeakDirty = false;
  const admission = { level: "trade" };
  const accounting = { openingBalanceLicence: o.hosted ? "resume" : "self-hosted-local", contributionsKnown: true, contributionsDoubted: false, why: "" };
  const doubtContributions = (why) => { accounting.contributionsKnown = false; accounting.contributionsDoubted = true; accounting.why = why; };
  const setTruth = () => { accounting.contributionsKnown = true; accounting.why = ""; };
  const readInitialCapital = null, bookInitialCapital = null;
  let initialCapitalLicence = null;
  let anchorVerdict = null;
  let anchorCashUsdg = o.anchor?.cashUsdg ?? null;
  let anchorObservedAtSec = o.anchor?.at ?? null;
  let stoppedFrom = null, stopUnread = 0;
  const anchorNetContributionsUsdg = o.anchor?.put ?? null;
  const processStartedSec = Math.floor(Date.now() / 1000);
  let ledgerWrites = 0;
  let ledgerWritesAtSnapshot = 0;
  let chainScanCursor = null;
  const settlementsQueued = new Set();
  let firstFunding = { sinceMs: null, waits: false };
  ${["lastCashUsdg", "baselineSince", "baselineUnattributed", "baselineHead", "receiptFloor", "receiptsInInterval", "seenChange", "initialCapitalComplete", "booksAccount", "lastRealBooksAt", "settlementQueue"]
    .map((name) => line(new RegExp(`^  let ${name}\\b.*;$`, "m"))).join("\n")}
  ${line(/^ {2}const firstFundingOpen = .*;$/m)}
  ${line(/^ {2}const REAL_GAS_READ_EVERY_MS = .*;$/m)}
  ${line(/^ {2}const REAL_BOOKS_READ_EVERY_MS = .*;$/m)}
  ${line(/^ {2}const DEPOSIT_LOOKBACK_BLOCKS = .*;$/m)}
  ${line(/^ {2}const STOP_UNREAD_LOOKS = .*;$/m)}
  ${line(/^ {2}const railAccount = new RailAccount\(.*\);$/m)}
${cut("  const execMode = (): ExecMode =>", "\n    });\n")}
  const paperActive = () => execMode().mode === "paper";
${cut("  const takeSettlements = (): Settlement[] => {")}
${cut("  const doubtUnreadSettlements = async (")}
${cut("  const reconcileFlows = async (")}
${cut("  const heldCashBaseline = async (")}
${cut("  const reconcileFlowsOrRetry = async (")}
${cut("  const observeRailAccount = async (): Promise<void> => {")}
${cut("  const keepRealBooks = async (): Promise<void> => {")}
${cut("  function openBooksFor(account: string): void {", "\n  }\n")}
  return {
    events, accounting, execMode, paperActive, observeRailAccount, keepRealBooks, reconcileFlowsOrRetry, openBooksFor,
    sawBook: (held, cash) => railAccount.sawBook(held, cash),
    // The arm's own step, over the anchor its parent wrote (restoreAnchoredHighWaterMark).
    laterReading: async (agentId, anchor) => {
${cut('    if (accounting.openingBalanceLicence === "resume" && anchor.kind === "valid"', "\n    }\n")}    },
    arm: (a) => { active = a; }, peak: () => highWaterMarkUsdg, setPeak: (v) => { highWaterMarkUsdg = v; },
    wrote: () => { ledgerWrites += 1; },
    sent: (amount) => { const intent = { amountUsdg: amount }; if (lastCashUsdg === null) return;
${cut("          lastCashUsdg -= intent.amountUsdg;", "railAccount.sawBook(true, 0n);\n")}    },
    settled: (s) => { settlementQueue.push(s); }, lastCash: () => lastCashUsdg, writes: () => ledgerWrites, SMALLEST_HOLDING_USDG,
  };
}
`;
const { breakerTripped, drawdownOf } = await import("./strategies/types");
writeFileSync(path.join(HOME, "lifted.mts"), LIFTED);
const { worker } = (await import(pathToFileURL(path.join(HOME, "lifted.mts")).href)) as { worker: (o: Record<string, unknown>) => any };

// ── one agent on one pretend chain ───────────────────────────────────────────

const usd = (n: number) => BigInt(Math.round(n * 1e6));
const num = (v: bigint) => Number(v) / 1e6;
const MIN = 60_000;
const OWNER = "0x00000000000000000000000000000000000000ff";
const NVDA = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!;
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const topic = (a: string) => `0x${a.toLowerCase().slice(2).padStart(64, "0")}`;

let clock = 1_790_000_000_000;
const realNow = Date.now;
Date.now = () => clock;
const db = new DatabaseSync(homePaths.db());
after(() => {
  Date.now = realNow;
  db.close();
  rmSync(HOME, { recursive: true, force: true });
});
/** The store stamps rows with the computer's clock; these tests keep their own. */
const stamp = (table: string, column: string, id: string) =>
  db.prepare(`UPDATE ${table} SET ${column} = ? WHERE id = (SELECT MAX(id) FROM ${table} WHERE agent_id = ?)`).run(Math.floor(clock / 1000), id);

let made = 0;
let txs = 0;
const tx = () => `0x${(++txs).toString(16).padStart(64, "0")}`;

/** An account on the chain: its cash, what else it holds, and every transfer that ever touched it. */
function account() {
  const id = `0x${(++made).toString(16).padStart(40, "a")}`;
  const it = {
    id, cash: 0n, vault: 0n, shares: 0n, cashReads: 0, headReads: 0,
    /** What happens right after the next time its cash is read. */
    afterCashRead: null as (() => Promise<void>) | null,
    /** The chain answers nothing at all, or everything but the balance of its shares. */
    down: false, sharesUnread: false,
    grant: {
      smartAccount: id, owner: OWNER, sessionKeyAddress: "0x00000000000000000000000000000000000000fe", chainId: 4663,
      caps: { perTradeUsdg: 25, dailyUsdg: 100, expiryDays: 14, maxDrawdownPct: 10, maxOpsPerDay: 24 },
      grantedAt: 1_780_000_000 + made, expiresAt: 2_000_000_000,
    },
    /** Its owner sends money in (a positive amount) or takes it out with their own key. */
    owner(amount: number) {
      const inbound = amount > 0;
      it.cash += usd(amount);
      CHAIN.logs.push({
        address: CASH.USDG, topics: [TRANSFER_TOPIC, topic(inbound ? OWNER : id), topic(inbound ? id : OWNER)],
        data: `0x${usd(Math.abs(amount)).toString(16).padStart(64, "0")}`, blockNumber: CHAIN.head, transactionHash: tx(), logIndex: 1,
      });
    },
  };
  return it;
}
/**
 * `widest`: the most blocks the address in use takes in one question; `own`: the
 * chain's own node is asked for transfers over a stop, and takes them all;
 * `silent`: how many questions about transfers go unanswered; `meanwhile`: what
 * lands while the next of them is under way.
 */
const CHAIN = { widest: null as bigint | null, own: false, silent: 0, asked: 0, meanwhile: null as (() => Promise<void>) | null, head: 1_000_000n, logs: [] as { address: string; topics: string[]; data: string; blockNumber: bigint; transactionHash: string; logIndex: number }[] };
type Account = ReturnType<typeof account>;

type Asked = { address: string; fromBlock: bigint; toBlock: bigint; topics: (string | string[] | null)[] };
const wideLogs = async (a: Asked) => {
  CHAIN.asked += 1;
  const during = CHAIN.meanwhile;
  CHAIN.meanwhile = null;
  await during?.();
  if (CHAIN.silent > 0) { CHAIN.silent -= 1; throw new Error("the node has no answer"); }
  return CHAIN.logs.filter((l) => eq(l.address, a.address) && l.blockNumber >= a.fromBlock && l.blockNumber <= a.toBlock &&
    a.topics.every((t, i) => t === null || t === undefined || [t].flat().some((x) => eq(x, l.topics[i] ?? "0x"))));
};
const chain = {
  async getBlockNumber() { return CHAIN.head; },
  async getLogs(a: Asked) {
    const span = a.toBlock - a.fromBlock + 1n;
    if (CHAIN.widest === null || span <= CHAIN.widest) return wideLogs(a);
    CHAIN.asked += 1;
    throw new Error(`query spans ${span} blocks, only ${CHAIN.widest} are allowed: narrow the block range`);
  },
  async getReceiptLogs(hash: string) {
    const found = CHAIN.logs.filter((l) => l.transactionHash === hash);
    return found.length ? found : null;
  },
};
/** Cash and holdings as viem reads them: one by one, and in a multicall. */
function clientOf(at: () => Account) {
  const read = (address: string, functionName: string): bigint => {
    const a = at();
    if (functionName === "convertToAssets") return a.vault;
    if (functionName === "uiMultiplier") return 10n ** 18n;
    if (eq(address, CASH.USDG as string)) { a.cashReads += 1; return a.cash; }
    if (eq(address, MORPHO.steakhouseUsdgVault as string)) return a.vault * 10n ** 12n;
    return eq(address, NVDA.address) ? a.shares : 0n;
  };
  const up = () => { if (at().down) throw new Error("429"); };
  return {
    chain,
    async getBalance() { up(); return 10n ** 18n; },
    async getBlockNumber() { up(); at().headReads += 1; return CHAIN.head; },
    async readContract(c: { address: string; functionName: string }) {
      up();
      const answer = read(c.address, c.functionName);
      const then = eq(c.address, CASH.USDG as string) ? at().afterCashRead : null;
      if (then) { at().afterCashRead = null; await then(); }
      return answer;
    },
    async multicall(m: { contracts: { address: string; functionName: string }[] }) {
      up();
      return m.contracts.map((c) => at().sharesUnread && eq(c.address, NVDA.address) && c.functionName === "balanceOf"
        ? { status: "failure", error: new Error("reverted") }
        : { status: "success", result: read(c.address, c.functionName) });
    },
  };
}

async function agent(o: { hosted?: boolean; on?: Account } = {}) {
  let on = o.on ?? account();
  await store.ensureAgent(on.grant as never);
  const hosted = o.hosted === true;
  const cfg = { paperTradingEnabled: true, liveTradingEnabled: true, enforceLiveIntent: true, depositScanEnabled: false, workerWallet: "spot" };
  const log: string[] = [];
  const modes: string[] = [];
  const fees: number[] = [];
  /** The newest check in the shared ledger: what the parent hands the next worker, with the capital booked by then. */
  let anchor: { cashUsdg: bigint; at: number } | null = null;
  let p: any;
  let pretendPeak = false;
  const arm = async () => {
    p.openBooksFor(on.id);
    p.arm({ agentId: on.id, grant: on.grant, client: clientOf(() => on), executor: {}, deadPolicy: false, wallOverMax: false, accountDeployed: true });
    p.setPeak(usd((await store.getAgentFinancials(on.id)).hwmUsdg));
    pretendPeak = false;
  };
  const start = async (o: { put?: number } = {}) => {
    const put = o.put ?? await store.getNetContributionsUsdg(on.id);
    p = worker({ hosted, cfg, log, anchor: { cashUsdg: null, at: null, ...anchor, put: put === null ? 0n : usd(put) }, watchTokens: [NVDA] });
    const at = anchor?.at ?? Math.floor(clock / 1000);
    if (hosted) await p.laterReading(on.id, { kind: "valid", accounting: { kind: "established", cashReadAt: anchor?.at ?? null, observedAt: at } });
    await arm();
  };
  await start();
  /** Shares are worth 100 USDG each here; nothing below moves a price unless it says so. */
  let price = 100;
  const holds = () => on.shares > 0n || on.vault >= p.SMALLEST_HOLDING_USDG;
  const equity = () => on.cash + on.vault + usd((Number(on.shares) / 1e18) * price);

  /**
   * One check, in tick()'s order. `inside` runs after the flow look, where the
   * strategies trade; `meanwhile` between the reading of the money and that
   * look, where an owner's own order can land. An `order` check is one that
   * answers its owner: it looks at the money, and writes no mark of its own.
   */
  async function tick(o: { inside?: () => Promise<void> | void; between?: () => void; meanwhile?: () => Promise<void>; duringLook?: () => void; order?: boolean } = {}): Promise<string> {
    clock += MIN;
    CHAIN.head += 600n;
    await p.observeRailAccount();
    await p.keepRealBooks();
    if (p.paperActive()) {
      pretendPeak = true;
      p.setPeak(usd(1_000));
      modes.push("paper");
      return "paper";
    }
    if (pretendPeak) {
      p.setPeak(usd((await store.getAgentFinancials(on.id)).hwmUsdg));
      pretendPeak = false;
    }
    o.between?.();
    const writesAtRead = p.writes();
    const cash = on.cash;
    const worth = equity();
    p.sawBook(holds(), cash);
    await o.meanwhile?.();
    const reads = { ...clientOf(() => on) };
    const flows = await p.reconcileFlowsOrRetry(on.id, cash, worth, {
      chain, ...(CHAIN.own ? { wideLogs } : {}), smartAccount: on.id, grant: on.grant, writesAtRead, cashReadAt: Math.floor(clock / 1000), head: async () => { o.duringLook?.(); return reads.getBlockNumber(); },
    });
    if (flows !== "held" && !o.order) {
      const a = accrueAboveHwm(worth, p.peak(), p.accounting.contributionsKnown ? 1_000 : 0);
      if (a.feeUsdg > 0n) fees.push(num(a.feeUsdg));
      if (a.newHwmUsdg !== p.peak()) {
        await store.setAgentHwm(on.id, num(a.newHwmUsdg));
        p.setPeak(a.newHwmUsdg);
      }
      await store.addEquity(on.id, { mode: "live", ethWei: 0n, cashUsdg: num(cash), vaultUsdg: num(on.vault), positionsUsdg: num(worth - cash - on.vault), equityUsdg: num(worth), flowsHeld: false, cashReadAt: Math.floor(clock / 1000) });
      stamp("equity", "at", on.id);
      anchor = { cashUsdg: cash, at: Math.floor(clock / 1000) };
    }
    modes.push("live");
    await o.inside?.();
    return "live";
  }
  const landed = async (kind: string, amount: number, fill: Record<string, unknown> = {}) => {
    p.wrote(); // recordTrade
    await store.addTrade({ agent_id: on.id, kind, target: "0x0000000000000000000000000000000000000001", amount_usdg: amount, status: "landed", tx_hash: tx(), user_op_hash: tx(), ...fill } as never);
    stamp("trades", "created_at", on.id);
  };
  const money = async () => ({ put: await store.getNetContributionsUsdg(on.id), peak: (await store.getAgentFinancials(on.id)).hwmUsdg, fees: [...fees] });
  return {
    get on() { return on; }, get p() { return p; }, cfg, log, modes, tick, money, landed, price: (v: number) => { price = v; },
    async ticks(n: number) { let m = ""; for (let i = 0; i < n; i++) m = await tick(); return m; },
    /** `minutes` pass on the chain and on the clock with one check at the end of each quarter of an hour. */
    async days(n: number) { for (let i = 0; i < n * 96; i++) { clock += 14 * MIN; CHAIN.head += 8_400n; await tick(); } },
    /** No worker runs for `days`, and halfway through each of `moves` its owner's money moves. */
    async stopped(days: number, ...moves: number[]) {
      const pass = (part: number) => { clock += Math.round(part * 1_440) * MIN; CHAIN.head += BigInt(Math.round(part * 864_000)); };
      for (const amount of moves) { pass(days / moves.length / 2); on.owner(amount); pass(days / moves.length / 2); }
    },
    async buy(amount: number, basis = true, fill: Record<string, unknown> = {}) {
      on.cash -= usd(amount);
      on.shares += BigInt(Math.round((amount / price) * 1e9)) * 10n ** 9n;
      if (basis) await store.setBasis(on.id, "live", "NVDA", { qtyRaw: on.shares, costUsdg: usd(amount) });
      await landed("swap", amount, fill);
    },
    /** `/transfer`: the agent's own payment home, booked with its hash. */
    async sendHome(amount: number) {
      on.cash -= usd(amount);
      await landed("transfer", amount);
      assert.equal(await store.addFlow({ agentId: on.id, direction: "out", amountUsdg: amount, source: "transfer-intent", txHash: tx(), mode: "live" } as never), true);
      await store.adjustAgentHwm(on.id, -amount);
      p.sent(usd(amount));
    },
    restart: start,
    async signFor(next: Account) { on = next; await store.ensureAgent(on.grant as never); await arm(); },
    unreceipted: () => Number((db.prepare("SELECT COUNT(*) AS n FROM flows WHERE agent_id = ? AND source = 'inferred'").get(on.id) as { n: number }).n),
    warned: () => p.events.filter((e: { level: string }) => e.level === "warn").map((e: { text: string }) => e.text),
  };
}

// ── an agent that comes back from practice ───────────────────────────────────

describe("money that comes while the agent practises", () => {
  it("after its last USDG went home, a deposit is booked and nobody is charged for it, restarted meanwhile or not", async () => {
    for (const restarted of [false, true]) {
      const a = await agent();
      a.on.owner(100);
      await a.ticks(2);
      await a.sendHome(100);
      assert.equal(await a.ticks(5), "paper");
      if (restarted) await a.restart();
      assert.equal(await a.ticks(5), "paper");
      a.on.owner(500);
      assert.equal(await a.ticks(8), "live");
      assert.deepEqual(await a.money(), { put: 500, peak: 500, fees: [] }, restarted ? "restarted" : "one process");
    }
  });

  it("Live trading switched off within a check of a real buy: a deposit made meanwhile is a deposit, a withdrawal is a withdrawal", async () => {
    for (const [moved, put] of [[500, 900], [-300, 100]] as const) for (const checked of [false, true]) {
      const a = await agent();
      a.on.owner(400);
      await a.ticks(2);
      await a.tick({ inside: () => a.buy(25) });
      if (checked) await a.tick();
      a.cfg.liveTradingEnabled = false;
      assert.equal(await a.ticks(5), "paper");
      a.on.owner(moved);
      await a.ticks(5);
      a.cfg.liveTradingEnabled = true;
      assert.equal(await a.ticks(3), "live");
      assert.deepEqual(await a.money(), { put, peak: put, fees: [] }, `${moved}, ${checked ? "a check later" : "at once"}: equity stands exactly at the peak`);
    }
  });

  it("the trade's own cash is not taken for a withdrawal: the interval is closed, not booked", async () => {
    const a = await agent();
    a.on.owner(400);
    await a.ticks(2);
    await a.tick({ inside: () => a.buy(25) });
    a.cfg.liveTradingEnabled = false;
    await a.ticks(3);
    assert.equal(a.p.lastCash(), usd(375));
    a.cfg.liveTradingEnabled = true;
    await a.ticks(3);
    assert.deepEqual(await a.money(), { put: 400, peak: 400, fees: [] });
  });
});

// ── a worker that ends between a look and the next mark ──────────────────────

/** One that has been running: 100 USDG on its books, and a check on record. */
async function running(hosted: boolean) {
  const on = account();
  on.owner(100);
  await store.ensureAgent(on.grant as never);
  assert.equal((await store.bookUnloggedFlow({ agentId: on.id, direction: "in", amountUsdg: 100, source: "inferred", mode: "live" })).kind, "booked");
  const a = await agent({ hosted, on });
  await a.ticks(2);
  await a.restart(); // hosted, its first process had no reading to resume from
  await a.ticks(2);
  a.p.events.length = 0;
  assert.equal((await a.money()).put, 100);
  return a;
}

describe("what the last look settled is where the next worker starts", () => {
  const known = (a: Awaited<ReturnType<typeof agent>>, why: string) => {
    assert.equal(a.p.accounting.contributionsKnown, true, why);
    assert.deepEqual(a.warned(), [], why);
  };

  it("money booked on the way to an owner's order, or in a check that wrote no mark, is not found a second time", async () => {
    for (const hosted of [false, true]) for (const moves of [[50], [-30], [20, 30]]) {
      const why = `${hosted ? "hosted" : "self-hosted"}, ${moves.join(" and ")}`;
      const a = await running(hosted);
      for (const amount of moves) a.on.owner(amount);
      const put = 100 + moves.reduce((x, y) => x + y, 0);
      await a.tick({ order: true });
      assert.equal((await a.money()).put, put, why);
      await a.restart();
      await a.ticks(2);
      assert.deepEqual(await a.money(), { put, peak: put, fees: [] }, why);
      assert.equal(a.p.accounting.contributionsKnown, true, why);
      assert.equal(a.p.events.length, 0, `${why}: nothing left to say about it`);
    }
  });

  it("hosted, a trade that landed after the last mark is known by its receipt, and one that cannot say is still a change nobody can explain", async () => {
    const bought = { fill_side: "buy", fill_qty_raw: "250000000000000000", fill_cash_usdg: 25, basis_source: "receipt" };
    for (const [fill, clean] of [[bought, true], [{}, false], [{ ...bought, basis_source: "quote" }, false]] as const) {
      const a = await running(true);
      await a.tick({ inside: () => a.buy(25, true, fill) });
      await a.restart();
      await a.ticks(2);
      if (clean) known(a, "its receipt says what it cost");
      else {
        assert.equal(a.p.accounting.contributionsKnown, false);
        assert.equal(a.warned().length, 1);
      }
      assert.deepEqual(await a.money(), { put: 100, peak: 100, fees: [] });
    }
  });

  it("hosted, a check that could not explain the money leaves no reading that says it did", async () => {
    for (const later of [0, 50]) {
      const a = await running(true);
      // A ledger from before readings were kept: the equity row alone.
      db.prepare("DELETE FROM cash_looks WHERE agent_id = ?").run(a.on.id);
      await a.stopped(1, 500);
      await a.restart();
      await a.tick({ order: true }); // it looks, doubts, and writes no mark
      assert.equal(a.p.accounting.contributionsKnown, false);
      const looks = () => (db.prepare("SELECT COUNT(*) AS n FROM cash_looks WHERE agent_id = ?").get(a.on.id) as { n: number }).n;
      assert.equal(looks(), 0);
      if (later) {
        // Nor does a deposit that is booked by its receipt in the same process.
        a.on.owner(later);
        await a.tick({ order: true });
        assert.equal((await a.money()).put, 100 + later, "what can be explained is booked");
        assert.equal(looks(), 0, "with no reading beside it");
      }
      await a.restart();
      await a.ticks(2);
      assert.equal(a.p.accounting.contributionsKnown, false, "the next start doubts as well");
      assert.equal(a.warned().length, 1);
      assert.deepEqual((await a.money()).fees, []);
    }
  });

  it("hosted, a worker that ends between two receipts of one stop leaves the rest to the next", async () => {
    const a = await running(true);
    await a.stopped(1, 50, 20);
    await a.restart();
    db.exec("CREATE TRIGGER ends BEFORE INSERT ON flows WHEN NEW.amount_usdg = 20 BEGIN SELECT RAISE(ABORT, 'ended'); END");
    try { await a.tick(); } finally { db.exec("DROP TRIGGER ends"); }
    assert.equal((await a.money()).put, 150, "the first stands");
    await a.restart();
    await a.ticks(2);
    known(a, "the rest is found alone");
    assert.deepEqual(await a.money(), { put: 170, peak: 170, fees: [] });
  });

  const doubts = async (a: Awaited<ReturnType<typeof agent>>, why: string) => {
    assert.equal(a.p.accounting.contributionsKnown, false, why);
    assert.equal(a.warned().length, 1, why);
    const { put, fees } = await a.money();
    assert.deepEqual({ put, fees }, { put: 100, fees: [] }, why);
    assert.equal(a.unreceipted(), 1, `${why}: nothing is inferred`);
  };

  it("hosted, money that came or went while no worker ran is booked by its receipts, with both peaks, and once", async () => {
    // Five days are one question each way at a node that takes ten million blocks, thirty days three.
    CHAIN.widest = 10_000_000n;
    try {
      for (const [days, moves] of [[0.01, [50]], [5, [50]], [5, [-30]], [29.9, [50]], [5, [50, 20]], [5, [-100, 500, -40]]] as const) {
        const why = `${moves.join(" and ")} within ${days} days`;
        const a = await running(true);
        const put = moves.reduce((n: number, m) => n + m, 100);
        await a.stopped(days, ...moves);
        await a.restart();
        CHAIN.asked = 0;
        await a.ticks(1);
        assert.ok(CHAIN.asked <= 6, `${why}: ${CHAIN.asked} questions`);
        known(a, why);
        assert.equal(a.p.events.length, moves.length, `${why}: each said once`);
        await a.ticks(2);
        await a.restart();
        await a.ticks(2);
        assert.deepEqual(await a.money(), { put, peak: put, fees: [] }, why);
        assert.equal(a.unreceipted(), 1, `${why}: with its transaction`);
        known(a, `${why}, a start later`);
        assert.equal(a.p.events.length, 0, `${why}: nothing left to say`);
      }
    } finally {
      CHAIN.widest = null;
    }
  });

  it("hosted, a worker that ends right after that booking starts from it, and one whose shared book lacks it books nothing twice", async () => {
    for (const copied of [true, false]) {
      const a = await running(true);
      await a.stopped(1, 50);
      await a.restart();
      await a.tick({ order: true }); // the money is booked, and no mark follows
      assert.equal((await a.money()).put, 150);
      await a.restart(copied ? {} : { put: 100 });
      await a.ticks(2);
      assert.equal((await a.money()).put, 150, copied ? "copied" : "not copied yet");
      assert.equal(a.p.accounting.contributionsKnown, copied, "two books that differ prove nothing");
    }
  });

  it("hosted, an account that was emptied while no worker ran, and funded again a day later, has both on its books", async () => {
    const a = await running(true);
    await a.stopped(5, -100);
    await a.restart();
    await a.days(1);
    assert.equal(a.modes.at(-1), "paper");
    assert.equal((await a.money()).put, 100, "a practice look books nothing");
    a.on.owner(500);
    await a.ticks(8);
    assert.equal(a.modes.at(-1), "live");
    known(a, "both found by the first live look");
    assert.deepEqual(await a.money(), { put: 500, peak: 500, fees: [] });
    assert.equal(a.unreceipted(), 1);
  });

  it("hosted, what no receipts add up to is still a change nobody can explain", async () => {
    const clear = await running(true);
    await clear.tick({ inside: () => clear.buy(25, true, { fill_side: "buy", fill_qty_raw: "250000000000000000", fill_cash_usdg: 25, basis_source: "receipt" }) });
    await clear.stopped(1, 50);
    await clear.restart();
    await clear.ticks(2);
    known(clear, "a trade whose receipt says what it cost, and one deposit");
    assert.deepEqual(await clear.money(), { put: 150, peak: 150, fees: [] });
    const beside = await running(true);
    await beside.tick({ inside: () => beside.buy(25) }); // no receipt of what it cost
    await beside.stopped(1, 50);
    await beside.restart();
    await beside.ticks(2);
    await doubts(beside, "a purchase that cannot say");
  });

  it("hosted, where the last look left no block, or the stop was longer than a start looks back over, nothing is asked", async () => {
    for (const [why, days, before] of [
      ["no block", 1, (id: string) => db.prepare("UPDATE cash_looks SET receipts_from = NULL WHERE agent_id = ?").run(id)],
      ["too long", 31, () => {}],
      ["a Perps wallet", 1, () => {}],
    ] as const) {
      const a = await running(true);
      before(a.on.id);
      await a.stopped(days, 50);
      if (why === "a Perps wallet") a.cfg.workerWallet = "perps";
      await a.restart();
      CHAIN.asked = 0;
      await a.ticks(2);
      assert.equal(CHAIN.asked, 0, why);
      await doubts(a, why);
    }
  });

  it("hosted, a chain that does not say is asked again at the next look, three times in all", async () => {
    const a = await running(true);
    await a.stopped(1, 50);
    await a.restart();
    CHAIN.silent = 1;
    await a.tick();
    assert.equal((await a.money()).put, 100, "nothing is booked, and nothing doubted, while it may still say");
    assert.equal(a.p.accounting.contributionsKnown, true);
    assert.deepEqual(a.warned(), []);
    await a.tick();
    assert.deepEqual(await a.money(), { put: 150, peak: 150, fees: [] });
    known(a, "the second look");

    const b = await running(true);
    await b.stopped(1, 50);
    await b.restart();
    try {
      CHAIN.silent = 1_000;
      await b.ticks(2);
      assert.equal(b.p.accounting.contributionsKnown, true);
      await b.ticks(3);
      assert.equal(1_000 - CHAIN.silent, 3, "one question a look, and none after the third");
      await doubts(b, "never answered");
    } finally {
      CHAIN.silent = 0;
    }
  });

  it("hosted, an address that takes few blocks at a time is not asked for them: the chain's own node is", async () => {
    try {
      CHAIN.widest = 1_000n;
      CHAIN.own = true;
      const a = await running(true);
      await a.stopped(5, 50);
      await a.restart();
      CHAIN.asked = 0;
      await a.ticks(1);
      assert.equal(CHAIN.asked, 2, "one question each way");
      known(a, "the receipt is there");
      assert.deepEqual(await a.money(), { put: 150, peak: 150, fees: [] });
      // Where that node takes no more either, the search ends, and not the check.
      CHAIN.own = false;
      await a.stopped(5, 50);
      await a.restart();
      CHAIN.asked = 0;
      assert.equal(await a.ticks(4), "live");
      assert.ok(CHAIN.asked <= 3 * 40, `${CHAIN.asked} questions in three looks`);
      assert.equal((await a.money()).put, 150);
      assert.equal(a.p.accounting.contributionsKnown, false, "the window was never read whole");
    } finally {
      CHAIN.widest = null;
      CHAIN.own = false;
    }
  });

  it("hosted, a practising agent's last look at the real account counts as well", async () => {
    const a = await running(true);
    await a.tick({ inside: () => a.buy(25) }); // no receipt: only a look can close it
    a.cfg.liveTradingEnabled = false;
    await a.ticks(3);
    assert.equal(a.modes.at(-1), "paper");
    await a.restart();
    a.cfg.liveTradingEnabled = true;
    await a.ticks(2);
    assert.equal(a.modes.at(-1), "live");
    known(a, "the look the agent took while it practised");
  });
});

describe("a deposit's receipt is still found", () => {
  it("a day after the account was emptied", async () => {
    const a = await agent({ hosted: true });
    a.on.owner(100);
    await a.ticks(2); // the anchor has no reading yet: this process stands down
    a.p.events.length = 0;
    a.on.owner(-100);
    await a.ticks(2);
    await a.days(1);
    a.on.owner(500);
    await a.ticks(8);
    assert.equal(a.modes.at(-1), "live");
    assert.equal(a.unreceipted(), 0);
    assert.deepEqual(a.warned(), [], "nothing says contributions will read as unknown");
  });

  it("after a deploy that found the account as empty as it was left, however it was emptied", async () => {
    for (const how of ["their own key", "/transfer"] as const) {
      const a = await agent({ hosted: true });
      a.on.owner(100);
      await a.ticks(2);
      if (how === "/transfer") await a.sendHome(100);
      else a.on.owner(-100);
      assert.equal(await a.tick(), "live", `${how}: one more check of the real account, which puts the zero on record`);
      assert.equal(await a.ticks(2), "paper", how);
      await a.restart(); // and this one resumes from a live reading of zero
      assert.equal(await a.ticks(30), "paper");
      a.on.owner(500);
      await a.ticks(8);
      assert.equal(a.modes.at(-1), "live");
      assert.equal(a.p.accounting.contributionsKnown, true, how);
      assert.deepEqual(a.warned(), [], how);
      assert.equal(a.unreceipted(), 0, how);
    }
  });

  it("two days after it came, if the agent was practising by its owner's choice", async () => {
    const a = await agent({ hosted: true });
    a.on.owner(100);
    await a.restart();
    await a.ticks(2);
    await a.restart();
    await a.ticks(2);
    a.cfg.liveTradingEnabled = false;
    await a.ticks(3);
    a.on.owner(500);
    await a.days(2);
    assert.equal(a.modes.at(-1), "paper");
    a.cfg.liveTradingEnabled = true;
    await a.ticks(3);
    assert.equal(a.unreceipted(), 0, "looked for where it was first seen, not over two days of blocks");
    assert.equal((await a.money()).put, 500);
    // That place is that deposit's alone. The next one that brings the cash to the same figure has its own.
    for (const moved of [-500, 500]) {
      a.on.owner(moved);
      await a.ticks(10);
    }
    assert.equal(a.unreceipted(), 0);
    assert.deepEqual(a.warned(), []);
  });

  it("and never beside one that was booked without: a look that was put off has placed nothing", async () => {
    const a = await agent();
    a.on.owner(100);
    await a.ticks(2);
    a.cfg.liveTradingEnabled = false;
    a.on.owner(50); // while the worker is stopped
    await a.restart();
    await a.ticks(3);
    assert.ok(!a.log.some((l) => l.includes("reconcile aborted")), "put off, not failed");
    a.on.owner(70);
    a.cfg.liveTradingEnabled = true;
    await a.ticks(2); // the first live look books both, by inference
    const before = a.unreceipted();
    a.on.owner(70);
    await a.ticks(2);
    assert.equal((await a.money()).put, 290);
    assert.equal(a.unreceipted(), before, "the new 70 is found; the old one is not in the same window");
  });

  it("two deposits seen apart cannot be told from one that is their sum: booked, and said to have no receipt", async () => {
    const a = await agent({ hosted: true });
    a.on.owner(100);
    await a.restart();
    await a.ticks(2);
    await a.restart();
    await a.ticks(2);
    a.cfg.liveTradingEnabled = false;
    await a.ticks(3);
    a.on.owner(500);
    await a.days(1);
    a.on.owner(200);
    await a.days(1);
    a.cfg.liveTradingEnabled = true;
    await a.ticks(3);
    assert.equal((await a.money()).put, 700);
    assert.equal(a.warned().length, 1);
  });
});

// ── what a practice look may not do ──────────────────────────────────────────

describe("a practice look", () => {
  it("books nothing: the flow, the peak and the event come with the next live look, once", async () => {
    const a = await agent();
    a.on.owner(400);
    await a.ticks(2);
    a.cfg.liveTradingEnabled = false;
    await a.ticks(2);
    a.on.owner(500);
    await a.ticks(40);
    assert.deepEqual(await a.money(), { put: 400, peak: 400, fees: [] });
    assert.equal(a.p.lastCash(), usd(400), "the baseline has not moved past the money");
    // Restarted before Live comes back on: the durable reading is still the old one, so it is booked then, and once.
    await a.restart();
    await a.ticks(20);
    assert.deepEqual(await a.money(), { put: 400, peak: 400, fees: [] });
    a.cfg.liveTradingEnabled = true;
    await a.ticks(5);
    assert.deepEqual(await a.money(), { put: 900, peak: 900, fees: [] });
  });

  it("never opens an account's books: an opening balance is counted from the whole account", async () => {
    const a = await agent();
    a.on.owner(100);
    a.on.shares = 10n ** 18n; // and shares worth 100, sent in with it
    a.cfg.liveTradingEnabled = false;
    await a.ticks(20);
    assert.equal(a.p.lastCash(), null);
    a.cfg.liveTradingEnabled = true;
    await a.ticks(3);
    assert.deepEqual(await a.money(), { put: 200, peak: 200, fees: [] });
  });

  it("nor when a live tick had found the account empty before", async () => {
    const a = await agent();
    a.on.down = true; // not known to be empty when the check began, so it was a live one
    await a.tick({ between: () => { a.on.down = false; } });
    a.cfg.liveTradingEnabled = false;
    await a.restart();
    await a.ticks(3);
    a.on.owner(100);
    a.on.shares = 10n ** 18n;
    a.cfg.liveTradingEnabled = true;
    await a.ticks(3);
    assert.deepEqual(await a.money(), { put: 200, peak: 200, fees: [] });
  });

  it("asks the chain at once after a trade, then four times an hour, and not at all where others keep the books", async () => {
    const a = await agent();
    a.on.owner(400);
    await a.ticks(2);
    await a.tick({ inside: () => a.buy(25) });
    a.cfg.liveTradingEnabled = false;
    a.on.cashReads = a.on.headReads = 0;
    await a.tick();
    assert.deepEqual([a.on.cashReads, a.on.headReads], [1, 1]);
    await a.ticks(59);
    assert.deepEqual([a.on.cashReads, a.on.headReads], [4, 4]);
    for (const other of [{ depositScanEnabled: true }, { workerWallet: "perps" }]) {
      a.on.cashReads = 0;
      const before = { ...a.cfg };
      Object.assign(a.cfg, other);
      await a.ticks(60);
      assert.equal(a.on.cashReads, 0);
      Object.assign(a.cfg, before);
    }
  });

  it("a chain that does not answer changes nothing, and is asked again on the next check while a trade is open", async () => {
    const a = await agent();
    a.on.owner(400);
    await a.ticks(2);
    await a.tick({ inside: () => a.buy(25) });
    a.cfg.liveTradingEnabled = false;
    a.on.down = true;
    await a.ticks(5);
    assert.equal(a.p.lastCash(), usd(400));
    a.on.down = false;
    await a.tick();
    assert.equal(a.p.lastCash(), usd(375));
  });
});

// ── the rail changes while a check is running ────────────────────────────────

describe("a check that started on the real account ends on it", () => {
  it("the last holding is gone and money arrives in the same check: booked, and the buys that follow are real", async () => {
    const a = await agent();
    a.on.owner(100);
    await a.ticks(2);
    await a.tick({ inside: () => a.buy(100) });
    assert.equal(await a.ticks(3), "live", "no cash left, and shares to look after");
    let inside = "";
    await a.tick({ between: () => { a.on.shares = 0n; a.on.owner(500); }, inside: () => { inside = a.p.execMode().mode; } });
    assert.equal(inside, "live");
    assert.equal((await a.money()).put, 600);
    assert.deepEqual((await a.money()).fees, []);
  });

  it("its owner turns Live trading off during the look: not booked, not charged, and booked when it is on again", async () => {
    const a = await agent();
    a.on.owner(100);
    await a.ticks(2);
    a.on.owner(500);
    await a.tick({ duringLook: () => { a.cfg.liveTradingEnabled = false; } });
    assert.deepEqual(await a.money(), { put: 100, peak: 100, fees: [] });
    assert.equal(a.p.lastCash(), usd(100));
    await a.ticks(3);
    a.cfg.liveTradingEnabled = true;
    await a.ticks(2);
    assert.deepEqual(await a.money(), { put: 600, peak: 600, fees: [] });
  });
});

// ── an order of the owner's lands while a check is running ───────────────────

describe("an order that lands after a check has read the money", () => {
  it("is counted once: neither a second withdrawal, nor a deposit, nor a fee", async () => {
    for (const [what, order, put] of [
      ["a transfer home", (a: Awaited<ReturnType<typeof agent>>) => a.sendHome(100), 900],
      ["a buy", (a: Awaited<ReturnType<typeof agent>>) => a.buy(25), 1_000],
      ["a sale", async (a: Awaited<ReturnType<typeof agent>>) => { a.on.cash += usd(25); a.on.shares = 0n; a.p.wrote(); await a.landed("swap", 25); }, 1_000],
    ] as const) {
      const a = await agent();
      a.on.owner(1_000);
      await a.ticks(2);
      if (what === "a sale") {
        await a.tick({ inside: () => a.buy(25) });
        await a.ticks(2);
      }
      await a.tick({ meanwhile: () => order(a) });
      await a.ticks(4);
      assert.deepEqual(await a.money(), { put, peak: put, fees: [] }, what);
      // And what the owner sends next is seen as it always is.
      a.on.owner(200);
      await a.ticks(3);
      assert.deepEqual(await a.money(), { put: put + 200, peak: put + 200, fees: [] }, `${what}, then a deposit`);
    }
  });

  it("nor when it lands while the check reads the chain", async () => {
    for (const [what, order, put] of [
      ["a buy", (a: Awaited<ReturnType<typeof agent>>) => a.buy(25), 150],
      ["a transfer home", (a: Awaited<ReturnType<typeof agent>>) => a.sendHome(30), 120],
    ] as const) {
      const a = await agent();
      a.on.owner(100);
      await a.ticks(2);
      a.on.owner(50);
      CHAIN.meanwhile = () => order(a);
      await a.tick();
      assert.equal(CHAIN.meanwhile, null, "it landed while the check read the receipts");
      await a.ticks(3);
      assert.equal((await a.money()).put, put, what);
      if (what === "a buy") assert.deepEqual((await a.money()).fees, [], what);
    }
    // And with nothing to book: a purchase whose row is written while the head is asked for.
    const b = await agent();
    b.on.owner(100);
    await b.ticks(3);
    let bought: Promise<void> | null = null;
    await b.tick({ duringLook: () => { bought ??= b.buy(25); } });
    await bought;
    assert.ok(bought, "it landed during the look");
    await b.ticks(3);
    assert.deepEqual(await b.money(), { put: 100, peak: 100, fees: [] });
  });

  it("nor while the agent practises", async () => {
    const a = await agent();
    a.on.owner(1_000);
    await a.ticks(2);
    a.cfg.liveTradingEnabled = false;
    await a.ticks(2);
    a.on.afterCashRead = () => a.sendHome(100);
    await a.ticks(40);
    assert.equal(a.on.afterCashRead, null, "the fixture sent it while the look was under way");
    a.cfg.liveTradingEnabled = true;
    await a.ticks(3);
    assert.deepEqual(await a.money(), { put: 900, peak: 900, fees: [] });
  });

  it("index.ts counts its writes before it reads the money, in both places that look", () => {
    const tick = SRC.slice(SRC.indexOf("  async function tick("));
    const at = tick.indexOf("    const writesAtRead = ledgerWrites;\n    let balances: {");
    assert.ok(at > 0);
    assert.ok(tick.indexOf("readAccountBalances(client, grant.smartAccount)") > at);
    const look = tick.slice(tick.indexOf("const flows = await reconcileFlowsOrRetry("));
    const handed = look.slice(0, look.indexOf(");\n"));
    assert.match(handed, /\n {10}writesAtRead,\n/);
    assert.match(handed, /\n {10}wideLogs: logsAtOwnNode\(client\),\n/);
    assert.match(SRC, /const logsAtOwnNode = \(client: [^)]+\): ReconcileChain\["getLogs"\] => \(a\) =>\s*makeReconcileChain\(createPublicClient\(\{ chain: client\.chain, transport: chainRead\(undefined\) \}\)\)\.getLogs\(a\);/);
  });
});

describe("money its owner moves beside the agent's own trade", () => {
  const receipt = (side: string, cash: number) => ({ fill_side: side, fill_qty_raw: "250000000000000000", fill_cash_usdg: cash, basis_source: "receipt" });
  it("IS BOOKED BY ITS RECEIPT, with both peaks, once, and after a restart as well", async () => {
    for (const hosted of [false, true]) for (const move of [50, -50]) {
      const why = `${hosted ? "hosted" : "self-hosted"}, ${move}`, a = await running(hosted), put = 100 + move;
      await a.tick({ inside: () => a.buy(25, true, receipt("buy", 25)) });
      a.on.owner(move);
      await a.ticks(2);
      assert.deepEqual(await a.money(), { put, peak: put, fees: [] }, why);
      await a.restart();
      await a.ticks(2);
      assert.deepEqual([await a.money(), a.p.accounting.contributionsKnown], [{ put, peak: put, fees: [] }, true], `${why}, restarted`);
    }
  });

  it("beside a payment home too, which is on the books already", async () => {
    const a = await running(false);
    await a.tick({ inside: () => a.sendHome(30) });
    a.on.owner(50);
    await a.ticks(3);
    assert.deepEqual(await a.money(), { put: 120, peak: 120, fees: [] });
  });

  it("when the trade's row is written during the look and the money comes after it", async () => {
    const a = await running(false);
    // Mined before this check reads the cash, and written down while the chain's head is asked for.
    a.on.cash -= usd(25);
    a.on.shares += 25n * 10n ** 16n;
    await store.setBasis(a.on.id, "live", "NVDA", { qtyRaw: a.on.shares, costUsdg: usd(25) });
    let row: Promise<void> | null = null;
    await a.tick({ duringLook: () => { row ??= a.landed("swap", 25, receipt("buy", 25)); } });
    await row;
    a.on.owner(50);
    await a.ticks(3);
    assert.deepEqual(await a.money(), { put: 150, peak: 150, fees: [] });
  });

  it("and all of it when it moved more than once", async () => {
    for (const hosted of [false, true]) for (const moves of [[50, 20], [50, -30], [-20, -30]]) {
      const a = await running(hosted), put = 100 + moves[0]! + moves[1]!;
      await a.tick({ inside: () => a.buy(25, true, receipt("buy", 25)) });
      for (const m of moves) a.on.owner(m);
      await a.ticks(2);
      assert.deepEqual([(await a.money()).put, (await a.money()).fees], [put, []], `${hosted ? "hosted" : "self-hosted"}, ${moves}`);
    }
  });

  it("when the chain answers a look or two later, and until then no fee is taken of it", async () => {
    for (const unheard of [1, 2]) {
      const a = await running(false);
      await a.tick({ inside: () => a.buy(25, true, receipt("buy", 25)) });
      a.on.owner(50);
      for (let n = 0; n < unheard; n++) {
        CHAIN.silent = 9;
        await a.tick();
        assert.deepEqual(await a.money(), { put: 100, peak: 100, fees: [] }, "nothing is said about it yet");
      }
      CHAIN.silent = 0;
      await a.ticks(2);
      assert.deepEqual(await a.money(), { put: 150, peak: 150, fees: [] }, `${unheard} unheard`);
    }
  });

  it("and not where nothing proves it: a trade that cannot say what it cost, or a chain that never answers", async () => {
    for (const how of ["no receipt", "silent"]) {
      const a = await running(false);
      await a.tick({ inside: () => a.buy(25, true, how === "silent" ? receipt("buy", 25) : {}) });
      a.on.owner(-50);
      if (how === "silent") CHAIN.silent = 99;
      assert.equal(await a.ticks(3), "live", "the check ends as it always did, and is not kept waiting for ever");
      CHAIN.silent = 0;
      await a.ticks(2);
      assert.equal((await a.money()).put, 100, how);
    }
  });

  it("index.ts writes no baseline while it doubts and a curve price keeps the peak where it was", () => {
    assert.match(SRC, /await ratchet\.equityRow\(\(\{ flowsHeld \}\) =>\s*addEquity\(agentId, \{[\s\S]{0,700}?\n {8}flowsHeld: flowsHeld \|\| \(!paper && accounting\.contributionsDoubted && curveMarked\.length > 0\),\n/);
  });
});

// ── which account, and what it holds ─────────────────────────────────────────

describe("money its owner takes out while an order of the agent's is still out", () => {
  const LIMIT = 1_000;
  /** Sent, and nobody knows yet what became of it. */
  const out = async (a: Awaited<ReturnType<typeof running>>, kind = "swap") => {
    const hash = tx();
    await store.addTrade({ agent_id: a.on.id, kind, target: "0x0000000000000000000000000000000000000001", amount_usdg: 25, status: "submitted", user_op_hash: hash } as never);
    stamp("trades", "created_at", a.on.id);
    const createdAt = Math.floor(clock / 1000);
    return {
      end: (status: string) => { db.prepare("UPDATE trades SET status = ? WHERE user_op_hash = ?").run(status, hash); },
      /** What the resolver leaves for the next look. */
      lands: (cash: number) => { db.prepare("UPDATE trades SET status = 'landed' WHERE user_op_hash = ?").run(hash); a.p.settled({ userOpHash: hash, createdAt, usdgDelta6: usd(cash) }); },
    };
  };
  const braked = (a: Awaited<ReturnType<typeof running>>) =>
    breakerTripped({ drawdown: drawdownOf({ peakUsdg: a.p.peak(), equityUsdg: a.on.cash + a.on.shares / 10n ** 10n, equityKnown: true, maxDrawdownBps: LIMIT }) });

  it("is out of the peak in the same check, and the brake reads no fall; booked once, however the order ends", async () => {
    for (const hosted of [false, true]) for (const end of ["dropped", "reverted", "lands"]) for (const again of [false, true]) {
      const why = `${hosted ? "hosted" : "self-hosted"}, ${end}${again ? ", restarted" : ""}`, a = await running(hosted), op = await out(a);
      a.on.owner(-40);
      await a.tick();
      assert.deepEqual([await a.money(), braked(a)], [{ put: 60, peak: 60, fees: [] }, false], why);
      if (again) await a.restart();
      await a.ticks(2);
      assert.deepEqual([await a.money(), braked(a)], [{ put: 60, peak: 60, fees: [] }, false], `${why}, still out`);
      if (end === "lands") { a.on.cash -= usd(25); a.on.shares += 25n * 10n ** 16n; await store.setBasis(a.on.id, "live", "NVDA", { qtyRaw: a.on.shares, costUsdg: usd(25) }); op.lands(-25); } else op.end(end);
      await a.ticks(2);
      assert.deepEqual([await a.money(), a.p.accounting.contributionsKnown, a.unreceipted()], [{ put: 60, peak: 60, fees: [] }, true, 1], `${why}, over: only the opening balance has no receipt`);
    }
  });

  it("taken out while no worker ran: the first check books it, although the order is still out, and the brake reads no fall", async () => {
    for (const hosted of [false, true]) for (const end of ["dropped", "lands"]) for (const again of [false, true]) {
      const why = `${hosted ? "hosted" : "self-hosted"}, ${end}${again ? ", restarted twice" : ""}`, a = await running(hosted), op = await out(a);
      await a.stopped(1 / 24, -40);
      await a.restart();
      await a.tick();
      assert.deepEqual([await a.money(), braked(a)], [{ put: 60, peak: 60, fees: [] }, false], why);
      if (again) await a.restart();
      await a.ticks(2);
      assert.deepEqual([await a.money(), braked(a)], [{ put: 60, peak: 60, fees: [] }, false], `${why}, still out`);
      if (end === "lands") { a.on.cash -= usd(25); a.on.shares += 25n * 10n ** 16n; await store.setBasis(a.on.id, "live", "NVDA", { qtyRaw: a.on.shares, costUsdg: usd(25) }); op.lands(-25); } else op.end(end);
      await a.ticks(2);
      assert.deepEqual([await a.money(), a.p.accounting.contributionsKnown], [{ put: 60, peak: 60, fees: [] }, true], `${why}, over`);
    }
  });

  it("a chain that does not answer over many checks costs the first look nothing: it is booked as soon as it says", async () => {
    for (const hosted of [false, true]) {
      const a = await running(hosted), op = await out(a);
      await a.stopped(1 / 24, -40);
      await a.restart();
      CHAIN.silent = 99;
      await a.ticks(8);
      assert.deepEqual(await a.money(), { put: 100, peak: 100, fees: [] });
      CHAIN.silent = 0;
      op.end("dropped");
      await a.ticks(2);
      assert.deepEqual([await a.money(), a.p.accounting.contributionsKnown], [{ put: 60, peak: 60, fees: [] }, true], hosted ? "hosted" : "self-hosted");
    }
  });

  it("a second part and a deposit after it are each on the books once", async () => {
    const a = await running(false), op = await out(a);
    a.on.owner(-40);
    await a.tick();
    a.on.owner(-10);
    await a.tick();
    assert.equal(a.p.peak(), usd(50));
    a.on.owner(30);
    await a.tick();
    assert.equal((await a.money()).fees.length, 0);
    op.end("dropped");
    await a.ticks(2);
    assert.deepEqual(await a.money(), { put: 80, peak: 80, fees: [] });
  });

  it("a real loss beside it still trips the brake", async () => {
    const a = await running(false);
    await a.tick({ inside: () => a.buy(50) });
    await a.tick();
    await out(a);
    a.on.owner(-40);
    a.price(50);
    await a.tick();
    assert.equal(a.p.peak(), usd(60));
    const worth = a.on.cash + usd(25);
    assert.equal(breakerTripped({ drawdown: drawdownOf({ peakUsdg: a.p.peak(), equityUsdg: worth, equityKnown: true, maxDrawdownBps: LIMIT }) }), true);
  });

  it("a payment home of the agent's own that is still out is left to whoever settles it", async () => {
    const a = await running(false);
    await out(a, "transfer");
    a.on.owner(-40);
    await a.tick();
    assert.deepEqual(await a.money(), { put: 100, peak: 100, fees: [] });
  });

  it("a chain that does not say books nothing, and is asked again", async () => {
    const a = await running(false);
    await out(a);
    a.on.owner(-40);
    CHAIN.silent = 9;
    await a.tick();
    assert.deepEqual(await a.money(), { put: 100, peak: 100, fees: [] });
    CHAIN.silent = 0;
    await a.tick();
    assert.deepEqual(await a.money(), { put: 60, peak: 60, fees: [] });
  });
});

describe("an install signed over to another account", () => {
  it("the second account's cash is not compared with the first one's", async () => {
    for (const left of [0, 100]) {
      const second = account();
      const before = await agent({ on: second });
      second.owner(300);
      await before.ticks(2);
      const a = await agent();
      a.on.owner(100);
      await a.ticks(2);
      if (left === 0) a.on.owner(-100);
      await a.ticks(2);
      await a.signFor(second);
      assert.equal(await a.ticks(5), "live");
      assert.deepEqual(await a.money(), { put: 300, peak: 300, fees: [] }, `the first one was left with ${left}`);
    }
  });

  it("a permission renewed on the same account keeps its books", async () => {
    const a = await agent();
    a.on.owner(100);
    await a.ticks(2);
    a.on.owner(50);
    a.p.openBooksFor(a.on.id.toUpperCase().replace("0X", "0x"));
    assert.equal(a.p.lastCash(), usd(100));
    await a.ticks(1);
    assert.equal((await a.money()).put, 150);
  });

  it("index.ts opens them as it arms, before anything of the account's own is read", () => {
    assert.match(SRC, /\n    openBooksFor\(grant\.smartAccount\);\n    await restoreAnchoredHighWaterMark\(agentId\);\n/);
  });
});

describe("what an account with no cash holds", () => {
  it("shares the ledger has no cost for are still looked after when the process starts again", async () => {
    const a = await agent();
    a.on.owner(100);
    await a.ticks(2);
    await a.tick({ inside: () => a.buy(100, false) });
    await a.ticks(3);
    await a.restart();
    assert.equal(await a.ticks(20), "live");
  });

  it("holdings that cannot be read are not nothing", async () => {
    const a = await agent();
    a.on.owner(100);
    await a.ticks(2);
    await a.tick({ inside: () => a.buy(100, false) });
    for (const silent of ["down", "sharesUnread"] as const) {
      await a.restart();
      a.on[silent] = true;
      assert.equal(await a.tick(), "live", silent);
      a.on[silent] = false;
    }
  });

  it("a fraction of a cent in the savings vault is not a holding", async () => {
    for (const [vault, rail] of [[0.009, "paper"], [0.01, "live"]] as const) {
      const a = await agent();
      a.on.owner(100);
      await a.ticks(2);
      a.on.owner(-100);
      a.on.vault = usd(vault);
      await a.ticks(2);
      assert.equal(await a.ticks(2), rail, `${vault} USDG`);
      await a.restart();
      assert.equal(await a.tick(), rail, `${vault} USDG, started again`);
    }
  });
});
