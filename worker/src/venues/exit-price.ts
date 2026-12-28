/**
 * WHAT A HELD COIN STANDS AT NOW, for the decision to sell it and for nothing
 * else. The value in the book and every purchase keep their guards
 * (pool-prices.ts): a price far from its mean is not believed there. But a coin
 * that moves by a tenth is what a stop and a profit are made for, and a pool
 * that answers and has money in it says where it stands.
 *
 * What cannot be told is thrown, never returned: a question nobody answered is
 * no reason to sell. null is the chain's own answer that no money is left.
 */
import type { PublicClient } from "viem";
import { CASH } from "../../../packages/core/src/index";
import { cashDepthFromLiquidity, cashRawToUsdg, liveCashPools, POOL_ABI, sqrtPriceX96ToPrice } from "./pool-price";
import { heard } from "./uniswap";

export interface ExitPrice {
  /** USD per whole token at 8dp, at this moment. */
  price8: bigint;
  /** The money at that price, in dollars: the measure a purchase noted (OpenPosition.entryLiquidityUsd). */
  liquidityUsd: number;
}

export interface ExitPlaces {
  client: PublicClient;
  /** The price of ether at 8dp, or null when nobody could say. */
  ethUsd8: () => Promise<bigint | null>;
  /** v3 pools with more dollars than this are the whole answer. With less, the money may be in another kind of pool. */
  enoughUsd: number;
  /** Where else the coin may trade: null when the chain says that nothing is left there, "unknown" when no such place is known. */
  elsewhere: () => Promise<ExitPrice | null | "unknown">;
}

export async function readExitPrice(coin: { token: `0x${string}`; decimals: number }, at: ExitPlaces): Promise<ExitPrice | null> {
  const v3 = await heard(at.client, (client) => v3Pools(client, coin, at.ethUsd8));
  if (v3 && v3.liquidityUsd > at.enoughUsd) return v3;
  const other = await at.elsewhere();
  if (other !== "unknown") return v3 && v3.liquidityUsd >= (other?.liquidityUsd ?? 0) ? v3 : other;
  // Only a pool that was seen empty is an answer. A coin whose place is not known has not lost its money.
  if (!v3) throw new Error("nobody knows where this coin trades");
  return v3;
}

/** The v3 pools against USDG and WETH. null: none that holds any. */
async function v3Pools(client: PublicClient, { token, decimals }: { token: `0x${string}`; decimals: number }, ethUsd8: ExitPlaces["ethUsd8"]): Promise<ExitPrice | null> {
  const sides = [{ cash: CASH.USDG as `0x${string}`, cashDecimals: 6 }, { cash: CASH.WETH as `0x${string}`, cashDecimals: 18 }] as const;
  const found = (await Promise.all(sides.map(async (s) => (await liveCashPools(client, { token, cash: s.cash })).map((p) => ({ ...p, ...s }))))).flat();
  if (found.length === 0) return null;
  const eth = found.some((p) => p.cashDecimals === 18) ? await ethUsd8() : 0n;
  if (eth === null) throw new Error("no price of ether");
  let depth = 0, best: { price8: bigint; money: bigint } | null = null;
  for (const p of await Promise.all(found.map(async (p) => ({
    ...p,
    sqrtPriceX96: ((await client.readContract({ address: p.pool, abi: POOL_ABI, functionName: "slot0" })) as readonly [bigint, ...unknown[]])[0],
    liquidity: (await client.readContract({ address: p.pool, abi: POOL_ABI, functionName: "liquidity" })) as bigint,
  })))) {
    const cashUsd8 = p.cashDecimals === 18 ? eth : 100_000_000n;
    // A v3 pool keeps the smaller address first.
    const tokenIsToken0 = token.toLowerCase() < p.cash.toLowerCase();
    const inRange = cashRawToUsdg(cashDepthFromLiquidity({ liquidity: p.liquidity, sqrtPriceX96: p.sqrtPriceX96, cashIsToken0: !tokenIsToken0 }), p.cashDecimals, cashUsd8);
    const there = cashRawToUsdg(p.cashInPool, p.cashDecimals, cashUsd8);
    // The price is taken where both are: money in the pool, and money around its price.
    const money = inRange < there ? inRange : there;
    depth = Math.max(depth, Number(inRange) / 1e6);
    if (best && money <= best.money) continue;
    const spot18 = sqrtPriceX96ToPrice({ sqrtPriceX96: p.sqrtPriceX96, tokenIsToken0, tokenDecimals: decimals, cashDecimals: p.cashDecimals, decimals: 18 });
    const price8 = (spot18 * cashUsd8) / 10n ** 18n;
    // Too cheap for eight places is still a price.
    best = { price8: price8 > 0n || spot18 <= 0n ? price8 : 1n, money };
  }
  return best && { price8: best.price8, liquidityUsd: depth };
}
