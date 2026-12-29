/**
 * WHERE A HELD COIN'S MONEY IS LOOKED FOR before it is said to have left: over
 * index.ts's own two functions, on a made-up chain. They are closures inside
 * main(), so their text is cut out, as settled-late.integration.test.ts does.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CASH } from "../../packages/core/src/index";
import { shouldExit, TRENCHER_DEFAULTS, type OpenPosition } from "./strategies/trencher";
import type { ExitPrice } from "./venues/exit-price";
import { virtualSeedRaw } from "./venues/pons-price";
import { poolId, type PoolKey } from "./venues/uniswap-v4";
import { V4_NATIVE } from "./venues/v4-price";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-exit-places-"));
after(() => rmSync(HOME, { recursive: true, force: true }));
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = readFileSync(path.join(HERE, "index.ts"), "utf8");
const from = (rel: string) => JSON.stringify(pathToFileURL(path.resolve(HERE, rel)).href);
const start = SRC.indexOf("  async function exitPriceOf("), end = SRC.indexOf("  /** What selling a held coin would bring", start);
assert.ok(start > 0 && end > start, "index.ts still has both functions");
writeFileSync(path.join(HOME, "lifted.mts"), `
import { CASH } from ${from("../../packages/core/src/index.ts")};
import { TRENCHER_DEFAULTS } from ${from("./strategies/trencher.ts")};
import { quoteUsdOf } from ${from("./discovery.ts")};
import { CURVE_GUARD_DEFAULTS } from ${from("./venues/pons-price.ts")};
import { readCurvePrices } from ${from("./venues/curve-prices.ts")};
import { readExitPrice } from ${from("./venues/exit-price.ts")};
import { heard } from ${from("./venues/uniswap.ts")};
import { keysForToken, quoteSideOf } from ${from("./venues/v4-keys.ts")};
import { readBestV4Price, V4_GUARD_DEFAULTS, V4_NATIVE } from ${from("./venues/v4-price.ts")};
export function places(o) {
  const watchTokens = [{ symbol: "CHONK", address: o.coin, decimals: 18 }], active = { agentId: "0xa" }, cfg = { minPoolLiquidityUsdg: 25_000 };
  const exitUnread = new Map(), EXIT_UNREAD_MS = 600_000, addEvent = async () => {}, errorText = String, console = { log() {} };
  const mainnetPoolClient = () => o.client, mainnetClient = () => o.client, ethPrice8 = async () => ({ price8: o.eth8 });
  const v4Keys = { known: () => new Map(o.keys.map((key, i) => [String(i), { key, blockNumber: BigInt(i) }])) }, poolKeysFor = async () => [], curveFor = async () => o.launch;
${SRC.slice(start, end)}
  return exitPriceOf;
}
`);
const { places } = (await import(pathToFileURL(path.join(HOME, "lifted.mts")).href)) as { places: (o: Record<string, unknown>) => (pos: OpenPosition) => Promise<ExitPrice | null | undefined> };

const COIN = `0x${"01".repeat(20)}` as `0x${string}`, ETH8 = 200_000_000_000n;
/** `price` in dollars, `depth` in dollars at that price. A v3 pool is against USDG, a v4 pool against ether. */
interface Pool { price: number; depth: number; feeBps?: number }
interface Seen { v3?: Pool; v4?: Pool[]; launch?: { raisedEth: number; tokens: number; graduated?: boolean } }
const THRESHOLD = 4_200_000_000_000_000_000n;
function look(s: Seen, o: Partial<OpenPosition> = {}) {
  const pools = s.v4 ?? [], keys = pools.map((p, i): PoolKey => ({ currency0: V4_NATIVE, currency1: COIN, fee: (p.feeBps ?? 30) * 100, tickSpacing: 60 + i, hooks: `0x${"0".repeat(40)}` }));
  // Ether is currency0, so the pool's price is coins for one ether.
  const root = (p: Pool) => Math.sqrt(2_000 / p.price) * 2 ** 96, byId = (id: unknown) => pools[keys.findIndex((k) => poolId(k) === id)]!;
  const v3root = s.v3 ? Math.sqrt((s.v3.price * 1e6) / 1e18) * 2 ** 96 : 0;
  const client = {
    readContract: async ({ functionName: fn, args }: { functionName: string; args?: readonly unknown[] }) => {
      if (fn === "getPool") return s.v3 && args![1] === CASH.USDG && args![2] === 3000 ? `0x${"a".repeat(40)}` : `0x${"0".repeat(40)}`;
      if (fn === "balanceOf") return BigInt(Math.round(s.v3!.depth * 1e6));
      if (fn === "slot0") return [BigInt(Math.round(v3root)), 0, 0, 99, 99, 0, true];
      if (fn === "liquidity") return BigInt(Math.round((s.v3!.depth * 1e6 * 2 ** 96) / v3root));
      if (fn === "getSlot0") return [BigInt(Math.round(root(byId(args![0])))), 0, 0, (byId(args![0]).feeBps ?? 30) * 100];
      if (fn === "getLiquidity") { const p = byId(args![0]); return BigInt(Math.round(((p.depth / 2_000) * 1e18 * root(p)) / 2 ** 96)); }
      throw new Error(fn);
    },
    simulateContract: async () => ({ result: [1n, 0n] }),
    call: async () => ({ data: `0x${[virtualSeedRaw(THRESHOLD) + BigInt(Math.round(s.launch!.raisedEth * 1e18)), s.launch!.graduated ? 0n : BigInt(s.launch!.tokens) * 10n ** 18n].map((n) => n.toString(16).padStart(64, "0")).join("")}` }),
  };
  const launch = s.launch ? { curve: `0x${"d".repeat(40)}`, quoteToken: CASH.WETH, graduationThresholdRaw: THRESHOLD } : null;
  const pos: OpenPosition = { symbol: "CHONK", token: COIN, entryPrice8: 1_000_000n, entryLiquidityUsd: 60_000, entrySec: 0, costUsdg: 5_000_000n, qtyRaw: 500n * 10n ** 18n, ...o };
  return places({ coin: COIN, client, eth8: ETH8, keys, launch })(pos).then((price) => ({ price, cause: price === undefined ? "unread" : causeOf(pos, price) }));
}
const causeOf = (pos: OpenPosition, p: ExitPrice | null) => {
  const v = shouldExit(pos, { price8: p?.price8 ?? null, liquidityUsd: p?.liquidityUsd ?? null, nowSec: 1 }, TRENCHER_DEFAULTS);
  return v.exit ? v.cause : null;
};
const near = (a: number, b: number) => assert.ok(Math.abs(a / b - 1) < 0.001, `${a} and ${b}`);

test("a small v3 pool beside the v4 pool with the money in it is not taken for all that is left", async () => {
  const r = await look({ v3: { price: 0.004, depth: 40 }, v4: [{ price: 0.01, depth: 60_000 }] });
  assert.equal(r.cause, null);
  near(r.price!.liquidityUsd, 60_000);
  near(Number(r.price!.price8) / 1e8, 0.01);
});

test("nor is a small cheap v4 pool beside a dearer one with the money in it", async () => {
  assert.equal((await look({ v4: [{ price: 0.01, depth: 60_000, feeBps: 150 }, { price: 0.004, depth: 40 }] })).cause, null);
});

test("emptied everywhere: the money has left, whichever pool answers", async () => {
  assert.equal((await look({ v3: { price: 0.01, depth: 500 }, v4: [{ price: 0.01, depth: 900 }] })).cause, "drain");
  assert.equal((await look({ v3: { price: 0.01, depth: 500 } })).cause, "drain");
  assert.equal((await look({ v4: [{ price: 0.01, depth: 0 }] })).cause, "unpriceable");
});

test("a pool that charges a lot has not lost its money", async () => {
  const r = await look({ v4: [{ price: 0.01, depth: 60_000, feeBps: 5_000 }] });
  assert.equal(r.cause, null);
  near(Number(r.price!.price8) / 1e8, 0.01);
});

test("a launch that filled up since the purchase is priced, not given up", async () => {
  // 2 of 4.2 ether raised: over a third of the price is other people's, and the money is there.
  const r = await look({ launch: { raisedEth: 2, tokens: 700_000_000 } }, { entryLiquidityUsd: 1_000, entryPrice8: 900n });
  assert.equal(r.price?.liquidityUsd, 4_000);
  assert.equal(r.cause, null);
});

test("a coin of a few 1e-8 ether: a fall of a twelfth reads as that, not as nothing and not as a half", async () => {
  for (const price of [0.00003, 0.0000264]) near(Number((await look({ v4: [{ price, depth: 60_000 }] })).price!.price8), price * 1e8);
});
