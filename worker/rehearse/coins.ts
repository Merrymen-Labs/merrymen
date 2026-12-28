/** Which coins a rehearsal trades: whatever is traded most on the real chain right now, read there and nowhere else. */
import { custom, createPublicClient, erc20Abi, parseAbi, type Address, type PublicClient } from "viem";
import { CASH, SETTINGS_DEFAULTS, UNISWAP, instrumentClassOf } from "../../packages/core/src/index";
import { robinhoodChain } from "../../packages/core/src/chain";
import { THRIFT, THRIFT_WHY, namedLikeACoin, thriftRefusal } from "../src/thrift";
import { poolPriceUsable, readRoutedPrice } from "../src/venues/pool-price";
import type { Source } from "./source";

const SWAP = "0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67";
export const POOL = parseAbi([
  "function token0() view returns (address)", "function token1() view returns (address)", "function fee() view returns (uint24)", "function liquidity() view returns (uint128)",
  "function slot0() view returns (uint160 sqrtPriceX96,int24 tick,uint16 index,uint16 cardinality,uint16 next,uint8 protocol,bool unlocked)",
  "function getPool(address,address,uint24) view returns (address)",
]);

export interface Coin {
  token: Address; pool: Address; symbol: string; decimals: number; fee: number;
  /** What the pool is paid in, and how much of it stands there, in dollars. */
  quote: Address; depthUsd: number; priceUsd: number; fdvUsd: number; swaps: number;
}

export const sourceClient = (source: Source, block: number): PublicClient => createPublicClient({
  chain: robinhoodChain, batch: { multicall: true },
  transport: custom({ request: async ({ method, params }) => {
    const { result, error } = await source.ask(method, (params as unknown[] | undefined)?.map((p) => (p === "latest" ? `0x${block.toString(16)}` : p)));
    if (error) throw error;
    return result;
  } }, { retryCount: 0 }),
}) as PublicClient;

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export async function livingCoins(source: Source, block: number): Promise<{ coins: Coin[]; ethUsd: number }> {
  const client = sourceClient(source, block), hex = (n: number) => `0x${n.toString(16)}`, seen = new Map<Address, number>();
  for (let i = 0; i < 4; i++) {
    const logs = await source.read<{ address: Address }[]>("eth_getLogs", [{ topics: [SWAP], fromBlock: hex(block - 3_000 * (i + 1) + 1), toBlock: hex(block - 3_000 * i) }]);
    for (const l of logs) seen.set(l.address, (seen.get(l.address) ?? 0) + 1);
  }
  const busy = [...seen].sort((a, b) => b[1] - a[1]).slice(0, 120);
  const all = <T>(contracts: object[]) => client.multicall({ contracts: contracts as never, batchSize: 0 }) as Promise<{ status: string; result: T }[]>;
  const facts = await all<never>(busy.flatMap(([address]) => (["token0", "token1", "fee", "slot0"] as const).map((functionName) => ({ address, abi: POOL, functionName }))));
  const pools = busy.flatMap(([pool, swaps], i) => {
    const [t0, t1, fee, slot] = facts.slice(i * 4, i * 4 + 4);
    if ([t0, t1, fee, slot].some((r) => r?.status !== "success")) return [];
    const a = t0!.result as Address, b = t1!.result as Address, cash = [CASH.USDG, CASH.WETH].find((c) => same(c, a) || same(c, b));
    if (!cash) return [];
    return [{ pool, swaps, a, b, fee: Number(fee!.result), root: (slot!.result as readonly [bigint])[0], quote: cash as Address, token: same(cash, a) ? b : a }];
  });
  const more = await all<never>(pools.flatMap((p) => [
    { address: UNISWAP.v3Factory, abi: POOL, functionName: "getPool", args: [p.a, p.b, p.fee] },
    { address: p.token, abi: erc20Abi, functionName: "symbol" }, { address: p.token, abi: erc20Abi, functionName: "name" },
    { address: p.token, abi: erc20Abi, functionName: "decimals" }, { address: p.token, abi: erc20Abi, functionName: "totalSupply" },
    { address: p.quote, abi: erc20Abi, functionName: "balanceOf", args: [p.pool] },
  ]));
  // The dollar price of ether, from the busiest pool of the two.
  const eth = pools.find((p) => same(p.token, CASH.WETH) || (same(p.a, CASH.WETH) && same(p.b, CASH.USDG)) || (same(p.b, CASH.WETH) && same(p.a, CASH.USDG)));
  if (!eth) throw new Error("No pool of ether and dollars was traded lately.");
  const per = (root: bigint) => (Number(root) / 2 ** 96) ** 2;
  const ethUsd = same(eth.a, CASH.WETH) ? per(eth.root) * 1e12 : 1e12 / per(eth.root);
  const coins = pools.flatMap((p, i): Coin[] => {
    const [canon, symbol, name, decimals, supply, stands] = more.slice(i * 6, i * 6 + 6);
    if ([canon, symbol, name, decimals, supply, stands].some((r) => r?.status !== "success") || !same(canon!.result, p.pool)) return [];
    if ([CASH.USDG, CASH.WETH].some((c) => same(c, p.token)) || instrumentClassOf(p.token) !== "memecoin") return [];
    if (!namedLikeACoin({ symbol: symbol!.result, name: name!.result })) return [];
    const usd = same(p.quote, CASH.USDG) ? 1 : ethUsd, places = Number(decimals!.result), cashPlaces = same(p.quote, CASH.USDG) ? 6 : 18;
    const raw = same(p.a, p.token) ? per(p.root) : 1 / per(p.root), priceUsd = raw * 10 ** (places - cashPlaces) * usd;
    return [{ token: p.token.toLowerCase() as Address, pool: p.pool.toLowerCase() as Address, symbol: symbol!.result as string, decimals: places, fee: p.fee, quote: p.quote,
      depthUsd: (Number(stands!.result) / 10 ** cashPlaces) * usd, priceUsd, fdvUsd: (Number(supply!.result) / 10 ** places) * priceUsd, swaps: p.swaps }];
  });
  return { coins, ethUsd };
}

/** Those the agent would buy by its own rules of thrift; the deepest first, one pool for each coin. */
export function fitToBuy(coins: readonly Coin[]): Coin[] {
  const best = new Map<string, Coin>();
  for (const c of coins) {
    if (c.fee > THRIFT.maxPoolFee || c.fee <= THRIFT.overPoolFee || c.depthUsd < 30_000 || c.fdvUsd < 60_000) continue;
    if ((best.get(c.token)?.depthUsd ?? 0) < c.depthUsd) best.set(c.token, c);
  }
  return [...best.values()].sort((a, b) => b.depthUsd - a.depthUsd);
}

/**
 * What the worker would say of a coin before it buys: whether it has a price for it now, and what its savings hold
 * against it. They go by the pool its price comes from, and that need not be the pool found here.
 */
export async function askedAhead(source: Source, block: number, c: Coin): Promise<{ noPrice: string | null; saved: string | null }> {
  const r = await readRoutedPrice(sourceClient(source, block), { token: c.token, tokenDecimals: c.decimals, cash: CASH.USDG as Address, cashDecimals: 6, weth: CASH.WETH as Address });
  if (!r) return { noPrice: "none of its pools tells an average price", saved: null };
  const usable = poolPriceUsable(r, { minLiquidityUsdg: BigInt(SETTINGS_DEFAULTS.minPoolLiquidityUsdg) * 1_000_000n, maxDivergenceBps: SETTINGS_DEFAULTS.maxPriceDivergenceBps });
  const why = thriftRefusal({ bought: 0, networkUsdg: 1, purchaseUsdg: 2_500_000, coin: { poolFee: r.fee ?? null, ageSec: THRIFT.minAgeSec, called: { symbol: c.symbol, name: c.symbol } } }, THRIFT);
  return { noPrice: usable.ok ? null : usable.reason, saved: why && `${THRIFT_WHY[why]} (its price is read from a pool that keeps ${(r.fee ?? NaN) / 10_000} %)` };
}
