/**
 * WHAT THE EVENTS OF ROBINHOOD CHAIN SAY, without asking anybody: which pool,
 * how much went in and out, and the pool's own price after the trade. The
 * arithmetic of the pools was checked against 293,998 real trades (v3) and
 * against the reserves of the launch curves, whatever they are paid in.
 */
import { ENTRYPOINT } from "../../../packages/core/src/chain";
import { UNISWAP } from "../../../packages/core/src/protocols";
import { PONS_LAUNCH_TOPIC, PONS_V2_FACTORY } from "../venues/pons";
import { PONS_BUY_TOPIC, PONS_SELL_TOPIC } from "../venues/pons-activity";
import { V4_INITIALIZE_TOPIC } from "../venues/v4-keys";

export interface Log { address: string; topics: string[]; data: string; blockNumber: string; logIndex: string; transactionHash: string; blockTimestamp?: string }

export const TOPIC = {
  v3: "0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67",
  v2: "0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822",
  /** The reserves of a v2 pair, said just before its trade. */
  sync: "0x1c411e9a96e071241c2f21f7726b17ae89e3cab4c78be50e062b03a9fffbbad1",
  v4: "0x40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f",
  buy: PONS_BUY_TOPIC, sell: PONS_SELL_TOPIC,
  madeV2: "0x0d3648bd0f6ba80134a33ba9275ac585d9d315f0ad8355cddefde31afa28d0e9",
  madeV3: "0x783cca1c0412dd0d695e784568c96da2e9c22ff989357a2e8b1d9b2b4e6b7118",
  madeV4: V4_INITIALIZE_TOPIC, launch: PONS_LAUNCH_TOPIC,
  /** Whose order a bundler carried: EntryPoint's UserOperationEvent. */
  userOp: "0x49628fd1471006c1482da88028e9ce4dbb080b815c9b0344d39e5a8e6ec1419f",
} as const;
export const TOPICS: readonly string[] = Object.values(TOPIC);
/** A coin moved from one address to another. Asked apart, and only for the coins that were just traded. */
export const MOVED = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
export const ENTRYPOINTS: ReadonlySet<string> = new Set(Object.values(ENTRYPOINT).map((a) => a.toLowerCase()));
export const V4_MANAGER = UNISWAP.v4PoolManager.toLowerCase(), LAUNCHER = PONS_V2_FACTORY.toLowerCase();

/** The exchanges whose pools count. A pool is one of theirs only when the exchange itself says so (`getPool`, `getPair`): anybody can write an event that looks like a trade. */
export const EXCHANGES: ReadonlyMap<string, { venue: string; kind: "v2" | "v3" }> = new Map([
  [UNISWAP.v3Factory.toLowerCase(), { venue: "uniswap-v3", kind: "v3" }], [UNISWAP.v2Factory.toLowerCase(), { venue: "uniswap-v2", kind: "v2" }],
  ["0xc63d7338c178e805c544b8f897066bd3bbcbe136", { venue: "aerodrome", kind: "v3" }], ["0xe0c4ceb92d08ca985bb70fe0a22feb121a9854a8", { venue: "ramses", kind: "v3" }],
  ["0x1ac9db4a2608ba45d6127b1737949b51bb54b7f3", { venue: "up", kind: "v3" }], ["0x16494a80e08bcb9285d87b67149d7b01774d82f8", { venue: "alandale", kind: "v3" }],
  ["0xe51960f1b45f1c9fb6d166e6a884f866fc70433b", { venue: "sushiswap", kind: "v3" }],
]);

const raw = (data: string, i: number) => BigInt(`0x${data.slice(2 + i * 64, 66 + i * 64) || "0"}`);
/** Word `i`, read as a number that may stand below zero. */
export const signed = (data: string, i: number): number => { const v = raw(data, i); return Number(v >> 255n ? v - (1n << 256n) : v); };
export const word = (data: string, i: number): number => Number(raw(data, i));
export const wordAddress = (data: string, i: number) => `0x${data.slice(26 + i * 64, 66 + i * 64)}`.toLowerCase();
export const topicAddress = (t: string | undefined) => `0x${(t ?? "").slice(-40)}`.toLowerCase();
const X96 = 2 ** 96;
export const root = (data: string, i: number) => Number(raw(data, i)) / X96;
export const words = (data: string) => Math.floor((data.length - 2) / 64);

/** Everything about a pool that arithmetic needs. */
export interface Shape {
  /** Is the coin the first of the two? */
  coinFirst: boolean;
  coinDecimals: number; quoteDecimals: number;
  /** A launch curve's goal, in raw units of its money. */
  goal: number | null;
}
/** One trade, in whole coins and whole units of what the coin is paid with. `price` is the pool's after it. */
export interface Trade { buy: boolean; coins: number; paid: number; price: number; fee: number | null }

/** The price of one whole coin, from the root of the pool's own price. */
export const priceOfRoot = (sp: number, p: Shape): number => {
  const q = sp * sp * 10 ** (p.coinFirst ? p.coinDecimals - p.quoteDecimals : p.quoteDecimals - p.coinDecimals);
  return p.coinFirst ? q : 1 / q;
};
const sane = (t: Trade): Trade | null => (t.coins > 0 && t.paid > 0 && t.price > 0 && Number.isFinite(t.price) && Number.isFinite(t.coins) && Number.isFinite(t.paid) ? t : null);

/** A v3 or a v4 trade. v3 says what the pool got, v4 what the trader got: opposite signs. */
export function rootTrade(l: Pick<Log, "topics" | "data">, p: Shape): Trade | null {
  if (words(l.data) < 5) return null;
  const v4 = l.topics[0] === TOPIC.v4, sign = v4 ? -1 : 1, a = [signed(l.data, 0) * sign, signed(l.data, 1) * sign] as const;
  const coin = a[p.coinFirst ? 0 : 1], quote = a[p.coinFirst ? 1 : 0];
  if (coin * quote >= 0) return null;
  return sane({ buy: coin < 0, coins: Math.abs(coin) / 10 ** p.coinDecimals, paid: Math.abs(quote) / 10 ** p.quoteDecimals, price: priceOfRoot(root(l.data, 2), p), fee: v4 && words(l.data) > 5 ? word(l.data, 5) / 1e6 : null });
}
/** A v2 trade, with the reserves its `Sync` said. */
export function pairTrade(l: Pick<Log, "data">, reserves: readonly [number, number], p: Shape): Trade | null {
  if (words(l.data) < 4) return null;
  const net = [word(l.data, 0) - word(l.data, 2), word(l.data, 1) - word(l.data, 3)] as const, c = p.coinFirst ? 0 : 1, q = 1 - c;
  const coin = net[c]!, quote = net[q]!;
  if (coin * quote >= 0) return null;
  return sane({ buy: coin < 0, coins: Math.abs(coin) / 10 ** p.coinDecimals, paid: Math.abs(quote) / 10 ** p.quoteDecimals, price: reserves[q]! / 10 ** p.quoteDecimals / (reserves[c]! / 10 ** p.coinDecimals), fee: null });
}

/** A launch curve opens with 40 % of its goal, which nobody paid in, against a billion coins. */
export const curveStart = (goal: number) => goal * 0.4;
const CURVE_COINS = 1e27;
export const curvePriceAt = (money: number, goal: number, p: Shape) => (money * money) / (curveStart(goal) * CURVE_COINS) * 10 ** (p.coinDecimals - p.quoteDecimals);
/** A trade on a launch curve. One trade says where the whole curve stands: money times coins never changes. */
export function curveTrade(l: Pick<Log, "topics" | "data">, p: Shape): Trade | null {
  if (words(l.data) < 4 || !p.goal) return null;
  const buy = l.topics[0] === TOPIC.buy, [a, b, f1, f2] = [0, 1, 2, 3].map((i) => word(l.data, i)) as [number, number, number, number];
  const coins = buy ? b : a, net = buy ? a - f1 - f2 : b + f1 + f2;
  if (!(coins > 0) || !(net > 0)) return null;
  const low = (Math.sqrt(net * net + (4 * curveStart(p.goal) * CURVE_COINS * net) / coins) - net) / 2, money = buy ? low + net : low;
  return sane({ buy, coins: coins / 10 ** p.coinDecimals, paid: (buy ? a : b) / 10 ** p.quoteDecimals, price: curvePriceAt(money, p.goal, p), fee: buy ? (f1 + f2) / a : (f1 + f2) / net });
}

/** How far down the price is followed when the money of a v4 pool is counted: to a tenth. */
export const FALL_TICKS = 23_026;
/**
 * THE MONEY A v4 POOL HOLDS FOR WHO SELLS: walked from today's price down, from
 * one range to the next, so a thin range that looks deep counts for the little it
 * holds. Raw units of what the coin is paid with. `net`: how much liquidity
 * begins (or ends) at each tick. `whole` is false when not every tick was read.
 */
export function moneyBelow(at: { root: number; tick: number; liquidity: number }, net: ReadonlyMap<number, number>, coinFirst: boolean, whole = true): number {
  const ticks = [...net.keys()].filter((t) => (coinFirst ? t <= at.tick && t > at.tick - FALL_TICKS : t > at.tick && t <= at.tick + FALL_TICKS)).sort((a, b) => (coinFirst ? b - a : a - b));
  let L = at.liquidity, sp = at.root, sum = 0;
  for (const t of ticks) {
    const next = 1.0001 ** (t / 2);
    sum += L * (coinFirst ? sp - next : 1 / sp - 1 / next);
    L = Math.max(0, coinFirst ? L - net.get(t)! : L + net.get(t)!);
    sp = next;
  }
  return Math.max(0, sum + (whole ? L * (coinFirst ? sp : 1 / sp) : 0));
}
