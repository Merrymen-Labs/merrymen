/** What a held coin stands at, on a made-up chain: which pool is believed, and what an unanswered question is taken for. */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PublicClient } from "viem";
import { CASH } from "../../../packages/core/src/index";
import { readExitPrice, type ExitPlaces } from "./exit-price";
import { bestCashPool, readRoutedPrice, type PoolPrice } from "./pool-price";
import { RouteUnread } from "./uniswap";

const COIN = `0x${"01".repeat(20)}` as const, USDG = CASH.USDG as `0x${string}`, WETH = CASH.WETH as `0x${string}`;
/** `price`: USDG or ether for one coin. `depth`: at that price, in the same. */
interface Pool { fee: number; cash?: `0x${string}`; price: number; there: number; depth: number }
const DEEP: Pool = { fee: 3000, price: 0.01, there: 50_000, depth: 50_000 }, THIN: Pool = { fee: 10000, price: 0.006, there: 30, depth: 30 };
const at = (i: number) => `0x${"a".repeat(39)}${i}`;
/** `fails` decides about each question, and how often it was asked before. */
function chain(pools: Pool[], fails: (fn: string, about: string, before: number) => boolean = () => false): PublicClient {
  const asked = new Map<string, number>();
  return { readContract: async ({ address, functionName: fn, args }: { address: string; functionName: string; args?: readonly unknown[] }) => {
    const about = fn === "getPool" ? String(args![2]) : fn === "balanceOf" ? String(args![0]) : address, key = `${fn} ${about} ${args}`, before = asked.get(key) ?? 0;
    asked.set(key, before + 1);
    if (fails(fn, about, before)) throw Object.assign(new Error("Too Many Requests"), { status: 429 });
    if (fn === "getPool") { const i = pools.findIndex((p) => p.fee === args![2] && (p.cash ?? USDG) === args![1]); return i < 0 ? `0x${"0".repeat(40)}` : at(i); }
    const p = pools[Number((fn === "balanceOf" ? String(args![0]) : address).slice(-1))]!, unit = p.cash === WETH ? 1e18 : 1e6;
    const sqrt = Math.sqrt((p.price * unit) / 1e18) * 2 ** 96;
    if (fn === "balanceOf") return BigInt(Math.round(p.there * unit));
    if (fn === "token0") return COIN;
    if (fn === "slot0") return [BigInt(Math.round(sqrt)), 0, 0, 99, 99, 0, true];
    if (fn === "liquidity") return BigInt(Math.round((p.depth * unit * 2 ** 96) / sqrt));
    if (fn === "observe") return [[0n, BigInt(Math.round((Math.log((p.price * unit) / 1e18) / Math.log(1.0001)) * 900))], [0n, 0n]];
    throw new Error(fn);
  } } as unknown as PublicClient;
}
const read = (client: PublicClient, o: Partial<ExitPlaces> = {}) => readExitPrice({ token: COIN, decimals: 18 }, { client, ethUsd8: async () => 200_000_000_000n, enoughUsd: 25_000, elsewhere: async () => "unknown", ...o });
const near = (a: number, b: number) => assert.ok(Math.abs(a / b - 1) < 0.001, `${a} and ${b}`);

test("the price of the pool with the money in it, against dollars and against ether", async () => {
  for (const pools of [[DEEP, THIN], [THIN, { ...DEEP, cash: WETH, price: 0.01 / 2_000, there: 25, depth: 25 }]]) {
    const r = await read(chain(pools));
    near(Number(r!.price8) / 1e8, 0.01); near(r!.liquidityUsd, 50_000);
  }
});

test("the price is the one of the pool with the most money both in it and around its price", async () => {
  for (const odd of [{ ...THIN, there: 90_000 }, { ...THIN, depth: 900_000 }]) near(Number((await read(chain([DEEP, odd])))!.price8) / 1e8, 0.01);
});

test("a deep pool that is not heard is not replaced by a thin one", async () => {
  for (const [fn, about] of [["getPool", "3000"], ["balanceOf", at(0)], ["slot0", at(0)], ["liquidity", at(0)]] as const) {
    await assert.rejects(read(chain([DEEP, THIN], (f, a) => f === fn && a === about)), RouteUnread, fn);
    near(Number((await read(chain([DEEP, THIN], (f, a, before) => f === fn && a === about && before === 0)))!.price8) / 1e8, 0.01);
  }
});

test("nor in the price of the book, nor in the depth that goes with it", async () => {
  const args = { token: COIN, tokenDecimals: 18, cash: USDG, cashDecimals: 6, weth: WETH };
  assert.equal(await bestCashPool(chain([]), { token: COIN, cash: USDG }), null);
  assert.equal(await readRoutedPrice(chain([]), args), null, "the chain said that there is none");
  for (const [fn, about] of [["getPool", "3000"], ["balanceOf", at(0)], ["observe", at(0)]] as const) {
    const fails = (f: string, a: string) => f === fn && a === about, once = (f: string, a: string, before: number) => fails(f, a) && before === 0;
    await assert.rejects(bestCashPool(chain([DEEP, THIN], fails), { token: COIN, cash: USDG }), RouteUnread, fn);
    await assert.rejects(readRoutedPrice(chain([DEEP, THIN], fails), args), RouteUnread, fn);
    assert.equal((await bestCashPool(chain([DEEP, THIN], once), { token: COIN, cash: USDG }))?.fee, 3000);
  }
});

test("the price also says what the coin's other pools keep of a trade, when they hold enough for a small one", async () => {
  const MAIN: Pool = { ...DEEP, fee: 10000, there: 500_000, depth: 500_000 }, ether: Pool = { ...DEEP, cash: WETH, price: 0.01 / 2_000, there: 25, depth: 25 };
  const wethLeg = Promise.resolve({ pool: at(9), fee: 500, tokenIsToken0: true, oracleCardinality: 9, historyShort: false, price8: 200_000_000_000n, spot8: 200_000_000_000n, price18: 2_000n * 10n ** 18n,
    spot18: 2_000n * 10n ** 18n, liquidityCashRaw: 10n ** 12n, cashDecimals: 6, twapWindowSec: 900, divergenceBps: 0 } as PoolPrice);
  const fees = async (...pools: Pool[]) => {
    const r = await readRoutedPrice(chain(pools), { token: COIN, tokenDecimals: 18, cash: USDG, cashDecimals: 6, weth: WETH, wethLeg });
    return [r!.fee, r!.otherFees];
  };
  assert.deepEqual(await fees(MAIN), [10000, undefined]);
  assert.deepEqual(await fees(MAIN, { ...DEEP, there: 365_000 }), [10000, [3000]]);
  assert.deepEqual(await fees(MAIN, { ...DEEP, there: 24_000 }), [10000, undefined]);
  assert.deepEqual(await fees(MAIN, ether), [10000, [3000]], "against ether, by what ether costs");
  assert.deepEqual(await fees(MAIN, { ...ether, there: 12 }), [10000, undefined]);
});

test("empty is an answer; not knowing where it trades, or what ether costs, is none", async () => {
  const EMPTY = { ...DEEP, depth: 0 };
  assert.equal((await read(chain([EMPTY])))?.liquidityUsd, 0);
  assert.deepEqual(await read(chain([EMPTY]), { elsewhere: async () => ({ price8: 7n, liquidityUsd: 9 }) }), { price8: 7n, liquidityUsd: 9 });
  assert.equal(await read(chain([]), { elsewhere: async () => null }), null);
  await assert.rejects(read(chain([])));
  await assert.rejects(read(chain([{ ...DEEP, cash: WETH }]), { ethUsd8: async () => null }));
});

test("a small pool is not the whole answer while the deeper one was not looked for, and with enough nobody asks further", async () => {
  const other = { price8: 7n, liquidityUsd: 60_000 }, elsewhere = async () => other;
  assert.deepEqual(await read(chain([THIN]), { elsewhere }), other);
  assert.equal((await read(chain([THIN]), { elsewhere: async () => ({ price8: 7n, liquidityUsd: 3 }) }))?.liquidityUsd.toFixed(0), "30");
  assert.equal((await read(chain([THIN])))?.liquidityUsd.toFixed(0), "30", "no other place is known");
  await assert.rejects(read(chain([THIN]), { elsewhere: async () => { throw new Error("429"); } }), "it may be the deep one that is not heard");
  assert.notDeepEqual(await read(chain([DEEP]), { elsewhere }), other);
});

test("a coin too cheap for eight places still has a price", async () => {
  assert.equal((await read(chain([{ ...DEEP, price: 1e-10 }])))?.price8, 1n);
});
