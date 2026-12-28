/**
 * THE FOUR QUESTIONS ABOUT A ROBINHOOD CHAIN COIN, asked of the chain itself.
 *
 * CAN IT BE SOLD: ten dollars' worth is bought in the pool agents go through (a
 * coin can refuse sales into that one alone), else in the coin's own, and sold
 * again a minute later, all of it inside eth_simulateV1 from an address nobody
 * has, another one each time: a coin that knew it could let just that one sell. Nothing is signed and nothing is sent. Bought first, and then the same
 * purchase on the same block with the sale behind it, because what a purchase
 * brings is only known after it.
 *
 * IS THE POOL LOCKED: only the launchpads' own lockers are believed, contracts
 * with no function that gives a position back, and only when they hold nearly
 * all of what is in the pool at today's price.
 */
import { randomBytes } from "node:crypto";
import { decodeFunctionResult, encodeAbiParameters, encodeFunctionData, erc20Abi, keccak256, maxUint256, multicall3Abi, numberToHex, parseAbi, parseAbiParameters, type Address, type Hex } from "viem";
import { UNISWAP_V2_ENERGY_ABI } from "../../../packages/core/src/abis";
import { INFRA } from "../../../packages/core/src/chain";
import type { CoinAnswer, CoinFactName } from "../../../packages/core/src/coins";
import { UNISWAP } from "../../../packages/core/src/protocols";
import { CASH } from "../../../packages/core/src/tokens";
import { buildSwapCall } from "../venues/uniswap";
import { NATIVE, PERMIT2_ABI, poolId, UNIVERSAL_ROUTER_ABI, type PoolKey } from "../venues/uniswap-v4";
import { DYNAMIC_FEE_FLAG } from "../venues/v4-keys";
import { BEGUN, borrows, pointsTo, SLOTS, whatItLets, type Read } from "./coin-code";
import { signed, word, wordAddress, words } from "./events";
import { Refused, type Call, type Line } from "./rpc";
import type { CoinToCheck, Said } from "./safety";
import { SHOWN_FROM_USD } from "./store";

const USDG = CASH.USDG.toLowerCase() as Address, WETH = CASH.WETH.toLowerCase() as Address, DEAD = "0x000000000000000000000000000000000000dead";
/** Less than this back from there and back is no sale: the fees of an honest pool take a twentieth. */
export const COMES_BACK = 0.9;
/** At least this much of a pool must be locked. */
export const LOCKED = 0.9;

const abi = parseAbi(["function deposit() payable", "function getEthBalance(address) view returns (uint256)", "function getLaunchedToken(address) view", "function lockedPositions(address) view", "function ownerOf(uint256) view", "function owner() view",
  "function getPositionLiquidity(uint256) view", "function positionInfo(uint256) view", "function positions(uint256) view", "function getSlot0(bytes32) view", "function getLiquidity(bytes32) view", "function slot0() view", "function liquidity() view"]);
type Fn = (typeof abi)[number]["name"];
const data = (fn: Fn, args: readonly unknown[] = []) => encodeFunctionData({ abi, functionName: fn, args } as never);
type To = [to: string, data: Hex];
const view = ([to, d]: To): Call => ["eth_call", [{ to, data: d }, "latest"]];
const ask = (to: string, fn: Fn, args: readonly unknown[] = []): To => [to, data(fn, args)];
/** Many readings of contracts that are known in one question. Null for one that has no answer. */
async function together(line: Pick<Line, "ride">, asks: readonly To[]): Promise<(string | null)[]> {
  const [got] = await line.ride([view([INFRA.multicall3, encodeFunctionData({ abi: multicall3Abi, functionName: "aggregate3", args: [asks.map(([target, callData]) => ({ target: target as Hex, allowFailure: true, callData }))] })])]);
  if (typeof got !== "string" || got.length < 130) throw new Refused("no answer to a reading of the chain");
  return decodeFunctionResult({ abi: multicall3Abi, functionName: "aggregate3", data: got as Hex }).map((a) => (a.success ? said(a.returnData) : null));
}
const balance = (token: string, of: string) => encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [of as Address] });
const said = (x: unknown): string | null => (typeof x === "string" && x.length >= 66 ? x : null);

// ── can it be sold ───────────────────────────────────────────────────────────

interface Step { to: string; data: Hex; value?: bigint }
const run = (who: Address) => (s: Step) => ({ from: who, to: s.to, data: s.data, value: numberToHex(s.value ?? 0n), gas: numberToHex(6_000_000n) });

/** v4's own names for its pools: a pool's number cannot be read backwards, and the fee in our table is the one of its last trade. */
const keys = new Map<string, PoolKey>();
async function learnKeys(line: Pick<Line, "now">, coins: readonly CoinToCheck[]): Promise<void> {
  const ask4: string[] = [];
  for (const { address, pool: p } of coins) {
    if (p?.venue !== "uniswap-v4" || keys.has(p.address)) continue;
    const key = [Math.round((p.fee ?? 0) * 1e6), DYNAMIC_FEE_FLAG].map((fee): PoolKey => ({ currency0: (p.coinFirst ? address : p.quote) as Address, currency1: (p.coinFirst ? p.quote : address) as Address, fee, tickSpacing: p.spacing ?? 0, hooks: (p.hook ?? NATIVE) as Address })).find((k) => poolId(k) === p.address);
    if (key) keys.set(p.address, key); else ask4.push(p.address);
  }
  // Whoever put money into it by the usual way left its name there.
  const got = ask4.length ? await line.now(ask4.map((a) => view([UNISWAP.v4PositionManager, `0x86b6be7d${a.slice(2, 52).padEnd(64, "0")}`]))) : [];
  ask4.forEach((a, i) => {
    const r = said(got[i]);
    if (!r || words(r) < 5) return;
    const key: PoolKey = { currency0: wordAddress(r, 0) as Address, currency1: wordAddress(r, 1) as Address, fee: word(r, 2), tickSpacing: signed(r, 3), hooks: wordAddress(r, 4) as Address };
    if (poolId(key) === a) keys.set(a, key);
  });
}
const ONE_HOP = parseAbiParameters(["(Key poolKey, bool zeroForOne, uint128 amountIn, uint128 amountOutMinimum, uint256 minHopPriceX36, bytes hookData)", "struct Key { address currency0; address currency1; uint24 fee; int24 tickSpacing; address hooks; }"]);
/** One swap by Uniswap's router, as the router of this chain reads it: with a lowest price for the hop, which is none here. */
function v4Swap(key: PoolKey, from: Address, amount: bigint, until: bigint): Hex {
  const down = key.currency0.toLowerCase() === from, pay = (c: Address, n: bigint) => encodeAbiParameters(parseAbiParameters("address, uint256"), [c, n]);
  const plan = [encodeAbiParameters(ONE_HOP, [{ poolKey: key, zeroForOne: down, amountIn: amount, amountOutMinimum: 0n, minHopPriceX36: 0n, hookData: "0x" }]),
    pay(down ? key.currency0 : key.currency1, amount), pay(down ? key.currency1 : key.currency0, 0n)];
  return encodeFunctionData({ abi: UNIVERSAL_ROUTER_ABI, functionName: "execute", args: ["0x10", [encodeAbiParameters(parseAbiParameters("bytes, bytes[]"), ["0x060c0f", plan])], until] });
}
const allow = (token: Address, to: string, amount: bigint): Step => ({ to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [to as Address, amount] }) });
/** The calls of one swap in the coin's own pool. Null for a pool we could not trade in ourselves. */
function swap(c: CoinToCheck, who: Address, from: Address, to: Address, amount: bigint, until: bigint): Step[] | null {
  const p = c.pool!, key = keys.get(p.address);
  if (p.venue === "uniswap-v2") return [allow(from, UNISWAP.v2Router02, amount), { to: UNISWAP.v2Router02, data: encodeFunctionData({ abi: UNISWAP_V2_ENERGY_ABI, functionName: "swapExactTokensForTokensSupportingFeeOnTransferTokens", args: [amount, 0n, [from, to], who, until] }) }];
  if (p.venue === "uniswap-v3" && p.fee !== null) return [allow(from, UNISWAP.swapRouter02, amount), buildSwapCall({ tokenIn: from, tokenOut: to, fee: Math.round(p.fee * 1e6), recipient: who, amountIn: amount, minAmountOut: 0n })];
  if (p.venue !== "uniswap-v4" || !key) return null;
  const go: Step = { to: UNISWAP.universalRouter, data: v4Swap(key, from, amount, until) };
  // Ether itself needs nobody's leave: only the swap, with the money in it. Some coins let Permit2 have all or nothing.
  return from === NATIVE ? [{ ...go, value: amount }] : [allow(from, UNISWAP.permit2, maxUint256), { to: UNISWAP.permit2, data: encodeFunctionData({ abi: PERMIT2_ABI, functionName: "approve", args: [from, UNISWAP.universalRouter, amount, Number(until)] }) }, go];
}

interface Block { number: bigint; time: bigint; calls: { ok: boolean; out: bigint | null }[] }
/** Strict: what is not the shape that was asked for is no answer. */
export function blocksOf(raw: unknown, sizes: readonly number[]): Block[] | null {
  if (!Array.isArray(raw) || raw.length !== sizes.length) return null;
  const out: Block[] = [];
  for (const [i, b] of raw.entries()) {
    if (!Array.isArray(b?.calls) || b.calls.length !== sizes[i] || !/^0x[0-9a-f]+$/i.test(b.number) || !/^0x[0-9a-f]+$/i.test(b.timestamp)) return null;
    if (b.calls.some((c: any) => c?.status !== "0x1" && c?.status !== "0x0")) return null;
    out.push({ number: BigInt(b.number), time: BigInt(b.timestamp), calls: b.calls.map((c: any) => ({ ok: c.status === "0x1", out: said(c.returnData) ? BigInt(c.returnData.slice(0, 66)) : null })) });
  }
  return out;
}

/** What a try-out needs for one coin: its purchase, and how its money is counted. */
function trial(c: CoinToCheck, ethUsd: number | null) {
  const quote = c.pool?.quote, usdg = quote === USDG;
  if (!c.pool || (!usdg && quote !== WETH && quote !== NATIVE) || (!usdg && !ethUsd)) return null;
  const amount = usdg ? 10_000_000n : BigInt(Math.round((10 / ethUsd!) * 1e9)) * 1_000_000_000n, until = BigInt(Math.floor(Date.now() / 1000) + 3600), who: Address = `0x${randomBytes(20).toString("hex")}`, buy = swap(c, who, quote as Address, c.address as Address, amount, until);
  if (!buy) return null;
  const steps: Step[] = [...(quote === WETH ? [{ to: WETH, data: data("deposit"), value: amount }] : []), ...buy, { to: c.address, data: balance(c.address, who) }];
  const slot = keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [who, 1n]));
  const stateOverrides = { [who]: { balance: numberToHex(10n ** 21n) }, ...(usdg ? { [USDG]: { stateDiff: { [slot]: numberToHex(amount, { size: 32 }) } } } : {}) };
  const money: Step = quote === NATIVE ? { to: INFRA.multicall3, data: data("getEthBalance", [who]) } : { to: quote!, data: balance(quote!, who) };
  return { c, who, amount, until, steps, first: { stateOverrides, calls: steps.map(run(who)) }, money };
}
const simulate = (blocks: unknown[], at: string): Call => ["eth_simulateV1", [{ blockStateCalls: blocks, validation: false }, at]];
const SELL_SOURCE = "eth_simulateV1";

/** Where a sale is tried: a way in with next to nothing in it gives nothing back for ten dollars, and says nothing about the coin. */
const tried = (c: CoinToCheck): CoinToCheck => (c.way && (c.way.sizeUsd ?? 0) >= SHOWN_FROM_USD
  ? { ...c, pool: { address: c.way.pool, venue: "uniswap-v3", quote: c.way.quote, fee: c.way.fee, hook: null, spacing: null, coinFirst: c.address < c.way.quote } } : c);

export async function trySales(line: Pick<Line, "now">, all: readonly CoinToCheck[], ethUsd: number | null): Promise<Map<number, [CoinAnswer, string]>> {
  const coins = all.map(tried);
  await learnKeys(line, coins);
  const out = new Map<number, [CoinAnswer, string]>(), list = coins.flatMap((c) => { const t = trial(c, ethUsd); if (!t) out.set(c.id, ["unknown", "its pool is not one we can try"]); return t ? [t] : []; });
  if (!list.length) return out;
  const bought = await line.now(list.map((t) => simulate([t.first], "latest"))), next: { t: (typeof list)[number]; sell: Step[]; ask: Call; got: bigint; block: bigint }[] = [];
  list.forEach((t, i) => {
    const b = blocksOf(bought[i], [t.steps.length])?.[0], got = b?.calls.at(-1)!.out ?? null;
    // No answer from the chain says nothing about the coin: its last answer stands until it is too old.
    if (!b) return;
    if (b.calls.some((c) => !c.ok) || !got) return void out.set(t.c.id, ["unknown", "it could not even be bought in the try-out"]);
    const sell = swap(t.c, t.who, t.c.address as Address, t.c.pool!.quote as Address, got, t.until);
    if (sell) next.push({ t, sell, got, block: b.number, ask: simulate([t.first, { blockOverrides: { time: numberToHex(b.time + 60n) }, calls: [t.money, ...sell, t.money].map(run(t.who)) }], numberToHex(b.number - 1n)) });
  });
  const sold = next.length ? await line.now(next.map((n) => n.ask)) : [];
  next.forEach(({ t, sell, got, block }, i) => {
    const b = blocksOf(sold[i], [t.steps.length, sell.length + 2]);
    if (!b || b[0]!.number !== block || b[0]!.calls.at(-1)!.out !== got) return;
    const [before, ...rest] = b[1]!.calls, after = rest.pop()!;
    if (!before!.ok || before!.out === null || after.out === null) return;
    if (rest.some((c) => !c.ok)) return void out.set(t.c.id, ["no", "Uniswap's router could not sell it in the try-out"]);
    const back = Number(after.out - before!.out) / Number(t.amount);
    out.set(t.c.id, [back >= COMES_BACK ? "yes" : "no", `${Math.max(0, Math.floor(back * 100))}% came back`]);
  });
  return out;
}

// ── who can make more, or stop it ────────────────────────────────────────────

const codes = new Map<string, Omit<Read, "owner">>();
async function readCodes(line: Pick<Line, "now">, addresses: readonly string[]): Promise<void> {
  const news = [...new Set(addresses)].filter((a) => !codes.has(a));
  if (!news.length) return;
  const got = await line.now(news.map((a): Call => ["eth_getCode", [a, "latest"]]));
  const code = new Map(news.flatMap((a, i) => (typeof got[i] === "string" && (got[i] as string).length > 4 ? [[a, (got[i] as string).toLowerCase()] as const] : [])));
  const loose = [...code].filter(([, c]) => !pointsTo(c) && borrows(c)).map(([a]) => a), kept = loose.length ? await line.now(loose.flatMap((a) => SLOTS.map((s): Call => ["eth_getStorageAt", [a, s, "latest"]]))) : [];
  for (const [a, c] of code) {
    const i = loose.indexOf(a), k = i < 0 ? [] : kept.slice(i * SLOTS.length, (i + 1) * SLOTS.length);
    if (k.some((x) => !said(x))) continue;
    codes.set(a, { code: c, kept: i < 0 ? null : k.map((x) => BigInt(x as string) !== 0n) });
  }
}

// ── is the pool locked ───────────────────────────────────────────────────────

/** Lockers of the launchpads, by the hook on their pools. Neither has a function that lets a position go (sources and code read 2026-12-27). */
const V4_LOCKER: Record<string, string> = { "0xe5e702641ea86f4ae6cc3cdaed2b886f976be044": "0x267444d099b10fb5ed7c3cc7b7c767adca574952", "0xb496109611aafb4f4b3792fff19f7bc80e5d65cc": "0xa147624fd91da5586ed01506ddf598888e7a4631" };
/** The same for v3: they collect fees, and nothing else. */
const V3_LOCKERS = ["0x31ca5e101941a93a7dd6d0497928700625cf54b5", "0x7f03effbd7ceb22a3f80dd468f67ef27826acd85", "0x736d76699c26d0d966744cae304c000d471f7f35"];
const tick24 = (v: bigint) => Number(BigInt.asIntN(24, v));

/** How much of what is in the pool at this price is one position's. Null when the position lies beside the price. */
export function shareOf(tick: number, all: number, pos: { low: number; high: number; liquidity: number }): number | null {
  return all > 0 && tick >= pos.low && tick < pos.high ? Math.min(1, pos.liquidity / all) : null;
}
const verdict = (share: number | null): [CoinAnswer, string] => (share === null ? ["unknown", "the locked part lies beside today's price"] : [share >= LOCKED ? "yes" : "no", `${Math.floor(share * 100)}% locked by its launchpad`]);
const NO_LOCK: [CoinAnswer, string] = ["unknown", "no lock that we know"];

type Asks = { calls: To[]; then(r: (string | null)[]): Asks | [CoinAnswer, string] | null };
/** Null at the end: not everything was answered. */
function lockOf(c: CoinToCheck): Asks | [CoinAnswer, string] {
  const p = c.pool, coin = c.address;
  if (!p) return NO_LOCK;
  if (p.venue === "uniswap-v2") return { calls: [[p.address, encodeFunctionData({ abi: erc20Abi, functionName: "totalSupply" })], [p.address, balance(p.address, NATIVE)], [p.address, balance(p.address, DEAD)]], then: (r) => {
    if (r.some((x) => !x)) return null;
    const share = (word(r[1]!, 0) + word(r[2]!, 0)) / word(r[0]!, 0);
    return share >= LOCKED ? ["yes", `${Math.floor(share * 100)}% burnt`] : NO_LOCK;
  } };
  if (p.venue === "uniswap-v4") {
    const locker = V4_LOCKER[p.hook ?? ""], npm = UNISWAP.v4PositionManager;
    if (!locker) return NO_LOCK;
    return { calls: [ask(locker, "lockedPositions", [coin])], then: ([id]) => (!id ? null : BigInt(id) === 0n ? NO_LOCK : {
      calls: [ask(npm, "ownerOf", [BigInt(id)]), ask(npm, "getPositionLiquidity", [BigInt(id)]), ask(npm, "positionInfo", [BigInt(id)]), ask(UNISWAP.v4StateView, "getSlot0", [p.address]), ask(UNISWAP.v4StateView, "getLiquidity", [p.address])],
      then: (r) => {
        if (r.some((x) => !x)) return null;
        // The first 25 bytes say which pool the position is in, then the two ends.
        const info = BigInt(r[2]!.slice(0, 66));
        if (wordAddress(r[0]!, 0) !== locker || r[2]!.slice(0, 52) !== p.address.slice(0, 52)) return NO_LOCK;
        return verdict(shareOf(signed(r[3]!, 1), word(r[4]!, 0), { high: tick24(info >> 32n), low: tick24(info >> 8n), liquidity: word(r[1]!, 0) }));
      } }) };
  }
  if (p.venue !== "uniswap-v3") return NO_LOCK;
  const npm = UNISWAP.v3PositionManager.toLowerCase();
  return { calls: V3_LOCKERS.map((l) => ask(l, "getLaunchedToken", [coin])), then: (all) => {
    const i = all.findIndex((x) => x && words(x) >= 12 && wordAddress(x, 0) === coin && wordAddress(x, 3) === npm), l = all[i];
    if (!l) return NO_LOCK;
    const id = BigInt(`0x${l.slice(2 + 4 * 64, 2 + 5 * 64)}`);
    return { calls: [ask(npm, "ownerOf", [id]), ask(npm, "positions", [id]), ask(p.address, "slot0"), ask(p.address, "liquidity")], then: (r) => {
      if (r.some((x) => !x)) return null;
      const pos = r[1]!, pair = [wordAddress(pos, 2), wordAddress(pos, 3)];
      if (wordAddress(r[0]!, 0) !== V3_LOCKERS[i] || !pair.includes(coin) || !pair.includes(p.quote) || word(pos, 4) !== Math.round((p.fee ?? -1) * 1e6)) return NO_LOCK;
      return verdict(shareOf(signed(r[2]!, 1), word(r[3]!, 0), { low: signed(pos, 5), high: signed(pos, 6), liquidity: word(pos, 7) }));
    } };
  } };
}

// ── all four ─────────────────────────────────────────────────────────────────

/** What could be learnt about these coins. A question nobody answered is missing. */
export async function checkRobinhood(line: Pick<Line, "now" | "ride">, coins: readonly CoinToCheck[], ethUsd: number | null): Promise<Said[]> {
  const out: Said[] = [], add = (id: number, fact: CoinFactName, [answer, value]: [CoinAnswer, string | null], source: string) => out.push({ coinId: id, fact, answer, value, source });
  const parts = await Promise.allSettled([
    trySales(line, coins, ethUsd).then((m) => { for (const [id, v] of m) add(id, "sell", v, SELL_SOURCE); }),
    (async () => {
      await readCodes(line, coins.map((c) => c.address));
      const real = new Map(coins.map((c) => [c.id, pointsTo(codes.get(c.address)?.code ?? "") ?? c.address]));
      await readCodes(line, [...real.values()]);
      const shared = coins.filter((c) => real.get(c.id) !== c.address), got = await line.ride([...coins.map((c) => view(ask(c.address, "owner"))), ...shared.map((c): Call => ["eth_getStorageAt", [c.address, BEGUN, "latest"]])]);
      coins.forEach((c, i) => {
        const x = codes.get(real.get(c.id)!), begun = shared.includes(c) ? got[coins.length + shared.indexOf(c)] : "0x0";
        if (!x || got[i] === null || !/^0x[0-9a-f]+$/i.test(String(begun))) return;
        const lets = whatItLets({ ...x, owner: said(got[i]) ? wordAddress(got[i] as string, 0) : null, begun: BigInt(begun as string) !== 0n });
        add(c.id, "mint", lets.mint, "its code"); add(c.id, "stop", lets.stop, "its code");
      });
    })(),
    (async () => {
      let open = coins.map((c) => ({ c, step: lockOf(c) as ReturnType<Asks["then"]> }));
      while (open.length) {
        const more: { c: CoinToCheck; step: Asks }[] = [];
        for (const { c, step } of open) if (Array.isArray(step)) add(c.id, "lock", step, "its pool"); else if (step) more.push({ c, step });
        // Every coin's next questions in one.
        const got = more.length ? await together(line, more.flatMap((x) => x.step.calls)) : [];
        let i = 0;
        open = more.map(({ c, step }) => ({ c, step: step.then(got.slice(i, (i += step.calls.length))) }));
      }
    })(),
  ]);
  const fault = parts.find((p) => p.status === "rejected");
  if (fault && !out.length) throw fault.reason instanceof Refused ? fault.reason : new Error(String(fault.reason));
  return out;
}
