/**
 * ROBINHOOD CHAIN, READ ONCE FOR EVERYBODY: every trade and every new pool of
 * the exchanges and the launchpad the product knows, one bundled question every
 * two seconds.
 *
 * NOTHING TWICE AND NOTHING LEFT OUT. The trades of a stretch and the mark that
 * says how far it was read are saved in one transaction. At the chain's head
 * the last AGAIN blocks are read once more each time, for what an address said
 * late. The mark carries the hash of its block: when the chain has another
 * there, the trades of the last FAR_BACK blocks are taken back together with
 * the mark, and read anew.
 */
import { decodeFunctionResult, encodeFunctionData, parseAbi, type Hex } from "viem";
import { INFRA } from "../../../packages/core/src/chain";
import { coinText, type CoinClass } from "../../../packages/core/src/coins";
import { CHAINS } from "../../../packages/core/src/ids";
import { UNISWAP } from "../../../packages/core/src/protocols";
import { CASH, STOCK_BEACON, STOCK_TOKENS, USDG_DECIMALS } from "../../../packages/core/src/tokens";
import type { Db } from "../db";
import { poolId } from "../venues/uniswap-v4";
import { DYNAMIC_FEE_FLAG } from "../venues/v4-keys";
import * as E from "./events";
import type { FinderCtx, FinderPart } from "./parts";
import { FAILED, PastHead, Refused, TooWide, type Call } from "./rpc";
import * as S from "./store";

const CHAIN = CHAINS.robinhood;
/** Blocks read again each time (2.7 seconds), and after the chain changed its mind (4.5 minutes). */
export const AGAIN = 20, FAR_BACK = 2_000;
const BLOCKS_A_SECOND = 7.5;
/** Away for longer than this: what lies between is not worth reading, the finder begins anew. */
const TOO_LONG_S = 3 * S.DAY;
const NATIVE = `0x${"0".repeat(40)}`, USDG = CASH.USDG.toLowerCase(), WETH = CASH.WETH.toLowerCase();
const ETHER = new Set([NATIVE, WETH]), STOCKS = new Set(STOCK_TOKENS.filter((t) => t.kind !== "memecoin").map((t) => t.address.toLowerCase()));
/** Where a proxy keeps the beacon that tells it its code (ERC-1967), and where coins go that nobody can move again. */
const BEACON_SLOT = "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50", BURNED = "0x000000000000000000000000000000000000dead";
/**
 * What kind of thing this is. Robinhood's own tokens all hang on one beacon, and new ones come every month: our list alone
 * took GameStop for a memecoin. Anybody can hang a token there, so it says "no memecoin" and never "official". Null: it
 * calls itself one of them and does not even hang there.
 */
export function classOf(address: string, symbol: string | null, name: string | null, beacon: string | null): CoinClass | null {
  if (STOCKS.has(address) || beacon === STOCK_BEACON) return "stock";
  if (/robinhood\s+token/i.test(name ?? "")) return null;
  if (/\(ondo tokenized\)/i.test(name ?? "")) return "stock";
  return /^(?:w|cb|t|x|lz)?(?:BTC|ETH)$/i.test(symbol ?? "") ? "wrapped" : /^s?USD[a-z0-9₮]{0,3}$/i.test(symbol ?? "") ? "dollar" : "meme";
}
/** The launchpad's own hook on its grown-up pools. */
const LAUNCH_HOOK = "0x4e3468951d49f2eea976ed0d6e75ffcb44a9a544";
/** The farthest a question for the events of one address and one value may reach back: about 15 days. */
const HISTORY = 9_900_000;
/** A block that holds more events than an address gives at once is passed over after this many refusals. */
const HEAVY = 3;
/** Which pools of a coin an agent can use is asked again after this long, about this many coins with one question. */
const WAY_AGAIN_S = 6 * 3600, WAYS_AT_ONCE = 60;
/** Uniswap v3's own step between prices for each of the usual fees. */
const STEP: Readonly<Record<number, number>> = { 100: 1, 500: 10, 3000: 60, 10000: 200 };

const ABI = parseAbi([
  "struct Ask { address target; bool allowFailure; bytes callData; }", "struct Answer { bool success; bytes returnData; }",
  "function aggregate3(Ask[] asks) payable returns (Answer[] answers)", "function getEthBalance(address who) view returns (uint256)",
  "function token0() view returns (address)", "function token1() view returns (address)", "function factory() view returns (address)", "function fee() view returns (uint24)", "function tickSpacing() view returns (int24)",
  "function getPair(address a, address b) view returns (address)", "function getPool(address a, address b, uint24 fee) view returns (address)", "function poolByPair(address a, address b) view returns (address)",
  "function symbol() view returns (string)", "function name() view returns (string)", "function decimals() view returns (uint8)", "function totalSupply() view returns (uint256)", "function balanceOf(address who) view returns (uint256)",
  "function getReserves() view returns (uint256, uint256)", "function slot0() view returns (uint160, int24)", "function liquidity() view returns (uint128)", "function poolKeys(bytes25 id) view returns (address, address, uint24, int24, address)",
  "function getSlot0(bytes32 id) view returns (uint160, int24, uint24, uint24)", "function getLiquidity(bytes32 id) view returns (uint128)",
  "function getTickBitmap(bytes32 id, int16 word) view returns (uint256)", "function getTickLiquidity(bytes32 id, int24 tick) view returns (uint128, int128)",
]);
/** The other shape of the same question: some exchanges tell their pools apart by the step between prices, not by the fee. */
const BY_STEP = parseAbi(["function getPool(address a, address b, int24 step) view returns (address)"]);
type Ask = [to: string, data: Hex];
const ask = (to: string, functionName: string, args: readonly unknown[] = []): Ask => [to, encodeFunctionData({ abi: ABI, functionName, args } as never)];
const together = (asks: readonly Ask[]): Call => ["eth_call", [{ to: INFRA.multicall3, data: encodeFunctionData({ abi: ABI, functionName: "aggregate3", args: [asks.map(([target, callData]) => ({ target: target as Hex, allowFailure: true, callData }))] }) }, "latest"]];
/** Each answer, or null for a contract that has none. No answer at all is a fault: it must not look like "nobody there". */
function apart(result: unknown): (string | null)[] {
  if (typeof result !== "string" || result.length < 130) throw new Refused("no answer to a reading of the chain");
  return (decodeFunctionResult({ abi: ABI, functionName: "aggregate3", data: result as Hex }) as readonly { success: boolean; returnData: Hex }[]).map((a) => (a.success && a.returnData.length >= 66 ? a.returnData : null));
}
const text = (data: string | null, longest: number): string | null => {
  if (!data) return null;
  const bytes = Buffer.from(data.slice(2), "hex"), long = bytes.length >= 64 ? Number(BigInt(`0x${bytes.subarray(32, 64).toString("hex")}`)) : 0;
  return coinText(long > 0 && long < 500 ? bytes.subarray(64, 64 + long).toString("utf8") : bytes.toString("utf8"), longest);
};
const hex = (n: number) => `0x${n.toString(16)}`;

/** A pool seen for the first time, before its coin is known. */
interface Found { address: string; venue: string; a: string; b: string; fee: number | null; spacing: number | null; hook: string | null; goal: number | null; madeAt: number | null; creator: string | null; launchpad: string | null }
interface Block { number: string; hash: string; timestamp: string }

/** Which of two is the coin and which is the money? Null when neither is money, or both. */
export function sides(a: string, b: string): { coin: string; quote: string; coinFirst: boolean } | null {
  const rank = (x: string) => (x === USDG || ETHER.has(x) ? 2 : STOCKS.has(x) ? 1 : 0), ra = rank(a), rb = rank(b);
  return ra === rb ? null : ra > rb ? { coin: b, quote: a, coinFirst: false } : { coin: a, quote: b, coinFirst: true };
}
const decimalsOf = (quote: string) => (quote === USDG ? USDG_DECIMALS : 18);

export class RobinhoodReader implements FinderPart {
  readonly name = S.markOf(CHAIN);
  readonly everyMs = 2_000;
  private mark: S.Mark | null = null;
  private back = AGAIN;
  private near = false;
  /** Pools by address; null is one that is not ours. */
  private pools = new Map<string, S.KnownPool | null>();
  /** Pools nobody could say anything about just now, until when they are left alone, and for how long. */
  private later = new Map<string, { until: number; for: number }>();
  /** The block that was refused alone, and how often. */
  private heavy = { block: 0, times: 0 };
  /** When the pools were last asked what they hold. */
  private measured: number | null = null;
  private yard: string | null = null;
  private eth = 0;
  private stocks = new Map<string, number>();
  private busy = new Set<string>();
  private due = { slide: 0, day: 0, tidy: 0, yard: 0, measure: 0, ways: 0 };
  /** Over how many blocks the moves of coins are asked at once. */
  private moves = 600;
  private days = new Set<number>();
  private minute = "";
  private count = { trades: 0, late: 0, taken: 0, mended: 0, since: Date.now() };

  constructor(private readonly backHours = Number(process.env.MERRYMEN_FINDER_BACK_HOURS) || 24, private readonly clock = () => Date.now() / 1000) {}

  /** What one of these is worth in dollars now; null when nobody said. */
  private usd(quote: string): number | null {
    return quote === USDG ? 1 : ETHER.has(quote) ? this.eth || null : this.stocks.get(quote) ?? null;
  }
  private shape(p: S.PoolRow & { decimals: number }): E.Shape {
    return { coinFirst: p.coinFirst, coinDecimals: p.decimals, quoteDecimals: decimalsOf(p.quote), goal: p.goal };
  }

  async pass(ctx: FinderCtx): Promise<{ again: boolean; note: string }> {
    if (!this.mark) await this.begin(ctx);
    // One address refuses, or wants a shorter stretch: asked again at once, not after a pause.
    for (let tries = 0; ; tries++) {
      const at = ctx.line.pick();
      try { await this.step(ctx); break; } catch (e) { if (tries >= 5 || !(e instanceof TooWide || (e instanceof Refused && ctx.line.pick() !== at))) throw e; }
    }
    const now = this.mark!.at!, behind = this.clock() - now;
    // A reading that nobody waits for: with the next bundles, one of each kind at a time.
    this.aside(ctx, "traders", () => this.askTraders(ctx));
    if (this.clock() > this.due.measure) { this.due.measure = this.clock() + 8; this.aside(ctx, "measure", () => this.measure(ctx)); }
    if (this.clock() > this.due.ways) { this.due.ways = this.clock() + 20; this.aside(ctx, "ways", () => this.askWays(ctx)); }
    if (this.clock() > this.due.slide) {
      await ctx.write(async (db) => S.refreshNow(db, await S.busyCoins(db, CHAIN), now, this.mark!.since!));
      await this.readStocks(ctx, now);
      this.due.slide = this.clock() + 15;
    }
    if (this.clock() > this.due.day) {
      const from = this.clock();
      await ctx.write(async (db) => { await S.refreshDay(db, CHAIN, now, this.mark!.since!); await S.refreshNow(db, await S.busyCoins(db, CHAIN, true), now, this.mark!.since!); });
      this.due.day = this.clock() + Math.max(60, 20 * (this.clock() - from));
    }
    if (this.clock() > this.due.tidy) {
      for (const day of await S.dropOldDays(ctx.db, now)) ctx.say(`dropped ${day}`);
      this.due.tidy = this.clock() + 3600;
    }
    if (this.clock() > this.due.yard) { this.due.yard = this.clock() + 60; this.aside(ctx, "yard", () => this.findYard(ctx)); }
    return { again: behind > 30, note: this.health(ctx, behind) };
  }

  /** What a stock costs, for coins that are paid with one. */
  private async readStocks(ctx: FinderCtx, now: number): Promise<void> {
    this.stocks = new Map(((await ctx.db.prepare(`SELECT c.address, n.price FROM coin c JOIN coin_now n ON n.coin_id = c.id WHERE c.chain = ? AND c.class = 'stock' AND n.price > 0 AND n.price_at > ?`).all(CHAIN, now - S.DAY)) as { address: string; price: number }[]).map((r) => [r.address, r.price]));
  }

  private aside(ctx: FinderCtx, what: string, run: () => Promise<void>): void {
    if (this.busy.has(what)) return;
    this.busy.add(what);
    // Asked again in a moment by itself; a refused bundle is counted by the line, any other fault is said.
    void run().catch((e) => { if (!(e instanceof Refused || e instanceof TooWide)) ctx.say(`${what}: ${(e as Error)?.message ?? "failed"}`); }).finally(() => this.busy.delete(what));
  }

  /** Where it stands now, and what the last whole minute was like. */
  private health(ctx: FinderCtx, behind: number): string {
    const c = this.count, l = ctx.line.count, min = (Date.now() - c.since) / 60_000;
    if (min >= 1 || !this.minute) {
      this.minute = `${Math.round(c.trades / Math.max(min, 1 / 60))} trades a minute, ${c.late} late, ${c.taken} taken back, ${c.mended} prices mended, ${l.sent} requests, ${l.refused} refused, ${l.second} by the second address`;
      this.count = { trades: 0, late: 0, taken: 0, mended: 0, since: Date.now() };
      ctx.line.count = { sent: 0, refused: 0, second: 0 };
    }
    return `block ${this.mark!.block}, ${Math.round(behind)} s behind, ether $${this.eth.toFixed(2)}, pools measured ${this.measured === null ? "not yet" : `${Math.round(this.clock() - this.measured)} s ago`}; ${this.minute}`;
  }

  /** Where the last copy stopped, or some hours back when there is none. */
  private async begin(ctx: FinderCtx): Promise<void> {
    const old = await S.readMark(ctx.db, this.name);
    this.eth = old?.ethUsd ?? 0;
    await this.findYard(ctx);
    if (old?.block && old.at && old.hash && this.clock() - old.at < TOO_LONG_S) { await this.readStocks(ctx, old.at); this.mark = old; return; }
    if (old?.block) ctx.say(`away since ${new Date(old.at! * 1000).toISOString()}, too long to read it all: beginning anew`);
    const [head] = (await ctx.line.now([["eth_getBlockByNumber", ["latest", false]]])) as [Block | null];
    if (!head) throw new Refused("no newest block");
    const [from] = (await ctx.line.now([["eth_getBlockByNumber", [hex(Math.max(1, Number(head.number) - Math.round(this.backHours * 3600 * BLOCKS_A_SECOND))), false]]])) as [Block | null];
    if (!from) throw new Refused("no block to begin at");
    this.mark = { block: Number(from.number), hash: from.hash, at: Number(from.timestamp), since: Number(from.timestamp), ethUsd: this.eth };
    this.back = 0;
    ctx.say(`beginning at block ${this.mark.block}, ${this.backHours} hours back`);
  }

  /** What ether costs is read where most dollars stand against it. */
  private async findYard(ctx: FinderCtx): Promise<void> {
    const made = apart((await ctx.line.now([together([100, 500, 3000, 10000].map((fee) => ask(UNISWAP.v3Factory, "getPool", [WETH, USDG, fee])))]))[0]).map((r) => (r ? E.wordAddress(r, 0) : NATIVE)).filter((a) => a !== NATIVE);
    const got = apart((await ctx.line.now([together(made.flatMap((a) => [ask(USDG, "balanceOf", [a]), ask(a, "slot0")]))]))[0]);
    const best = made.map((a, i) => ({ a, usd: got[i * 2] ? E.word(got[i * 2]!, 0) : 0, slot: got[i * 2 + 1] })).sort((x, y) => y.usd - x.usd)[0];
    if (!best?.slot) throw new Refused("no pool of ether against dollars");
    this.yard = best.a;
    if (!this.eth) this.eth = E.priceOfRoot(E.root(best.slot, 0), YARD);
    this.due.yard = this.clock() + 3600;
  }

  // ── one stretch of blocks ──────────────────────────────────────────────────

  private async step(ctx: FinderCtx): Promise<void> {
    const mark = this.mark!, at = ctx.line.pick();
    // When so few blocks go into one question, reading the last ones again would take it all.
    const from = Math.max(1, mark.block! - (at.span > AGAIN ? this.back : 0) + 1), alone = at.span === 1 && !this.near;
    // Somebody filled this block on purpose. It is passed over, not waited for: what each pool costs is asked of the pool anyway.
    const over = alone && this.heavy.block === from && this.heavy.times >= HEAVY;
    if (over) ctx.say(`block ${from} is left out: no address gives that many events at once`);
    // Where the head is at the farthest. Asking for one block too many costs an empty answer; for too many of them, the address refuses.
    const head = mark.block! + Math.max(0, this.clock() - mark.at!) * 2 * BLOCKS_A_SECOND + 10;
    const to = this.near || head - from < at.span ? "latest" : hex(Math.max(mark.block! + 1, from + at.span - 1));
    const [top, logs, last] = (await ctx.line.bundle(at, [["eth_getBlockByNumber", [to, false]], ["eth_getLogs", [{ fromBlock: hex(from), toBlock: to, topics: [over ? [NOBODY] : E.TOPICS] }]], ["eth_getBlockByNumber", [hex(mark.block!), false]]])
      .catch((e) => {
        this.near = e instanceof PastHead;
        if (alone && e instanceof TooWide && !this.near) this.heavy = { block: from, times: this.heavy.block === from ? this.heavy.times + 1 : 1 };
        throw e;
      })) as [Block | null, E.Log[] | null, Block | null];
    this.near = false;
    // Asked for more blocks than there are: the next question goes to the head, wherever that is.
    if (!top && to !== "latest") { this.near = true; throw new PastHead("past the newest block"); }
    if (!top || !logs) throw new Refused("half an answer");
    // An address a few seconds behind the one asked before has nothing to say yet; one that stands still is left alone.
    if (Number(top.number) < mark.block!) { if (this.clock() - Number(top.timestamp) > 60) { ctx.line.leave(at); throw new Refused("an address that stands still"); } return; }
    if (!last) throw new Refused("half an answer");
    if (last.hash !== mark.hash) return this.stepBack(ctx, mark);
    const block = Number(top.number), time = Number(top.timestamp), long = block - mark.block!;
    const pace = long > 100 && time > mark.at! ? (time - mark.at!) / long : 1 / BLOCKS_A_SECOND;
    const timeOf = (l: E.Log) => Number(l.blockTimestamp ?? 0) || Math.min(time, Math.floor(time - (block - Number(l.blockNumber)) * pace));
    const mine = logs.filter((l) => Number(l.blockNumber) <= block).sort((x, y) => Number(x.blockNumber) - Number(y.blockNumber) || Number(x.logIndex) - Number(y.logIndex));
    await this.meet(ctx, mine, timeOf);

    const { swaps, states, eth } = this.trades(mine, timeOf);
    const next: S.Mark = { block, hash: top.hash, at: time, since: mark.since, ethUsd: eth };
    const got = await ctx.write(async (db) => {
      for (const day of new Set([...swaps.map((s) => Math.floor(s.at / S.DAY)), Math.floor(time / S.DAY) + 1])) await this.day(db, day);
      const main = await S.mainPools(db, [...new Set(swaps.map((s) => s.coinId))]);
      for (const s of swaps) s.main = (main.get(s.coinId) ?? s.poolId) === s.poolId;
      const done = await S.writeSwaps(db, CHAIN, from, block, swaps);
      await S.savePoolStates(db, states);
      await S.refreshNow(db, [...done.touched.keys()], time, mark.since!);
      await S.saveMark(db, this.name, next);
      return done;
    }).catch((e) => { this.days.clear(); throw e; });
    // Only what was saved is remembered.
    this.mark = next; this.eth = eth;
    // Blocks that were a minute old when they were read change no more.
    this.back = this.clock() - time > 60 ? 0 : AGAIN;
    this.count.trades += got.fresh.length;
    this.count.late += got.fresh.filter((s) => s.block <= mark.block!).length;
  }
  private async stepBack(ctx: FinderCtx, mark: S.Mark): Promise<void> {
    const [to] = (await ctx.line.now([["eth_getBlockByNumber", [hex(Math.max(1, mark.block! - FAR_BACK)), false]]])) as [Block | null];
    if (!to) throw new Refused("no block to go back to");
    ctx.say(`the chain has another block ${mark.block}: reading from ${Number(to.number)} anew`);
    const next: S.Mark = { ...mark, block: Number(to.number), hash: to.hash, at: Number(to.timestamp) };
    this.count.taken += await ctx.write(async (db) => { await S.saveMark(db, this.name, next); return S.takeBack(db, CHAIN, next); });
    this.mark = next; this.back = 0;
  }
  private async day(db: Db, day: number): Promise<void> {
    if (this.days.has(day)) return;
    await S.makeDay(db, "swap", day * S.DAY); await S.makeDay(db, "candle_1m", day * S.DAY);
    this.days.add(day);
  }

  /** The trades among these events, in the chain's order, with ether priced as it stood just then. */
  private trades(logs: readonly E.Log[], timeOf: (l: E.Log) => number): { swaps: S.SwapRow[]; states: S.PoolState[]; eth: number } {
    const swaps: S.SwapRow[] = [], states = new Map<number, S.PoolState>(), sync = new Map<string, [number, number]>(), orders = new Map<string, { i: number; who: string }[]>(), was = this.eth;
    for (const l of logs) if (l.topics[0] === E.TOPIC.userOp && E.ENTRYPOINTS.has(l.address.toLowerCase())) (orders.get(l.transactionHash) ?? orders.set(l.transactionHash, []).get(l.transactionHash)!).push({ i: Number(l.logIndex), who: E.topicAddress(l.topics[2]) });
    try {
      for (const l of logs) {
        const kind = l.topics[0], from = l.address.toLowerCase();
        if (kind === E.TOPIC.sync) { if (E.words(l.data) >= 2) sync.set(from, [E.word(l.data, 0), E.word(l.data, 1)]); continue; }
        if (kind === E.TOPIC.v3 && from === this.yard) { const t = E.rootTrade(l, YARD); if (t) this.eth = t.price; continue; }
        const p = this.pools.get(kind === E.TOPIC.v4 ? l.topics[1]! : from);
        if (!p || !SWAPS.has(kind!) || (kind === E.TOPIC.v4) !== (p.venue === "uniswap-v4") || (kind === E.TOPIC.buy || kind === E.TOPIC.sell) !== (p.goal !== null) || (kind === E.TOPIC.v4 && from !== E.V4_MANAGER)) continue;
        const shape = this.shape(p), usd = this.usd(p.quote), reserves = sync.get(from);
        const t = kind === E.TOPIC.v2 ? reserves ? E.pairTrade(l, reserves, shape) : null : p.goal !== null ? E.curveTrade(l, shape) : E.rootTrade(l, shape);
        if (!t || usd === null) continue;
        const at = timeOf(l), i = Number(l.logIndex);
        // A bundler carries the orders of others: the order that ends next after this trade is the one it belongs to.
        swaps.push({ block: Number(l.blockNumber), logIndex: i, at, coinId: p.coinId, poolId: p.id, buy: t.buy, coins: t.coins, usd: t.paid * usd, price: t.price * usd, main: true, trader: orders.get(l.transactionHash)?.find((o) => o.i > i)?.who ?? null, tx: l.transactionHash });
        states.set(p.id, { id: p.id, price: t.price * usd, priceAt: at, fee: t.fee });
      }
      return { swaps, states: [...states.values()], eth: this.eth };
    } finally { this.eth = was; }
  }

  // ── pools nobody met before ────────────────────────────────────────────────

  /** Learns every pool these events speak of: from the event that made it, from our table, or by asking the chain. Until it is known, nothing of the stretch is saved. */
  private async meet(ctx: FinderCtx, logs: readonly E.Log[], timeOf: (l: E.Log) => number): Promise<void> {
    const made = new Map<string, Found>(), traded = { pair: new Set<string>(), v4: new Set<string>(), curve: new Set<string>() };
    const none = { fee: null, spacing: null, hook: null, goal: null, creator: null, launchpad: null };
    for (const l of logs) {
      const kind = l.topics[0], from = l.address.toLowerCase(), ex = E.EXCHANGES.get(from), a = E.topicAddress(l.topics[1]), b = E.topicAddress(l.topics[2]);
      if (kind === E.TOPIC.launch && from === E.LAUNCHER && E.words(l.data) >= 3 && E.word(l.data, 2) > 0)
        made.set(b, { ...none, address: b, venue: "pons", a, b: E.wordAddress(l.data, 0), goal: E.word(l.data, 2), madeAt: timeOf(l), creator: E.topicAddress(l.topics[3]), launchpad: "pons" });
      else if (kind === E.TOPIC.madeV4 && from === E.V4_MANAGER) { const f = v4Found(l.topics[1]!, b, E.topicAddress(l.topics[3]), E.word(l.data, 0), E.signed(l.data, 1), E.wordAddress(l.data, 2), timeOf(l)); if (f) made.set(f.address, f); }
      else if (kind === E.TOPIC.madeV3 && ex?.kind === "v3" && E.words(l.data) >= 2) { const x = E.wordAddress(l.data, 1); made.set(x, { ...none, address: x, venue: ex.venue, a, b, fee: Number(l.topics[3]) / 1e6, spacing: E.signed(l.data, 0), madeAt: timeOf(l) }); }
      else if (kind === E.TOPIC.madeV2 && ex?.kind === "v2") { const x = E.wordAddress(l.data, 0); made.set(x, { ...none, address: x, venue: ex.venue, a, b, fee: 0.003, madeAt: timeOf(l) }); }
      else if (kind === E.TOPIC.v4 && from === E.V4_MANAGER) traded.v4.add(l.topics[1]!);
      else if (kind === E.TOPIC.v3 || kind === E.TOPIC.v2) { if (from !== this.yard) traded.pair.add(from); }
      else if (kind === E.TOPIC.buy || kind === E.TOPIC.sell) traded.curve.add(from);
    }
    const news = new Set([...made.keys(), ...traded.pair, ...traded.v4, ...traded.curve].filter((a) => !this.pools.has(a) && !this.away(a)));
    if (!news.size) return;
    if (this.pools.size > 200_000) this.pools.clear();
    if (this.later.size > 20_000) this.later.clear();
    for (const p of await S.poolsAt(ctx.db, CHAIN, [...news])) { this.pools.set(p.address, p); news.delete(p.address); }
    const open = (s: Iterable<string>) => [...s].filter((a) => news.has(a) && !made.has(a));
    const found = [...made.values()].filter((f) => news.has(f.address));
    found.push(...(await this.askPairs(ctx, open(traded.pair))), ...(await this.askV4(ctx, open(traded.v4))), ...(await this.askCurves(ctx, open(traded.curve))));
    await this.adopt(ctx, found);
    for (const a of news) if (!this.pools.has(a) && !this.away(a)) this.pools.set(a, null);
  }

  private away(a: string): boolean { return (this.later.get(a)?.until ?? 0) > this.clock(); }
  /** "No answer" may only mean that an address is a moment behind: asked again soon, then ever more seldom. */
  private wait(a: string, first = 5): void { const before = this.later.get(a)?.for, long = before ? Math.min(before * 2, 3600) : first; this.later.set(a, { until: this.clock() + long, for: long }); }

  /** Many readings in few questions. `send` takes the first try; what failed is asked apart, now. */
  private async many(ctx: FinderCtx, asks: Ask[], send = (calls: Call[]) => ctx.line.now(calls)): Promise<(string | null)[]> {
    const out: (string | null)[] = [];
    for (let i = 0; i < asks.length; i += 500) { const part = asks.slice(i, i + 500), [r] = await send([together(part)]); out.push(...(r === FAILED ? await this.split(ctx, part) : apart(r))); }
    return out;
  }
  /** One contract that burns all the gas takes the whole question with it. So: twenty smaller ones, until it stands alone, and only that one has no answer. */
  private async split(ctx: FinderCtx, asks: Ask[]): Promise<(string | null)[]> {
    if (asks.length === 1) return [null];
    const out: (string | null)[] = [], size = Math.ceil(asks.length / 20), parts = Array.from({ length: Math.ceil(asks.length / size) }, (_, i) => asks.slice(i * size, (i + 1) * size)), got = await ctx.line.now(parts.map(together));
    for (const [i, part] of parts.entries()) out.push(...(got[i] === FAILED ? await this.split(ctx, part) : apart(got[i])));
    return out;
  }
  private async askPairs(ctx: FinderCtx, list: string[]): Promise<Found[]> {
    const r = await this.many(ctx, list.flatMap((a) => ["token0", "token1", "factory", "fee", "tickSpacing"].map((f) => ask(a, f))));
    const says = list.flatMap((address, i) => {
      const [a, b, f, fee, step] = r.slice(i * 5, i * 5 + 5), ex = f ? E.EXCHANGES.get(E.wordAddress(f, 0)) : undefined;
      if (!f || (ex && (!a || !b))) this.wait(address);
      if (!a || !b || !ex) return [];
      return [{ address, ex, factory: E.wordAddress(f!, 0), a: E.wordAddress(a, 0), b: E.wordAddress(b, 0), fee: fee ? E.word(fee, 0) : 0, spacing: step ? E.signed(step, 0) : 0 }];
    });
    // A contract can say anything of itself. The exchange says whether it is one of its own.
    const own = await this.many(ctx, says.flatMap((s): Ask[] => [ask(s.factory, "getPair", [s.a, s.b]), ask(s.factory, "getPool", [s.a, s.b, s.fee]),
      [s.factory, encodeFunctionData({ abi: BY_STEP, functionName: "getPool", args: [s.a as Hex, s.b as Hex, s.spacing] })], ask(s.factory, "poolByPair", [s.a, s.b])]));
    return says.filter((s, i) => {
      const named = own.slice(i * 4, i * 4 + 4).flatMap((x) => (x && E.wordAddress(x, 0) !== NATIVE ? [E.wordAddress(x, 0)] : []));
      if (!named.length) this.wait(s.address);
      return named.includes(s.address);
    })
      .map((s) => ({ address: s.address, venue: s.ex.venue, a: s.a, b: s.b, fee: s.ex.kind === "v2" ? 0.003 : s.fee / 1e6, spacing: s.spacing || null, hook: null, goal: null, madeAt: null, creator: null, launchpad: null }));
  }
  private async askV4(ctx: FinderCtx, ids: string[]): Promise<Found[]> {
    const r = await this.many(ctx, ids.map((id) => ask(UNISWAP.v4PositionManager, "poolKeys", [id.slice(0, 52)])));
    // Only pools that somebody filled through the usual contract are written there. The others are looked up where they were made.
    const said = (k: string | null | undefined) => !!k && E.words(k) >= 5 && E.signed(k, 3) > 0, rest = ids.filter((_, i) => !said(r[i]));
    return [...ids.flatMap((id, i) => { const k = r[i]; return said(k) ? v4Found(id, E.wordAddress(k!, 0), E.wordAddress(k!, 1), E.word(k!, 2), E.signed(k!, 3), E.wordAddress(k!, 4), null) ?? [] : []; }),
      ...(await this.history(ctx, UNISWAP.v4PoolManager, rest, (id) => [E.TOPIC.madeV4, id])).flatMap(({ l, at }) => v4Found(l.topics[1]!, E.topicAddress(l.topics[2]), E.topicAddress(l.topics[3]), E.word(l.data, 0), E.signed(l.data, 1), E.wordAddress(l.data, 2), at) ?? [])];
  }
  /** The event that made each of these, up to 15 days back. When no address says it now, that pool is left out and asked for again later: one old pool does not hold up all the others. */
  private async history(ctx: FinderCtx, address: string, list: string[], topics: (a: string) => (string | null)[]): Promise<{ l: E.Log; at: number | null }[]> {
    const top = this.mark!.block!, r = await ctx.line.far(list.map((a) => ["eth_getLogs", [{ address, fromBlock: hex(Math.max(1, top - HISTORY)), toBlock: hex(top), topics: topics(a) }]]));
    const logs = r.flatMap((x) => (Array.isArray(x) ? (x as E.Log[]).slice(0, 1) : [])), open = list.filter((_, i) => !Array.isArray(r[i]));
    for (const a of open) this.wait(a, 60);
    if (open.length) ctx.say(`${open.length} old pools left out for a while: no address says where they come from`);
    const when = (await ctx.line.now(logs.map((l) => ["eth_getBlockByNumber", [l.blockNumber, false]]))) as (Block | null)[];
    return logs.map((l, i) => ({ l, at: when[i] ? Number(when[i]!.timestamp) : null }));
  }
  private async askCurves(ctx: FinderCtx, list: string[]): Promise<Found[]> {
    const got = await this.history(ctx, E.LAUNCHER, list, (a) => [E.TOPIC.launch, null, `0x${a.slice(2).padStart(64, "0")}`]);
    return got.filter(({ l }) => E.words(l.data) >= 3 && E.word(l.data, 2) > 0).map(({ l, at }) => ({ address: E.topicAddress(l.topics[2]), venue: "pons", a: E.topicAddress(l.topics[1]), b: E.wordAddress(l.data, 0), fee: null, spacing: null, hook: null, goal: E.word(l.data, 2), madeAt: at, creator: E.topicAddress(l.topics[3]), launchpad: "pons" }));
  }

  /** Writes new pools and their coins down, with what the coins say of themselves. A coin without decimals has no price and is left out; one that said nothing at all is asked again. */
  private async adopt(ctx: FinderCtx, found: readonly Found[]): Promise<void> {
    const list = found.flatMap((f) => { const s = sides(f.a, f.b); return s ? [{ ...f, ...s }] : []; });
    if (!list.length) return;
    const coins = [...new Set(list.map((f) => f.coin))], r = await this.many(ctx, coins.flatMap((c) => ["symbol", "name", "decimals", "totalSupply"].map((f) => ask(c, f))));
    const slots = await ctx.line.now(coins.map((c): Call => ["eth_getStorageAt", [c, BEACON_SLOT, "latest"]]));
    if (slots.some((x) => typeof x !== "string")) throw new Refused("no address says what these coins hang on");
    const about = new Map(coins.map((address, i) => {
      const [sym, called, dec, all] = r.slice(i * 4, i * 4 + 4), decimals = dec ? E.word(dec, 0) : null, from = list.filter((f) => f.coin === address), symbol = text(sym!, 32), name = text(called!, 64);
      return [address, { chain: CHAIN, address, symbol, name, decimals: decimals !== null && decimals <= 36 ? decimals : null, supply: all && decimals !== null ? E.word(all, 0) / 10 ** decimals : null,
        creator: from.find((f) => f.creator)?.creator ?? null, launchpad: from.find((f) => f.launchpad)?.launchpad ?? null, class: classOf(address, symbol, name, `0x${String(slots[i]).slice(-40).toLowerCase()}`), firstSeen: Math.floor(this.clock()) }];
    }));
    const ours = list.filter((f) => about.get(f.coin)!.decimals !== null && about.get(f.coin)!.class !== null);
    const mute = new Set(coins.filter((c, i) => !r[i * 4 + 2] || about.get(c)!.class === null));
    for (const f of list) if (mute.has(f.coin)) this.wait(f.address);
    await ctx.write(async (db) => {
      const ids = await S.saveCoins(db, [...new Set(ours.map((f) => f.coin))].map((c) => ({ ...about.get(c)!, class: about.get(c)!.class! })));
      await S.savePools(db, ours.map((f) => ({ chain: CHAIN, address: f.address, coinId: ids.get(f.coin)!, venue: f.venue, fee: f.fee, hook: f.hook, quote: f.quote, coinFirst: f.coinFirst, spacing: f.spacing, goal: f.goal, madeAt: f.madeAt })));
    });
    for (const p of await S.poolsAt(ctx.db, CHAIN, ours.map((f) => f.address))) this.pools.set(p.address, p);
  }

  // ── with the bundles that are sent anyway ──────────────────────────────────

  /** WHO STOOD BEHIND THE TRADES: whoever had more of the coin after the transaction (a purchase), or less of it (a sale). One question
   * about the moves of the coins just traded says it for all of them. To ask for each transaction apart cost two hundred times as much and
   * named the sender, who is somebody else whenever a service carries the order. What nobody kept was only carried from one pool to another. */
  private async askTraders(ctx: FinderCtx): Promise<void> {
    const open = await S.swapsOfNobody(ctx.db, CHAIN, this.mark!.at! - S.SWAP_DAYS * S.DAY, 3000);
    if (!open.length) return;
    // The newest trades, and the newest ones behind those: what an hour without us left open gets its turn too.
    const parts: S.OpenSwap[][] = [];
    for (let rest = open; rest.length && parts.length < 2;) {
      const from = rest[0]!.block - this.moves, near = rest.filter((s) => s.block > from), coins = new Set([...new Set(near.map((s) => s.coin))].slice(0, 300));
      parts.push(near.filter((s) => coins.has(s.coin))); rest = rest.filter((s) => s.block <= from);
    }
    const [seen, ...got] = await ctx.line.ride([["eth_getBlockByNumber", [hex(open[0]!.block), false]], ...parts.map((p): Call => ["eth_getLogs", [{ address: [...new Set(p.map((s) => s.coin))], fromBlock: hex(p.at(-1)!.block), toBlock: hex(p[0]!.block), topics: [E.MOVED] }]])]);
    // An address that is a moment behind has not seen these blocks: its silence would make nobody of everybody.
    if (!seen || seen === FAILED) return;
    this.moves = got.every(Array.isArray) ? Math.min(3000, Math.ceil(this.moves * 1.5)) : Math.max(1, Math.floor(this.moves / 2));
    const part = parts.flatMap((p, i) => (Array.isArray(got[i]) ? p : []));
    if (!part.length) return;
    const net = new Map<string, Map<string, bigint>>(), houses = await S.poolAddresses(ctx.db, part.map((s) => s.coinId));
    for (const l of got.flatMap((g) => (Array.isArray(g) ? (g as E.Log[]) : []))) {
      if (l.topics.length !== 3 || E.words(l.data) < 1) continue;
      const key = l.transactionHash + l.address.toLowerCase(), all = net.get(key) ?? net.set(key, new Map()).get(key)!, much = BigInt(l.data.slice(0, 66));
      for (const [who, by] of [[E.topicAddress(l.topics[1]), -much], [E.topicAddress(l.topics[2]), much]] as const) all.set(who, (all.get(who) ?? 0n) + by);
    }
    const nobody = (a: string) => a === E.V4_MANAGER || a === BURNED || a === NATIVE || houses.has(a) || this.pools.has(a);
    const who = part.map((s) => {
      let best: string = NATIVE, most = 0n;
      for (const [a, by] of net.get(s.tx + s.coin) ?? []) { const much = s.buy ? by : -by; if (much > most && !nobody(a)) { best = a; most = much; } }
      return { tx: s.tx, coinId: s.coinId, buy: s.buy, trader: best };
    });
    await ctx.write(async (db) => S.refreshNow(db, [...(await S.saveTraders(db, CHAIN, part.at(-1)!.at, who)).keys()], this.mark!.at!, this.mark!.since!));
  }

  /** THE WAY IN: a coin may trade a lot and still have no pool an agent can use, or one that nobody traded in since we look. The exchange says which. */
  private async askWays(ctx: FinderCtx): Promise<void> {
    const at = this.mark!.at!, list = await S.coinsToAskWays(ctx.db, CHAIN, at - WAY_AGAIN_S, WAYS_AT_ONCE), kinds = [USDG, WETH].flatMap((quote) => S.WAY_FEES.map((fee) => ({ quote, fee })));
    if (!list.length) return;
    const got = await this.many(ctx, list.flatMap((c) => kinds.map((k) => ask(UNISWAP.v3Factory, "getPool", [c.address, k.quote, k.fee]))), (calls) => ctx.line.ride(calls));
    const told = list.map((c, i) => ({ c, says: got.slice(i * kinds.length, (i + 1) * kinds.length) })).filter(({ says }) => says.every((x) => x !== null));
    const pools = told.flatMap(({ c, says }) => says.flatMap((x, i) => { const address = E.wordAddress(x!, 0), { quote, fee } = kinds[i]!;
      return address === NATIVE ? [] : [{ chain: CHAIN, address, coinId: c.id, venue: "uniswap-v3", fee: fee / 1e6, hook: null, quote, coinFirst: c.address < quote, spacing: STEP[fee]!, goal: null, madeAt: null }]; }));
    await ctx.write(async (db) => { await S.savePools(db, pools); await S.saveWaysAsked(db, told.map(({ c }) => c.id), at); });
    // What they hold is measured with the next ones; until then nobody knows it.
    for (const p of await S.poolsAt(ctx.db, CHAIN, pools.map((x) => x.address))) this.pools.set(p.address, p);
  }

  /** How much money each pool holds, and what it really costs there: asked of the chain, which is right when a trade was missed. */
  private async measure(ctx: FinderCtx): Promise<void> {
    const list = await S.poolsToMeasure(ctx.db, CHAIN, this.mark!.at!, 120);
    if (!list.length) { this.measured = this.clock(); return; }
    const read = (asks: Ask[]) => this.many(ctx, asks, (calls) => ctx.line.ride(calls));
    const plan = list.map((p): Ask[] => [ask(p.coin, "totalSupply"), ...(p.goal !== null ? [ask(p.address, "getReserves"), p.quote === NATIVE ? ask(INFRA.multicall3, "getEthBalance", [p.address]) : ask(p.quote, "balanceOf", [p.address])]
      : p.venue === "uniswap-v4" ? [ask(UNISWAP.v4StateView, "getSlot0", [p.address]), ask(UNISWAP.v4StateView, "getLiquidity", [p.address])]
        : p.spacing === null ? [ask(p.address, "getReserves")] : [ask(p.address, "slot0"), ask(p.address, "liquidity"), ask(p.quote, "balanceOf", [p.address])]), ask(p.coin, "balanceOf", [BURNED])]);
    const flat = await read(plan.flat()), at = this.mark!.at!;
    let i = 0;
    const seen = list.map((p, k) => ({ p, r: flat.slice(i, i += plan[k]!.length) }));
    const ticks = await this.ticks(read, seen.filter((s) => s.p.venue === "uniswap-v4" && s.r[1] && s.r[2]).map(({ p, r }) => ({ p, tick: E.signed(r[1]!, 1) })));
    const states = seen.map(({ p, r }): S.PoolState => {
      const shape = this.shape(p), usd = this.usd(p.quote), [, a, b, c] = r;
      let price: number | null = null, money: number | null = null;
      if (p.goal !== null) { if (a) { const all = E.word(a, 0); price = E.curvePriceAt(all, p.goal, shape); money = b ? Math.min(Math.max(0, all - E.curveStart(p.goal)), E.word(b, 0)) : null; } }
      else if (p.venue === "uniswap-v4") {
        const sp = a ? E.root(a, 0) : 0, t = ticks.get(p.id);
        if (sp > 0) { price = E.priceOfRoot(sp, shape); money = t && b ? E.moneyBelow({ root: sp, tick: E.signed(a!, 1), liquidity: E.word(b, 0) }, t.net, p.coinFirst, t.whole) : null; }
      } else if (p.spacing === null) {
        if (a && E.words(a) >= 2) { const x = [E.word(a, 0), E.word(a, 1)] as const; money = x[p.coinFirst ? 1 : 0]; const coins = x[p.coinFirst ? 0 : 1]; price = coins > 0 ? (money / 10 ** shape.quoteDecimals) / (coins / 10 ** shape.coinDecimals) : null; }
      } else {
        // What stands in the pool, but no more than what its present range could pay if it went on for ever: money that lies elsewhere buys nothing here.
        const sp = a ? E.root(a, 0) : 0;
        if (sp > 0) { price = E.priceOfRoot(sp, shape); money = b && c ? Math.min(E.word(c, 0), E.word(b, 0) * (p.coinFirst ? sp : 1 / sp)) : null; }
        // Made and never opened: nothing can be bought there, and that is known.
        else if (a) money = 0;
      }
      const now = price !== null && usd !== null && Number.isFinite(price) && price > 0 ? price * usd : null;
      if (now !== null && p.price !== null && Math.abs(now / p.price - 1) > 0.03 && p.priceAt! < at - 10) this.count.mended++;
      // Only dollars and ether are counted as money, twice.
      return { id: p.id, price: now, priceAt: at, sizeUsd: money !== null && usd !== null && (p.quote === USDG || ETHER.has(p.quote)) ? (2 * money / 10 ** shape.quoteDecimals) * usd : null, sizeAt: p.venue === "uniswap-v4" && r[1] && r[2] && !ticks.has(p.id) ? null : at };
    });
    const supply = seen.flatMap(({ p, r }) => (r[0] ? [{ id: p.coinId, supply: Math.max(0, E.word(r[0], 0) - (r.at(-1) ? E.word(r.at(-1)!, 0) : 0)) / 10 ** p.decimals }] : []));
    await ctx.write(async (db) => {
      await S.savePoolStates(db, states);
      await db.prepare(`UPDATE coin c SET supply = x.supply FROM jsonb_to_recordset(?::jsonb) AS x (id bigint, supply float8) WHERE c.id = x.id AND c.supply IS DISTINCT FROM x.supply`).run(JSON.stringify(supply));
      await S.refreshNow(db, [...new Set(list.map((p) => p.coinId))], this.mark!.at!, this.mark!.since!);
    });
    this.measured = this.clock();
  }
  /** Where the ranges of v4 pools begin and end, below today's price. At most 900 readings for each of the two questions; who finds no room is not in the answer and waits for the next time; null is a pool that did not say. */
  private async ticks(read: (asks: Ask[]) => Promise<(string | null)[]>, pools: readonly { p: S.KnownPool; tick: number }[]): Promise<Map<number, { net: Map<number, number>; whole: boolean } | null>> {
    const out = new Map<number, { net: Map<number, number>; whole: boolean } | null>(), asked: { p: S.KnownPool; word: number }[] = [];
    for (const { p, tick } of pools) {
      const s = p.spacing!, [lo, hi] = p.coinFirst ? [tick - E.FALL_TICKS, tick] : [tick, tick + E.FALL_TICKS], first = Math.floor(Math.floor(lo / s) / 256), last = Math.floor(Math.floor(hi / s) / 256);
      if (asked.length + last - first >= 900) continue;
      out.set(p.id, { net: new Map(), whole: true });
      for (let w = first; w <= last; w++) asked.push({ p, word: w });
    }
    const maps = await read(asked.map(({ p, word }) => ask(UNISWAP.v4StateView, "getTickBitmap", [p.address, word]))), at = new Map(pools.map((x) => [x.p.id, x.tick]));
    const marks: { p: S.KnownPool; tick: number }[] = [];
    maps.forEach((m, i) => {
      const { p, word } = asked[i]!, here = at.get(p.id)!;
      if (!m) { out.set(p.id, null); return; }
      for (let bits = BigInt(m), n = 0; bits > 0n; bits >>= 1n, n++) if (bits & 1n) {
        const tick = (word * 256 + n) * p.spacing!;
        if (p.coinFirst ? tick <= here && tick > here - E.FALL_TICKS : tick > here && tick <= here + E.FALL_TICKS) marks.push({ p, tick });
      }
    });
    marks.sort((x, y) => Math.abs(x.tick - at.get(x.p.id)!) - Math.abs(y.tick - at.get(y.p.id)!));
    for (const { p } of marks.splice(900)) { const o = out.get(p.id); if (o) o.whole = false; }
    const nets = await read(marks.map(({ p, tick }) => ask(UNISWAP.v4StateView, "getTickLiquidity", [p.address, tick])));
    nets.forEach((n, i) => { const { p, tick } = marks[i]!; if (n) out.get(p.id)?.net.set(tick, E.signed(n, 1)); else out.set(p.id, null); });
    return out;
  }
}

/** An event nobody writes. */
const NOBODY = `0x${"0".repeat(64)}`;
const SWAPS: ReadonlySet<string> = new Set([E.TOPIC.v2, E.TOPIC.v3, E.TOPIC.v4, E.TOPIC.buy, E.TOPIC.sell]);
/** Ether against dollars, as if ether were the coin. */
const YARD: E.Shape = { coinFirst: WETH < USDG, coinDecimals: 18, quoteDecimals: USDG_DECIMALS, goal: null };
/** A v4 pool from its key, when the key really makes that id. */
function v4Found(id: string, a: string, b: string, fee: number, spacing: number, hook: string, madeAt: number | null): Found | null {
  if (spacing <= 0 || poolId({ currency0: a as Hex, currency1: b as Hex, fee, tickSpacing: spacing, hooks: hook as Hex }).toLowerCase() !== id.toLowerCase()) return null;
  return { address: id, venue: "uniswap-v4", a, b, fee: fee === DYNAMIC_FEE_FLAG ? null : fee / 1e6, spacing, hook: hook === NATIVE ? null : hook, goal: null, madeAt, creator: null, launchpad: hook === LAUNCH_HOOK ? "pons" : null };
}
