/**
 * A TRADE THAT IS SETTLED AFTER THE FACT, over index.ts's own statements and the
 * real store: the worker was killed after the broadcast, or lost the receipt,
 * and the next one finds the outcome on the chain.
 *
 * The statements are closures inside main(), so their text is cut out of
 * index.ts here, as real-books.integration.test.ts does. What went wrong: the
 * settled row had lost its legs, its decision and its order, had no fill and no
 * cost, so a buy was not in the day's count and a sale was in the day's spend.
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";
import { encodeAbiParameters, type Hex } from "viem";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-settled-late-"));
process.env.MERRYMEN_HOME = HOME;
const store = await import("./store");
const { homePaths } = await import("./home");
const { CASH, ENTRYPOINT, STOCK_TOKENS } = await import("../../packages/core/src/index");
const { trencherSymbol } = await import("./decision-funnel");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = readFileSync(path.join(HERE, "index.ts"), "utf8");
function cut(start: string, end = "\n  };\n"): string {
  const at = SRC.indexOf(start);
  assert.ok(at >= 0, `index.ts still has: ${start}`);
  assert.equal(SRC.indexOf(start, at + 1), -1, `only once: ${start}`);
  const stop = SRC.indexOf(end, at);
  assert.ok(stop > at, `and after it: ${end}`);
  return SRC.slice(at, stop + end.length);
}
const from = (rel: string) => JSON.stringify(pathToFileURL(path.resolve(HERE, rel)).href);

writeFileSync(path.join(HOME, "lifted.mts"), `
import { erc20Abi } from ${JSON.stringify(import.meta.resolve("viem"))};
import { CASH, STOCK_TOKENS } from ${from("../../packages/core/src/index.ts")};
import { applyFill } from ${from("./basis.ts")};
import { strandedBasisSymbols } from ${from("./custody.ts")};
import { buysOntoDust } from ${from("./strategies/trencher.ts")};
import { trencherSymbol } from ${from("./decision-funnel.ts")};
import { isEnergyRow } from ${from("./energy-settle.ts")};
import { tradeFeeUsdg } from ${from("./fees.ts")};
import { settlementDelta, STRANDED_RESOLVE_WINDOW_SEC } from ${from("./flow-inference.ts")};
import { DROP_PROOF_CONFIRMATIONS, findDroppedOps, findOrphanOps, resolveSubmittedOps } from ${from("./inflight-reconcile.ts")};
import { gasFields, settleKeyInstall } from ${from("./key-install-accounting.ts")};
import { KEY_INSTALL_KIND } from ${from("./telegram/trade-rows.ts")};
import { settleLateFill } from ${from("./settled-late.ts")};
import {
  addTrade as reallyAddTrade, basisSymbols, clearTrenchEntry, getAgentEpoch, getBasis, listOpHashes, listSubmittedOps, openBasisQty, opsSignedWithNonce, setBasis, setTrenchEntry,
} from ${from("./store.ts")};
const usdgNum = (n) => Number(n) / 1e6;
const fmt = (n) => (Number(n) / 1e6).toFixed(2);
const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
const errorText = (e) => (e instanceof Error ? e.message : String(e));
export function worker(o) {
  const events = [], posts = [], told = [], log = [];
  const console = { log: (s) => log.push(s), warn: (s) => log.push(s), error: (s) => log.push(s) };
  const addEvent = async (_id, level, text) => { events.push({ level, text }); };
  const addTrade = async (row) => (o.ledgerDown() ? false : reallyAddTrade(row));
  const cfg = { strategy: "trencher", tradeFeeBps: 30 };
  const watchTokens = [], lastLiquidityUsd = new Map();
  let askedAnew = 0; const vaultMemory = { forget: () => { askedAnew++; } };
  const BLOCKS_PER_SEC = 10n, active = { executor: {}, agentId: o.id, grant: { smartAccount: o.id, chainId: 4663 }, client: o.client };
  const bookAddresses = () => [o.id, o.vault];
  const grantTrencher = () => ({ vault: o.vault });
  const maybePost = async (id, status) => { posts.push([id, status]); };
  const tgNoteTradeRow = (_i, id, status) => { told.push([id, status]); };
  const fomoChild = { noteTradeRow: () => {} };
  const shadowEnabledFor = () => false, ownerOperationsNotice = () => null;
  const recoveredGasUsdg = async () => 0.01;
  const makeReconcileChain = (client) => client.chain;
  const settlementsQueued = new Set(), settlementQueue = [], opsInHand = new Set();
  let capitalPeakDirty = false, intentChain = Promise.resolve();
${cut("  function symbolOfToken(", "\n  }\n")}
${cut("  async function bookFill(", "\n  }\n")}
${cut("  const floorsOwed = new Set<string>();", "\n")}
${cut("  const lateFill = (")}
${cut("  const lateFillLocked = async (")}
${cut("  const resolveStrandedOps = async (")}
${cut("  const reconcileInFlightAtArm = async (")}
${cut("  let lastStrandedAt = 0;", "\n      strandedInFlight = false;\n    }\n  }\n")}
  /** What a look does with a cost whose coin is gone, and with a floor that is owed. */
  const booksAfterLook = async (positions, symbol, address) => {
    const agentId = o.id, watchTokens = [{ symbol, address }], stamped = [];
    const none = [], unpricedByDesign = none, missingPrice = none, unreadPositions = none, classBook = { symbols: none, ok: true }, beside = { tokens: [] };
    const stampFloorFor = async (_id, _mode, name) => { stamped.push(name); };
${cut("      for (const symbol of floorsOwed) {", "position is flat on-chain`);\n      }\n")}
    return stamped;
  };
  return {
    events, posts, told, log, floorsOwed, booksAfterLook, askedAnew: () => askedAnew,
    look: () => runStrandedResolve(o.id), lost: () => { lastStrandedAt = 0; },
    resolve: (blocks = 1_000n) => resolveStrandedOps(o.id, o.client.chain, o.id, blocks),
    arm: () => reconcileInFlightAtArm(o.id, o.client, o.id, { custody: [o.vault], chainId: 4663 }),
  };
}
`);
const { worker } = (await import(pathToFileURL(path.join(HOME, "lifted.mts")).href)) as { worker: (o: Record<string, unknown>) => any };

const USDG = CASH.USDG as string;
const NVDA = STOCK_TOKENS.find((t) => t.symbol === "NVDA")!.address as string;
const COIN = "0x5fc5cc58f8c8cad60a02e55a33f97b63c0bbdf42";
const NAME = trencherSymbol(COIN);
const POOL = `0x${"9".repeat(40)}`;
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const OP_EVENT = "0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f";
const topic = (a: string) => `0x${a.toLowerCase().slice(2).padStart(64, "0")}` as Hex;
const word = (n: bigint) => `0x${n.toString(16).padStart(64, "0")}` as Hex;
const units = (n: number) => BigInt(Math.round(n * 1e6)) * 10n ** 12n;
const usd = (n: number) => BigInt(Math.round(n * 1e6));

const db = new DatabaseSync(homePaths.db());
after(() => {
  db.close();
  store.closeStoreForTest();
  rmSync(HOME, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

let made = 0;
/** One agent with a vault, and the chain it trades on. */
async function agent() {
  const id = `0x${(++made).toString(16).padStart(40, "a")}`;
  const vault = `0x${made.toString(16).padStart(40, "c")}`;
  await store.ensureAgent({
    smartAccount: id, owner: `0x${"f".repeat(40)}`, sessionKeyAddress: `0x${"e".repeat(40)}`, chainId: 4663,
    caps: { perTradeUsdg: 25, dailyUsdg: 100, expiryDays: 14, maxDrawdownPct: 10, maxOpsPerDay: 24 }, grantedAt: 1_780_000_000, expiresAt: 2_000_000_000,
  } as never);
  const chain = {
    head: 10_000_000n, secPerBlock: 0.128, widest: 10_000_000n, asked: [] as bigint[],
    held: 0n, unread: false, noReceipt: false, ledgerDown: false, slow: false,
    ops: [] as { hash: string; tx: string; block: bigint; success: boolean; logs: { address: string; topics: Hex[]; data: Hex }[] }[],
  };
  const moved = (token: string, a: string, b: string, n: bigint) => ({ address: token, topics: [TRANSFER as Hex, topic(a), topic(b)], data: word(n) });
  /** A trade that landed: coins into the vault or out of it, dollars at the account. */
  const land = (side: "buy" | "sell", qty: number, cash: number, o: { ago?: bigint; token?: string; fails?: boolean } = {}) => {
    const n = chain.ops.length + 1;
    const hash = `0x${(made * 1000 + n).toString(16).padStart(64, "0")}`;
    const token = o.token ?? COIN;
    const at = token === COIN ? vault : id;
    chain.ops.push({
      hash, tx: `0x${(made * 1000 + n).toString(16).padStart(64, "d")}`, block: chain.head - (o.ago ?? 100n), success: !o.fails,
      logs: o.fails ? [] : side === "buy"
        ? [moved(USDG, id, POOL, usd(cash)), moved(token, POOL, at, units(qty))]
        : [moved(token, at, POOL, units(qty)), moved(USDG, POOL, id, usd(cash))],
    });
    if (!o.fails && token === COIN) chain.held += side === "buy" ? units(qty) : -units(qty);
    return hash;
  };
  const reconcile = {
    async getBlockNumber() { return chain.head; },
    async getLogs(a: { address: string; fromBlock: bigint; toBlock: bigint; topics: (string | null)[] }) {
      const span = a.toBlock - a.fromBlock + 1n;
      chain.asked.push(span);
      if (chain.slow && span > 10_000n) throw new Error("the node has no answer");
      if (span > chain.widest) throw new Error(`query spans ${span} blocks, only ${chain.widest} are allowed: narrow the block range`);
      assert.equal(a.address.toLowerCase(), (ENTRYPOINT.v07 as string).toLowerCase());
      return chain.ops.filter((o) => o.block >= a.fromBlock && o.block <= a.toBlock && (!a.topics[1] || a.topics[1] === o.hash)).map((o) => ({
        topics: [OP_EVENT, o.hash, topic(id), topic(`0x${"0".repeat(40)}`)] as Hex[],
        // A session key's nonce: mode 0x00, validator type 0x02 (permission).
        data: encodeAbiParameters([{ type: "uint256" }, { type: "bool" }, { type: "uint256" }, { type: "uint256" }], [0x0002n << 240n, o.success, 10n ** 15n, 900_000n]),
        transactionHash: o.tx as Hex, blockNumber: `0x${o.block.toString(16)}` as Hex,
      }));
    },
    async getReceiptLogs(tx: string) { return chain.noReceipt ? null : chain.ops.find((o) => o.tx === tx)?.logs ?? null; },
    async getBlockTime() { return Math.floor(Date.now() / 1000) - 600; },
  };
  const client = {
    chain: reconcile,
    async getBlockNumber() { return chain.head; },
    async getBlock({ blockNumber }: { blockNumber: bigint }) { return { timestamp: BigInt(Math.round(1_790_000_000 + Number(blockNumber) * chain.secPerBlock)) }; },
    async readContract(c: { address: string; functionName: string; args?: string[] }) {
      if (c.functionName === "decimals") return 18;
      if (chain.unread) throw new Error("429");
      return c.address.toLowerCase() === COIN && c.args![0] === vault ? chain.held : 0n;
    },
  };
  const start = () => worker({ id, vault, client, ledgerDown: () => chain.ledgerDown });
  /** What the executor's hook writes before the broadcast. */
  const submit = (hash: string, side: "buy" | "sell", amount: number, o: { decision?: string; quote?: bigint; token?: string } = {}) => store.addTrade({
    agent_id: id, kind: "swap", target: vault, status: "submitted", user_op_hash: hash, amount_usdg: amount,
    ...(side === "buy" ? { sell_token: USDG, buy_token: o.token ?? COIN } : { sell_token: o.token ?? COIN, buy_token: USDG }),
    ...(o.decision ? { decision_id: o.decision } : {}), order_id: `order-${hash.slice(-4)}`,
    ...(o.quote ? { sim_quote_out: o.quote.toString(), sim_min_out: "1", sim_fee_tier: 10000, sim_gas: "77" } : {}),
  } as never);
  const row = (hash: string) => db.prepare("SELECT * FROM trades WHERE agent_id = ? AND user_op_hash = ?").all(id, hash) as Record<string, unknown>[];
  return { id, vault, chain, land, start, submit, row, basis: () => store.getBasis(id, "live", NAME), trench: () => store.getTrenchEntry(id, "live", NAME) };
}

describe("a lost buy", () => {
  it("ends in the row an ordinary one ends in, with its cost and its clock, and the day counts it once", async () => {
    const a = await agent();
    const hash = a.land("buy", 1_000, 9.5);
    await a.submit(hash, "buy", 10, { decision: "dec-1", quote: units(1_010) });
    db.prepare("UPDATE trades SET created_at = created_at - 500 WHERE agent_id = ?").run(a.id);
    const w = a.start();
    await w.resolve();
    const [r, ...more] = a.row(hash);
    assert.equal(more.length, 0);
    const want = {
      status: "landed", kind: "swap", target: a.vault, sell_token: USDG, buy_token: COIN, decision_id: "dec-1", order_id: `order-${hash.slice(-4)}`,
      amount_usdg: 9.5, fill_side: "buy", fill_qty_raw: units(1_000).toString(), fill_cash_usdg: 9.5, fill_price_usd: 0.0095,
      fill_slippage_bps: 99, basis_source: "receipt", trade_fee_usdg: 0.03, gas_usdg: 0.01, gas_units: "900000",
      sim_quote_out: units(1_010).toString(), sim_min_out: "1", sim_fee_tier: 10000, sim_gas: "77",
    };
    for (const [k, v] of Object.entries(want)) assert.equal(String(r![k]), String(v), k);
    assert.deepEqual(await a.basis(), { qtyRaw: units(1_000), costUsdg: usd(9.5) });
    assert.equal((await a.trench())?.entrySec, r!.created_at, "sold by the clock it was bought by");
    assert.equal(await store.getOwnBuysToday(a.id, "live", USDG), 1);
    assert.equal(await store.getSpentTodayUsdg(a.id, "live", USDG), 9.5);
    assert.deepEqual(w.posts, [["dec-1", "landed"]]);
    assert.deepEqual(w.told, [["dec-1", "landed"]]);
    assert.deepEqual([...w.floorsOwed], [NAME], "its floor is graded at the next look");
    assert.equal(w.askedAnew(), 1, "the vault is asked anew what the coin cost");
    await w.resolve();
    assert.equal((await a.basis()).costUsdg, usd(9.5), "and nothing is booked again");
  });

  it("killed between the cost and the row, the next worker books no second cost", async () => {
    const a = await agent();
    const hash = a.land("buy", 1_000, 10);
    await a.submit(hash, "buy", 10);
    a.chain.ledgerDown = true;
    await a.start().resolve();
    assert.equal(a.row(hash)[0]!.status, "submitted");
    assert.equal((await a.basis()).qtyRaw, units(1_000));
    a.chain.ledgerDown = false;
    await a.start().arm();
    assert.equal(a.row(hash)[0]!.status, "landed");
    assert.equal(a.row(hash)[0]!.fill_side, "buy");
    assert.deepEqual(await a.basis(), { qtyRaw: units(1_000), costUsdg: usd(10) });
  });

  it("adds to what is held already, and is not taken for that", async () => {
    const a = await agent();
    for (const n of [1, 2]) {
      const hash = a.land("buy", 1_000 * n, 10);
      await a.submit(hash, "buy", 10);
      await a.start().resolve();
    }
    assert.deepEqual(await a.basis(), { qtyRaw: units(3_000), costUsdg: usd(20) });
  });

  it("a wallet or a receipt that cannot be read settles nothing, and the sweep leaves it alone too", async () => {
    const a = await agent();
    const hash = a.land("buy", 1_000, 10);
    await a.submit(hash, "buy", 10, { decision: "dec-2" });
    for (const what of ["unread", "noReceipt"] as const) {
      a.chain[what] = true;
      await a.start().arm();
      assert.equal(a.row(hash).length, 1);
      assert.equal(a.row(hash)[0]!.status, "submitted", what);
      assert.equal((await a.basis()).qtyRaw, 0n);
      a.chain[what] = false;
    }
    assert.equal(await store.getSpentTodayUsdg(a.id, "live", USDG), 10, "it counts meanwhile");
    await a.start().arm();
    assert.equal(a.row(hash)[0]!.decision_id, "dec-2");
    assert.equal(a.row(hash)[0]!.fill_side, "buy");
  });

  it("a coin that has left the wallet since gets its row and no cost", async () => {
    const a = await agent();
    const hash = a.land("buy", 1_000, 10);
    await a.submit(hash, "buy", 10);
    a.chain.held = 0n;
    const w = a.start();
    await w.resolve();
    assert.equal(a.row(hash)[0]!.fill_side, "buy");
    assert.equal((await a.basis()).qtyRaw, 0n);
    assert.equal(await a.trench(), null);
    assert.equal(w.floorsOwed.size, 0);
  });

  it("one the chain threw back keeps its legs and books nothing", async () => {
    const a = await agent();
    const hash = a.land("buy", 1_000, 10, { fails: true });
    await a.submit(hash, "buy", 10, { decision: "dec-3" });
    await a.start().resolve();
    const [r] = a.row(hash);
    assert.deepEqual([r!.status, r!.buy_token, r!.decision_id, r!.fill_side], ["reverted", COIN, "dec-3", null]);
    assert.equal(await store.getSpentTodayUsdg(a.id, "live", USDG), 0);
    assert.equal((await a.basis()).qtyRaw, 0n);
  });
});

describe("a lost sale", () => {
  it("is a sale: it has its result, it is not spend and not a buy, and the position is closed", async () => {
    const a = await agent();
    const bought = a.land("buy", 1_000, 10);
    await a.submit(bought, "buy", 10);
    await a.start().resolve();
    const sold = a.land("sell", 1_000, 13);
    await a.submit(sold, "sell", 12.5, { decision: "dec-4" });
    await a.start().resolve();
    const [r] = a.row(sold);
    assert.deepEqual([r!.status, r!.sell_token, r!.buy_token, r!.fill_side, r!.fill_cash_usdg, r!.realized_pnl_usdg, r!.decision_id],
      ["landed", COIN, USDG, "sell", 13, 3, "dec-4"]);
    assert.equal((await a.basis()).qtyRaw, 0n);
    assert.equal(await a.trench(), null);
    assert.equal(await store.getOwnBuysToday(a.id, "live", USDG), 1, "the buy, and not the sale");
    assert.equal(await store.getSpentTodayUsdg(a.id, "live", USDG), 10);
  });

  it("half a position, killed between the cost and the row: the cost comes out once", async () => {
    const a = await agent();
    const bought = a.land("buy", 1_000, 10);
    await a.submit(bought, "buy", 10);
    await a.start().resolve();
    const sold = a.land("sell", 500, 7);
    await a.submit(sold, "sell", 7);
    a.chain.ledgerDown = true;
    await a.start().resolve();
    a.chain.ledgerDown = false;
    await a.start().arm();
    assert.equal(a.row(sold)[0]!.fill_side, "sell");
    assert.deepEqual(await a.basis(), { qtyRaw: units(500), costUsdg: usd(5) });
  });
});

describe("between the loss and the answer", () => {
  it("every look asks while it is fresh, and no longer once it is settled", async () => {
    const a = await agent();
    const hash = a.land("buy", 1_000, 10);
    await a.submit(hash, "buy", 10);
    const w = a.start();
    a.chain.noReceipt = true;
    for (let look = 1; look <= 3; look++) {
      await w.look();
      assert.equal(a.chain.asked.length, look);
    }
    a.chain.noReceipt = false;
    await w.look();
    assert.equal(a.row(hash)[0]!.status, "landed");
    await w.look();
    assert.equal(a.chain.asked.length, 4);
  });

  it("an old one that stays unread is asked every five minutes, as before", async () => {
    const a = await agent();
    const hash = a.land("buy", 1_000, 10);
    await a.submit(hash, "buy", 10);
    db.prepare("UPDATE trades SET created_at = created_at - 3600 WHERE agent_id = ?").run(a.id);
    a.chain.noReceipt = true;
    const w = a.start();
    await w.look();
    await w.look();
    assert.equal(a.chain.asked.length, 1);
  });

  it("the cost of a coin whose sale is not written yet is kept for it, and closed when no sale is out", async () => {
    const a = await agent();
    const bought = a.land("buy", 1_000, 10);
    await a.submit(bought, "buy", 10);
    const w = a.start();
    await w.look();
    assert.deepEqual(await w.booksAfterLook([{ symbol: NAME }], NAME, COIN), [NAME], "its floor is graded once");
    assert.deepEqual(await w.booksAfterLook([{ symbol: NAME }], NAME, COIN), []);
    const sold = a.land("sell", 1_000, 13);
    await a.submit(sold, "sell", 13);
    await w.booksAfterLook([], NAME, COIN);
    assert.equal((await a.basis()).costUsdg, usd(10));
    w.lost();
    await w.look();
    assert.equal(a.row(sold)[0]!.realized_pnl_usdg, 3);
    await store.setBasis(a.id, "live", NAME, { qtyRaw: 5n, costUsdg: 5n });
    await w.booksAfterLook([], NAME, COIN);
    assert.equal((await a.basis()).qtyRaw, 0n);
  });
});

describe("an operation nobody wrote down", () => {
  it("is found as far back as the day counts, in one question, and booked like a trade", async () => {
    const a = await agent();
    const hash = a.land("buy", 1_000, 10, { ago: BigInt(Math.floor((23 * 3600) / 0.128)) });
    const w = a.start();
    await w.arm();
    const [r] = a.row(hash);
    assert.deepEqual([r!.status, r!.sell_token, r!.buy_token, r!.fill_side], ["landed", USDG, COIN, "buy"]);
    assert.equal(a.chain.asked.length, 1);
    assert.equal(await store.getSpentTodayUsdg(a.id, "live", USDG), 10);
    assert.equal((await a.basis()).costUsdg, usd(10));
    assert.ok(await a.trench());
    assert.doesNotMatch(w.log.join("\n"), /clamping|outside today's cap/);
  });

  it("a node that takes less is asked in steps it takes", async () => {
    const a = await agent();
    a.chain.widest = 50_000n;
    const hash = a.land("buy", 1_000, 10, { ago: BigInt(Math.floor((23 * 3600) / 0.128)) });
    await a.start().arm();
    assert.equal(a.row(hash).length, 1);
    assert.ok(a.chain.asked.length < 30, String(a.chain.asked.length));
  });

  it("and one that fails on a whole day without saying why is asked in plain steps", async () => {
    const a = await agent();
    a.chain.slow = true;
    const hash = a.land("buy", 1_000, 10, { ago: BigInt(Math.floor((23 * 3600) / 0.128)) });
    await a.start().arm();
    assert.equal(a.row(hash)[0]?.fill_side, "buy");
  });

  it("whose coins cannot be read still counts against the day, without a cost", async () => {
    const a = await agent();
    const hash = a.land("buy", 1_000, 10);
    a.chain.unread = true;
    await a.start().arm();
    assert.equal(a.row(hash)[0]!.amount_usdg, 10);
    assert.equal(await store.getSpentTodayUsdg(a.id, "live", USDG), 10);
    assert.equal((await a.basis()).qtyRaw, 0n);
  });

  it("a stock bought into the account itself is booked under its own name", async () => {
    const a = await agent();
    const hash = a.land("buy", 1, 100, { token: NVDA });
    const w = a.start();
    await w.arm();
    assert.equal(a.row(hash)[0]!.fill_symbol, "NVDA");
  });
});
