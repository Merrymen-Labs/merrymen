/**
 * FROM A COIN ONLY OUR OWN FINDER KNOWS TO A PRETEND BUY IN THE BOOK. The real worker in a process of its own, a chain and a
 * model of this file, and an outside world that answers 403 to every question. Then the price falls by 12% at once, which the
 * mean of a quarter of an hour does not show yet, and the coin is sold for that. The same again without the finder: no buy.
 *
 * The worker's clock runs faster than ours, so its rounds and waits are the real ones and the test is short.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { decodeFunctionData, encodeFunctionResult, erc20Abi, keccak256, multicall3Abi, parseAbi, toFunctionSelector, toHex, type Abi, type AbiFunction, type Address, type Hex } from "viem";
import type { CoinNow } from "../../packages/core/src/coins";
import { TRENCHER_FACTORY_ABI, UNISWAP } from "../../packages/core/src/index";
import { CHAINS } from "../../packages/core/src/ids";
import { CASH } from "../../packages/core/src/tokens";
import { signerGrant, TRENCHER_FACTORY, TRENCHER_VAULT } from "../../web/src/lib/canonical-wall-fixture";
import { writeFileAtomicSync } from "./atomic-write";
import { COIN_FILE, type CoinFile } from "./coin-file";
import { ReviewFiles } from "./coin-review-file";
import type { Db } from "./db";

const FAST = 8, ROOT = path.resolve(import.meta.dirname, "../.."), T0 = Date.now(), made = () => T0 + (Date.now() - T0) * FAST, sec = () => Math.floor(made() / 1_000);
const COIN = `0x${"1c".repeat(20)}` as Address, POOL = `0x${"5a".repeat(20)}` as Address, ACCOUNT = "0x00000000000000000000000000000000c11d0007" as Address, CODE = "0x60006000fd" as Hex;
const FEE = 3_000, PRICE = 0.01, TICK = Math.round(Math.log(PRICE * 1e-12) / Math.log(1.0001)), LIQUIDITY = 10n ** 18n;
/** What a coin costs now, in hundredths of PRICE. */
let now100 = 100n;

/** Goes into the worker before anything else: its faster clock, and nothing of the outside but a 403. */
const DOOR = `
const real = Date, now = Date.now.bind(Date), fast = ${FAST}, t0 = ${T0}, made = () => Math.floor(t0 + (now() - t0) * fast);
globalThis.Date = class extends real { constructor(...a) { a.length ? super(...a) : super(made()); } static now() { return made(); } };
for (const k of ["setTimeout", "setInterval"]) { const was = globalThis[k]; globalThis[k] = Object.assign((f, ms, ...a) => was(f, (ms ?? 0) / fast, ...a), was); }
const { appendFileSync } = await import("node:fs"), native = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname === "127.0.0.1") return native(input, init);
  appendFileSync(process.env.ASKED_OUTSIDE, url.hostname + url.pathname + "\\n");
  return new Response("{}", { status: 403, headers: { "content-type": "application/json" } });
};
`;

const POOL_ABI = parseAbi(["function slot0() view returns (uint160,int24,uint16,uint16,uint16,uint8,bool)", "function observe(uint32[]) view returns (int56[],uint160[])", "function token0() view returns (address)", "function token1() view returns (address)",
  "function fee() view returns (uint24)", "function liquidity() view returns (uint128)", "function tickSpacing() view returns (int24)", "function tickBitmap(int16) view returns (uint256)"]);
const FACTORY_ABI = parseAbi(["function getPool(address,address,uint24) view returns (address)"]);
const QUOTER_ABI = parseAbi(["function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns (uint256,uint160,uint32,uint256)"]);
const same = (a: unknown, b: string) => String(a).toLowerCase() === b.toLowerCase();
/** What each contract here answers. Whatever is not in it reverts, as it does where nothing stands. */
const contracts: Record<string, [Abi, Record<string, (args: readonly unknown[]) => unknown>]> = {
  [POOL]: [POOL_ABI, { slot0: () => [BigInt(Math.sqrt((PRICE * Number(now100) / 100) * 1e-12) * 2 ** 96), TICK, 0, 100, 100, 0, true], token0: () => COIN, token1: () => CASH.USDG, fee: () => FEE, liquidity: () => LIQUIDITY, tickSpacing: () => 60, tickBitmap: () => 0n,
    observe: ([ago]) => [(ago as number[]).map((s) => BigInt(-s * TICK)), (ago as number[]).map(() => 0n)] }],
  [COIN]: [erc20Abi, { name: () => "Lantern", symbol: () => "LANTERN", decimals: () => 18, totalSupply: () => 10n ** 26n, balanceOf: ([who]) => (same(who, POOL) ? 10n ** 25n : 0n), allowance: () => 0n }],
  [CASH.USDG.toLowerCase()]: [erc20Abi, { symbol: () => "USDG", decimals: () => 6, balanceOf: ([who]) => (same(who, POOL) ? 100_000_000_000n : 0n), allowance: () => 0n }],
  [CASH.WETH.toLowerCase()]: [erc20Abi, { symbol: () => "WETH", decimals: () => 18, balanceOf: () => 0n, allowance: () => 0n }],
  [UNISWAP.v3Factory.toLowerCase()]: [FACTORY_ABI, { getPool: ([a, b, fee]) => ((same(a, COIN) && same(b, CASH.USDG)) || (same(b, COIN) && same(a, CASH.USDG))) && Number(fee) === FEE ? POOL : `0x${"0".repeat(40)}` }],
  [UNISWAP.v3QuoterV2.toLowerCase()]: [QUOTER_ABI, { quoteExactInputSingle: ([q]) => { const { tokenIn, amountIn, fee } = q as { tokenIn: string; amountIn: bigint; fee: number }; if (fee !== FEE) throw new Error("no pool"); return [same(tokenIn, COIN) ? (amountIn * 997n * now100) / 10n ** 19n : (amountIn * 997n * 10n ** 13n) / now100, 1n, 0, 0n]; } }],
  [TRENCHER_FACTORY]: [TRENCHER_FACTORY_ABI, { cash: () => CASH.USDG, bridge: () => CASH.WETH, router: () => UNISWAP.swapRouter02, poolFactory: () => UNISWAP.v3Factory, vaultFor: () => TRENCHER_VAULT }],
};
/** The shares an agent looks at whatever it hunts: a hundred dollars each, and nobody holds any. */
const SHARES = parseAbi(["function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)", "function uiMultiplier() view returns (uint256)", "function tokenPaused() view returns (bool)", "function balanceOf(address) view returns (uint256)", "function decimals() view returns (uint8)"]);
const share: Record<string, (args: readonly unknown[]) => unknown> = { latestRoundData: () => [1n, 10_000_000_000n, BigInt(sec()), BigInt(sec()), 1n], uiMultiplier: () => 10n ** 18n, tokenPaused: () => false, balanceOf: () => 0n, decimals: () => 8 };
function call(to: string, data: Hex): Hex {
  const [abi, says] = contracts[to.toLowerCase()] ?? [SHARES, share], fn = abi.find((x): x is AbiFunction => x.type === "function" && toFunctionSelector(x) === data.slice(0, 10));
  if (!fn || !says[fn.name]) throw new Error("execution reverted");
  return encodeFunctionResult({ abi: [fn], functionName: fn.name, result: says[fn.name]!(decodeFunctionData({ abi: [fn], data }).args ?? []) as never });
}
function chain(method: string, params: unknown[]): unknown {
  if (method === "eth_chainId") return toHex(4663);
  const head = toHex(9_000_000 + sec() - Math.floor(T0 / 1_000));
  if (method === "eth_blockNumber") return head;
  if (method === "eth_getBlockByNumber") return { number: head, timestamp: toHex(sec()), hash: `0x${"0".repeat(64)}`, parentHash: `0x${"0".repeat(64)}`, transactions: [], uncles: [], gasLimit: "0x1c9c380", gasUsed: "0x0", baseFeePerGas: toHex(10_000_000), difficulty: "0x0", extraData: "0x", miner: `0x${"0".repeat(40)}`, nonce: "0x0000000000000000", size: "0x1", logsBloom: `0x${"0".repeat(512)}` };
  if (method === "eth_getLogs") return [];
  if (method === "eth_getBalance") return "0x0";
  if (method === "eth_gasPrice" || method === "eth_maxPriorityFeePerGas") return toHex(10_000_000);
  if (method === "eth_getCode") return same(params[0], TRENCHER_FACTORY) || contracts[String(params[0]).toLowerCase()] ? CODE : "0x";
  if (method !== "eth_call") throw new Error("not here");
  const { to, data } = params[0] as { to: string; data: Hex };
  if (data.slice(0, 10) !== toFunctionSelector("aggregate3((address,bool,bytes)[])")) return call(to, data);
  const { args } = decodeFunctionData({ abi: multicall3Abi, data }) as { args: readonly [readonly { target: string; callData: Hex }[]] };
  return encodeFunctionResult({ abi: multicall3Abi, functionName: "aggregate3", result: args[0].map((c) => { try { return { success: true, returnData: call(c.target, c.callData) }; } catch { return { success: false, returnData: "0x" as Hex }; } }) });
}

const body = async (req: IncomingMessage) => { let s = ""; for await (const x of req) s += String(x); return s; };
async function serve(answer: (q: string, req: IncomingMessage) => unknown): Promise<{ url: string; server: Server }> {
  const server = createServer(async (req, res) => { const q = await body(req); res.setHeader("content-type", "application/json"); res.end(JSON.stringify(answer(q, req))); });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { server, url: `http://127.0.0.1:${(server.address() as { port: number }).port}` };
}
const rpc = (q: string) => {
  const one = (r: { id: number; method: string; params?: unknown[] }) => { try { return { jsonrpc: "2.0", id: r.id, result: chain(r.method, r.params ?? []) }; } catch (e) { return { jsonrpc: "2.0", id: r.id, error: { code: 3, message: (e as Error).message } }; } };
  const r = JSON.parse(q); return Array.isArray(r) ? r.map(one) : one(r);
};
/** Says "buy" to whatever it is asked about and does not hold, and keeps what it was given to read. */
const model = (seen: string[]) => (q: string, req: IncomingMessage) => {
  if (req.method !== "POST") return { ok: true, capabilities: [], lens_keys: [] };
  const { agent_id, trigger_id, market } = JSON.parse(q); seen.push(q);
  return { ok: true, seconds: 0, decision: { schema_version: "1", decision_id: `dec_${seen.length}`, agent_id, created_at: sec(), trigger_id, action: "buy", instrument_id: market.instrument_id, symbol: market.symbol, confidence: 0.7, suggested_delta_usdg: 2_500_000, target_position_usdg: null,
    thesis: "Many people buy it and few sell.", evidence: [], bull_case: "It rises.", bear_case: "It falls.", risks: [], invalidation: ["It falls."], time_horizon: "next review", tier: "research", depth_used: "adaptive", escalation_reasons: [], candidate_action: null, models: [], cost: { model_calls: 1, tokens_in: 1, tokens_out: 1, usd: 0 }, gate_verdict: "proceed", hold_kind: null } };
};

/** The coin as the finder has it: too quiet for the screen, or past it. */
const coin = (now: number, busy: boolean): CoinFile["coins"][number] => ({ coinId: 1, chain: CHAINS.robinhood, address: COIN, symbol: "LANTERN", name: "Lantern", picture: null, class: "meme", launchpad: null, creator: null, price: PRICE, priceAt: now - 2, change5m: 0.02, change1h: 0.2, change24h: 0.4, usd5m: 4_000, usd1h: 4_000, usd24h: busy ? 300_000 : 30_000,
  buys1h: 200, sells1h: 90, buyers1h: 80, sellers1h: 30, buys24h: 3_000, sells24h: 1_500, buyers24h: 900, sizeUsd: 210_000, valueUsd: 1_000_000, madeAt: now - 30 * 86_400, holders: null, topTen: null, facts: { sell: "yes", mint: "no", stop: "no", lock: "yes" }, factsAt: now, secondPrice: null, secondAt: null, agree: "unknown", way: { pool: POOL, fee: FEE / 1e6, quote: CASH.USDG.toLowerCase(), sizeUsd: 200_000, madeAt: now - 30 * 86_400 } } satisfies CoinNow & Record<string, unknown>);
/** The finder's answers to the two questions of a review, as the database would give them. */
const finder = (): Db => ({ prepare: (sql: string) => ({ all: async () => {
  const now = sec(), end = Math.floor(now / 300) * 300;
  return /candle_1m/.test(sql) ? Array.from({ length: 24 }, (_, i) => ({ coin: 1, time: end - (24 - i) * 300, open: PRICE * (0.9 + i / 250), high: PRICE * (0.91 + i / 250), low: PRICE * (0.89 + i / 250), close: PRICE * (0.904 + i / 250), usd: 3_000 }))
    : Array.from({ length: 60 }, (_, i) => ({ coin: 1, block: 9_000_000 - i, i: 0, at: now - 5 - i * 20, buy: i % 3 !== 0, usd: 100, price: PRICE, trader: `0x${String(i + 1).padStart(40, "7")}`, tx: `0x${String(i + 1).padStart(64, "0")}` }));
} }) }) as unknown as Db;

interface Run {
  bought: { status: string; fill_side: string; fill_symbol: string; amount_usdg: number; decision_id: string; realized_pnl_usdg: number | null }[];
  /** The first row after the price fell, and how many made-up seconds later. */
  sold: Run["bought"][number] | null; soldAfter: number;
  /** Made-up seconds: from the first list with the coin past the screen until the purchase stood in the book, and of the whole run. */
  waited: number; took: number;
  /** What the worker asked beyond this machine, how often it asked the chain, and what the model was given to read. */
  asked: string[]; chain: number; reviews: string[]; log: string;
}
/** An agent on pretend money until it bought, or for `most` made-up seconds. The coin passes the screen after the first `quiet` of them. */
async function run(withFinder: boolean, quiet: number, most: number): Promise<Run> {
  const base = mkdtempSync(path.join(tmpdir(), "finder-lane-")), fleet = path.join(base, "fleet"), home = path.join(base, "home"), outside = path.join(base, "outside.txt"), reviews: string[] = [];
  for (const d of [fleet, home]) mkdirSync(d);
  let chainAsked = 0;
  const [node, brain] = [await serve((q) => { chainAsked++; return rpc(q); }), await serve(model(reviews))], { grant } = await signerGrant({ account: ACCOUNT, trencher: true });
  writeFileSync(path.join(base, "door.mjs"), DOOR); writeFileSync(outside, "");
  writeFileSync(path.join(home, "grant.json"), JSON.stringify(grant), { mode: 0o600 });
  writeFileSync(path.join(home, "settings.json"), JSON.stringify({ agentName: "Lamp", strategy: "trencher", assetMode: "crypto", basketSymbols: [], customTokens: [], tickSeconds: 15, paperTradingEnabled: true, trencherFastEnabled: true, discoveryEnabled: true }));
  const files = new ReviewFiles(fleet), began = made();
  let passed: number | null = null, log = "", bought: Run["bought"] = [];
  const lay = async () => {
    const now = sec(), busy = made() - began >= quiet * 1_000, file: CoinFile = { v: 1, at: now, readTo: { [CHAINS.robinhood]: now - 2 }, coins: [coin(now, busy)] };
    await files.write(finder(), file);
    writeFileAtomicSync(path.join(fleet, COIN_FILE), JSON.stringify(file), 0o444);
    if (busy) passed ??= made();
  };
  await lay();
  const feeding = setInterval(() => void lay(), 20_000 / FAST);
  const child = spawn(process.execPath, ["--import", path.join(base, "door.mjs"), "--import", import.meta.resolve("tsx"), path.join(ROOT, "worker/src/index.ts")], { cwd: base, stdio: ["ignore", "pipe", "pipe"], env: {
    PATH: process.env.PATH, HOME: base, MERRYMEN_HOME: home, MERRYMEN_FLEET_HOME: fleet, ...(withFinder ? { MERRYMEN_FINDER: "1" } : {}), MERRYMEN_RPC_MAINNET: node.url, MERRYMEN_RPC_TESTNET: node.url, MERRYMEN_RPC_FAILOVER: "0", MERRYMEN_ADMISSION_LEVEL: "paper",
    MERRYMEN_BRAIN_URL: brain.url, MERRYMEN_BRAIN_TOKEN: "here", TRENCHER_FACTORY_CODE_HASH: keccak256(CODE), ASKED_OUTSIDE: outside, NO_COLOR: "1" } });
  for (const s of [child.stdout, child.stderr]) s.on("data", (x) => { log += String(x); });
  const book = (): Run["bought"] => {
    if (!existsSync(path.join(home, "merrymen.db"))) return [];
    const db = new DatabaseSync(path.join(home, "merrymen.db"), { readOnly: true });
    try { return db.prepare("SELECT * FROM trades ORDER BY id").all() as never; } catch { return []; } finally { db.close(); }
  };
  try {
    while (made() - began < most * 1_000 && child.exitCode === null && !bought.length) { await new Promise((r) => setTimeout(r, 50)); bought = book(); }
    const now = made();
    if (bought.length) {
      now100 = 88n;
      while (made() - now < 600_000 && child.exitCode === null && !book()[bought.length]) await new Promise((r) => setTimeout(r, 50));
    }
    const sold = book()[bought.length] ?? null, soldAfter = Math.round((made() - now) / 1_000);
    return { bought, sold, soldAfter, waited: passed === null ? -1 : Math.round((now - passed) / 1_000), took: Math.round((now - began) / 1_000), asked: readFileSync(outside, "utf8").split("\n").filter(Boolean), chain: chainAsked, reviews, log };
  } finally {
    now100 = 100n; clearInterval(feeding); child.kill("SIGKILL"); await new Promise((r) => (child.exitCode !== null || child.signalCode !== null ? r(null) : child.once("exit", r)));
    for (const s of [node.server, brain.server]) { s.closeAllConnections(); s.close(); }
    rmSync(base, { recursive: true, force: true });
  }
}

test("with the outside index refusing everything, a coin only our finder knows is found, reviewed and bought with pretend money; without the finder nothing is", { timeout: 300_000 }, async (t) => {
  const r = await run(true, 60, 900), said = r.log.slice(-4_000);
  t.diagnostic(`booked ${r.waited} made-up seconds after the coin passed the screen, ${r.took} after the start; asked outside: ${r.asked.length}, the chain: ${r.chain}, the model: ${r.reviews.length}`);
  assert.equal(r.bought.length, 1, said);
  const { status, fill_side, fill_symbol, amount_usdg, decision_id } = r.bought[0]!;
  assert.deepEqual([status, fill_side, fill_symbol, amount_usdg], ["paper", "buy", "LANTERN", 2.5]);
  assert.match(decision_id, /^dec_\d+$/, "on the word of the model, which on a slow machine was asked twice");
  assert.ok(r.waited >= 0, "not before it passed");
  assert.deepEqual(r.asked, [], "nothing asked beyond our own machines");
  t.diagnostic(`down 12%: sold ${r.soldAfter} made-up seconds later, with a result of ${r.sold?.realized_pnl_usdg}`);
  assert.deepEqual([r.sold?.status, r.sold?.fill_side, r.sold?.fill_symbol], ["paper", "sell", "LANTERN"], said);
  assert.ok(Math.abs(r.sold!.realized_pnl_usdg! + 2.5 * 0.125) < 0.06, `${r.sold!.realized_pnl_usdg}, at the price of that moment`);
  assert.match(r.log, /trencher: selling \S+ — down 1\d\.\d% from entry/);
  const [tape, evidence] = (JSON.parse(r.reviews[0]!) as { market: { signals: { technical: string } } }).market.signals.technical.split("\n").map((x) => JSON.parse(x));
  assert.deepEqual([tape.poolAddress, tape.windows.h24.buys, tape.windows.h24.sells], [POOL, 3_000, 1_500]);
  assert.deepEqual([evidence.source, evidence.completedFiveMinuteBars, evidence.tradeWindows.h1.slice(0, 5)], ["Merrymen's own read of every trade", 24, [60, 40, 20, 40, 20]], "two hours of candles, and the trades with who made them");

  const without = await run(false, 60, r.took + 120);
  t.diagnostic(`without the finder, for ${without.took} made-up seconds: asked outside: ${without.asked.length}, the chain: ${without.chain}, the model: ${without.reviews.length}`);
  assert.deepEqual([without.bought.length, without.reviews.length], [0, 0], without.log.slice(-4_000));
  assert.ok(without.asked.some((x) => /gecko/.test(x)), "it did look, and was refused");
});
