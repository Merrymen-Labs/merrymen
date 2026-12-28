/** The copy of the chain, and what a rehearsal does on it beside trading: money for the owner, a price that falls or rises. */
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { createTestClient, encodeFunctionData, erc20Abi, http, parseAbi, publicActions, walletActions, type Address, type Hex, type PublicClient } from "viem";
import { CASH, MORPHO, STOCK_TOKENS, UNISWAP } from "../../packages/core/src/index";
import { robinhoodChain } from "../../packages/core/src/chain";
import { bestRoute, FEE_TIERS } from "../src/venues/uniswap";
import { POOL, sourceClient, type Coin } from "./coins";
import type { Source } from "./source";

const CONTRACTS = path.resolve(import.meta.dirname, "../../contracts");
const ROUTER = parseAbi(["function exactInputSingle((address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96) p) payable returns (uint256)"]);
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

export const copyClient = (url: string) => createTestClient({ mode: "hardhat", chain: robinhoodChain, transport: http(url, { timeout: 120_000, retryCount: 0 }) }).extend(publicActions).extend(walletActions);
export type Copy = ReturnType<typeof copyClient>;

const freePort = () => new Promise<number>((done, no) => {
  const s = createServer().once("error", no).listen(0, "127.0.0.1", () => { const { port } = s.address() as { port: number }; s.close(() => done(port)); });
});

export async function startCopy(o: { source: string; block: number; payer: Hex; folder: string; atEnd: (f: () => void) => void }): Promise<{ url: string; child: ChildProcess }> {
  const port = await freePort(), url = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [
    path.join(CONTRACTS, "node_modules/hardhat/internal/cli/bootstrap.js"), "--config", path.resolve(import.meta.dirname, "fork.config.cjs"), "node", "--hostname", "127.0.0.1", "--port", String(port),
  ], {
    // Its first lines name the accounts with their keys, so they are not passed on.
    cwd: CONTRACTS, stdio: ["ignore", "ignore", "inherit"],
    env: { PATH: process.env.PATH ?? "", HOME: o.folder, HARDHAT_DISABLE_TELEMETRY_PROMPT: "true", REHEARSE_SOURCE: o.source, REHEARSE_BLOCK: String(o.block), REHEARSE_PAYER: o.payer, REHEARSE_FOLDER: o.folder },
  });
  o.atEnd(() => child.kill("SIGKILL"));
  for (const until = Date.now() + 120_000; ; await new Promise((r) => setTimeout(r, 300))) {
    if (child.exitCode !== null) throw new Error("The copy did not start. Is contracts/ installed (npm ci --ignore-scripts)?");
    if (await copyClient(url).getChainId().then((id) => id === robinhoodChain.id, () => false)) return { url, child };
    if (Date.now() > until) throw new Error("The copy did not answer within two minutes.");
  }
}

/** Every pool in which a coin is traded for dollars or ether. The worker buys in one and may take the price from another. */
async function poolsOf(copy: Copy, coin: Coin): Promise<{ pool: Address; quote: Address; fee: number }[]> {
  const all = [CASH.USDG, CASH.WETH].flatMap((quote) => FEE_TIERS.map((fee) => ({ quote: quote as Address, fee })));
  const found = await Promise.all(all.map(async (p) => ({ ...p, pool: await copy.readContract({ address: UNISWAP.v3Factory as Address, abi: POOL, functionName: "getPool", args: [coin.token, p.quote, p.fee] }) })));
  const stands = await Promise.all(found.map((p) => (BigInt(p.pool) > 0n ? copy.readContract({ address: p.pool, abi: POOL, functionName: "liquidity" }) : 0n)));
  return found.filter((_, i) => stands[i]! > 0n);
}

const OBSERVE = parseAbi(["function observe(uint32[]) view returns (int56[], uint160[])"]);
const STOCK = parseAbi(["function tokenPaused() view returns (bool)", "function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)"]);
/**
 * Asks once for every price the worker will ask for, also of the stocks: it looks at all of them before it does anything. A quote in a thin pool reads thousands of slots; the worker gives
 * up after ten seconds, as it should, and here only the first reading takes that long.
 */
export async function readAhead(copy: Copy, source: Source, block: number, coins: readonly Coin[]): Promise<void> {
  for (const t of STOCK_TOKENS) {
    await copy.readContract({ address: t.address as Address, abi: STOCK, functionName: "tokenPaused" }).catch(() => {});
    if (t.chainlinkFeed) await copy.readContract({ address: t.chainlinkFeed as Address, abi: STOCK, functionName: "latestRoundData" }).catch(() => {});
  }
  const usdg = CASH.USDG as Address, weth = CASH.WETH as Address, tag = `0x${block.toString(16)}`;
  const money = await Promise.all(FEE_TIERS.map((fee) => copy.readContract({ address: UNISWAP.v3Factory as Address, abi: POOL, functionName: "getPool", args: [usdg, weth, fee] })));
  const theirs = (await Promise.all(coins.map((c) => poolsOf(copy, c)))).flat().map((p) => p.pool);
  for (const pool of [...theirs, ...money.filter((p) => BigInt(p) > 0n)]) {
    // A price of fifteen minutes ago: the pool looks for it by halving the list of its past prices. The way there is known, so it is read at once.
    const [, , index, many] = await copy.readContract({ address: pool, abi: POOL, functionName: "slot0" }), slots = new Set<number>();
    let from = index + 1;
    for (const to = from + many - 1; to - from > 600;) { const half = (from + to) >> 1; slots.add(half % many).add((half + 1) % many); from = half + 1; }
    for (; from <= index + many; from++) slots.add(from % many);
    await Promise.all([...slots].map((n) => source.ask("eth_getStorageAt", [pool, `0x${(n + 8).toString(16)}`, tag], true)));
    await copy.readContract({ address: pool, abi: OBSERVE, functionName: "observe", args: [[900, 0]] }).catch(() => {});
  }
  for (const c of coins) for (const [tokenIn, tokenOut, amountIn] of [[usdg, c.token, 2_500_000n], [c.token, usdg, BigInt(Math.round((2.5 / c.priceUsd) * 1e6)) * 10n ** BigInt(c.decimals) / 1_000_000n]] as const) {
    await bestRoute(copy as unknown as PublicClient, { tokenIn, tokenOut, amountIn, via: weth, v4: true }).catch(() => {});
  }
  await bestRoute(copy as unknown as PublicClient, { tokenIn: weth, tokenOut: usdg, amountIn: 10n ** 15n, v4: true }).catch(() => {});
}

/** How much memory a process holds, in MB; null where nobody can say. */
export function memoryOf(pid: number): number | null {
  try {
    if (process.platform === "darwin") {
      // `ps` leaves out what was pressed together, and that is most of it.
      const [, n, unit] = /(\d+(?:\.\d+)?)([KMG])[+-]?\s*$/.exec(execFileSync("top", ["-l", "1", "-pid", String(pid), "-stats", "mem"], { encoding: "utf8", timeout: 10_000 }).trim())!;
      return Number(n) * { K: 1 / 1024, M: 1, G: 1024 }[unit as "K" | "M" | "G"];
    }
    return [...readFileSync(`/proc/${pid}/status`, "utf8").matchAll(/^Vm(?:RSS|Swap):\s+(\d+)/gm)].reduce((sum, m) => sum + Number(m[1]) / 1024, 0);
  } catch { return null; }
}

/** A block a second at the real chain's network fee, so that time goes by and waiting for blocks ends. */
export function keepTime(copy: Copy, fee: bigint): () => void {
  let on = true;
  void (async () => {
    while (on) {
      // By the clock on the wall: a copy that is behind it looks like a chain that stands still.
      await copy.setNextBlockTimestamp({ timestamp: BigInt(Math.floor(Date.now() / 1_000)) }).catch(() => {});
      await copy.setNextBlockBaseFeePerGas({ baseFeePerGas: fee }).catch(() => {});
      await copy.mine({ blocks: 1 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 1_000));
    }
  })();
  return () => { on = false; };
}

/** Sends as somebody whose key nobody here has: possible on a copy only. */
async function sendAs(copy: Copy, from: Address, to: Address, data: Hex, value = 0n): Promise<void> {
  await copy.impersonateAccount({ address: from });
  await copy.setBalance({ address: from, value: value + 10n ** 18n });
  const hash = await copy.request({ method: "eth_sendTransaction", params: [{ from, to, data, value: `0x${value.toString(16)}`, gas: "0x989680" }] } as never) as Hex;
  const { status } = await copy.waitForTransactionReceipt({ hash });
  await copy.stopImpersonatingAccount({ address: from });
  if (status !== "success") throw new Error(`On the copy, ${from} could not do that.`);
}

/** A public holder of dollars, a contract that lends them out (core MORPHO). */
const DOLLARS = MORPHO.morphoBlue as Address;
export async function fund(copy: Copy, to: Address, usdg: bigint, wei: bigint): Promise<void> {
  await sendAs(copy, DOLLARS, CASH.USDG as Address, encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to, usdg] }));
  await copy.setBalance({ address: to, value: wei });
}

export async function priceUsd(copy: Copy, coin: Coin, ethUsd: number): Promise<number> {
  const root = (await copy.readContract({ address: coin.pool, abi: POOL, functionName: "slot0" }))[0], raw = (Number(root) / 2 ** 96) ** 2;
  const eth = coin.quote.toLowerCase() === CASH.WETH.toLowerCase(), first = BigInt(coin.token) < BigInt(coin.quote);
  return (first ? raw : 1 / raw) * 10 ** (coin.decimals - (eth ? 18 : 6)) * (eth ? ethUsd : 1);
}

/** Who holds much of a coin: whoever received it lately and has the most now. Pools are left alone, their books would no longer agree. */
export async function largeHolder(source: Source, coin: Coin, block: number): Promise<Address> {
  const hex = (n: number) => `0x${n.toString(16)}`, who = new Set<Address>();
  for (let i = 0; i < 6; i++) {
    const logs = await source.read<{ topics: Hex[] }[]>("eth_getLogs", [{ address: coin.token, topics: [TRANSFER], fromBlock: hex(block - 9_000 * (i + 1) + 1), toBlock: hex(block - 9_000 * i) }]);
    for (const l of logs) for (const t of l.topics.slice(1, 3)) who.add(`0x${t.slice(26)}`);
  }
  // Asked of the real chain, where a thousand balances are one question. Nobody here has moved any of them.
  const chain = sourceClient(source, block), pool = [...who].filter((a) => a !== coin.pool && BigInt(a) > 0xffffn), has = await chain.multicall({
    batchSize: 40_000,
    contracts: pool.map((a) => ({ address: coin.token, abi: erc20Abi, functionName: "balanceOf", args: [a] }) as const), allowFailure: true,
  });
  const ranked = pool.map((a, i) => ({ who: a, has: (has[i]?.result as bigint | undefined) ?? 0n })).sort((a, b) => (b.has > a.has ? 1 : -1));
  for (const h of ranked.slice(0, 12)) {
    const isPool = await chain.readContract({ address: h.who, abi: POOL, functionName: "slot0" }).then(() => true, () => false);
    if (!isPool && h.has > 0n) return h.who;
  }
  throw new Error(`Nobody was found who holds much ${coin.symbol}.`);
}

/** Somebody with a lot of dollars and ether, for a price that rises. */
export async function largeBuyer(copy: Copy): Promise<Address> {
  const who: Address = "0x00000000000000000000000000000000000b1d5e";
  await fund(copy, who, 1_000_000_000_000n, 0n);
  await sendAs(copy, who, CASH.WETH as Address, "0xd0e30db0", 1_000n * 10n ** 18n);
  return who;
}

/** Trades in every pool of the coin until its price there is `share` of what it was, as traders would even it out. False when `who` had too little for it. */
export async function push(copy: Copy, coin: Coin, who: Address, share: number): Promise<boolean> {
  const router = UNISWAP.swapRouter02 as Address, root = async (pool: Address) => (await copy.readContract({ address: pool, abi: POOL, functionName: "slot0" }))[0];
  const trades = await Promise.all((await poolsOf(copy, coin)).map(async ({ pool, quote, fee }) => {
    const from = await root(pool), by = BigInt(coin.token) < BigInt(quote) ? share : 1 / share, goal = (from * BigInt(Math.round(Math.sqrt(by) * 1e9))) / 1_000_000_000n;
    const [tokenIn, tokenOut] = share < 1 ? [coin.token, quote] : [quote, coin.token];
    const data = async () => encodeFunctionData({ abi: ROUTER, functionName: "exactInputSingle", args: [{
      tokenIn, tokenOut, fee, recipient: who, amountIn: await copy.readContract({ address: tokenIn, abi: erc20Abi, functionName: "balanceOf", args: [who] }), amountOutMinimum: 0n, sqrtPriceLimitX96: goal,
    }] });
    return { tokenIn, data, there: async () => (goal < from ? (await root(pool)) <= goal : (await root(pool)) >= goal) };
  }));
  for (const token of new Set(trades.map((t) => t.tokenIn))) await sendAs(copy, who, token, encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [router, 2n ** 255n] }));
  // Tried first without trading. All it touches is read from the real chain then, and the copy answers nobody meanwhile:
  // the worker would be judged by what it does without a chain, and not by what it does when a price moves.
  for (const t of trades) await copy.call({ account: who, to: router, data: await t.data(), gas: 10_000_000n }).catch(() => {});
  await new Promise((r) => setTimeout(r, 60_000));
  for (const t of trades) {
    await sendAs(copy, who, router, await t.data());
    if (!(await t.there())) return false;
  }
  return true;
}
