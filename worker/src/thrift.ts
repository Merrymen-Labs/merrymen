/**
 * THE SAVINGS: what the Trencher leaves alone because the trade itself costs
 * too much.
 *
 * ── WHAT THEY REST ON ─────────────────────────────────────────────────────
 *
 * The chain's own trades of 5 July to 21 December 2026 were replayed through
 * the Trencher's rules. What it lost was mostly what trading costs: the pool's
 * fee twice, the network's fee twice, and now and then a coin that lost nearly
 * everything between two looks. The loss of one trade, as a share of what was
 * bought, in the three parts the replay was cut into:
 *
 *                                              Jul-Aug  Sep-Oct  Nov-Dec
 *   $5 a purchase, no other rule                 4.1 %    5.2 %    2.4 %
 *   + only pools that keep 0.3 % or less         3.1 %    3.0 %    1.5 %
 *   + only coins older than seven days           2.5 %    2.8 %    1.4 %
 *   + only while the network keeps 2 % or less   1.7 %    1.9 %    1.4 %
 *
 * SMALLER LOSSES, NOT GAINS. None of this says which coin will rise.
 *
 * WHAT CALLS ITSELF A DOLLAR OR A SHARE IS NO COIN TO HUNT. The deepest pools
 * cost least to trade, and tokens that by their own name are dollars, shares or
 * wrapped coins stand in many of them: of the 87 purchases the other rules would
 * have made at two a day from 8 November to 21 December, 18 were such. A name is
 * only what a token says of itself. It can say what the token is not, and
 * nothing more.
 *
 * ── IT ONLY EVER SAYS NO ──────────────────────────────────────────────────
 *
 * Every rule here refuses a purchase and nothing else. A sale is never asked,
 * no limit is wider for it, and the wall (policy.ts), the owner's signed limits
 * and the vault's own judge every order exactly as before. What an owner orders
 * by word, and the launches they switched on by name, are the owner's own hand:
 * they go their own way and are not asked here.
 *
 * UNREAD IS NEVER CHEAP. A fee, a count, an age or a name that could not be
 * read refuses, and says that it could not be read.
 *
 * PURE but for ThriftDesk, which keeps one reading and one half hour. No chain
 * and no database: the caller brings the readings.
 */

/** Uniswap's own unit for a pool's fee: millionths of the trade. 3_000 is 0.3 %. */
type FeeMillionths = number;

/** What a coin's pools keep of a trade. */
interface PoolFees {
  /** The pool its price comes from, which holds most. Null or absent: not read. */
  poolFee?: FeeMillionths | null;
  /** Its other pools that hold enough for a small trade. */
  otherPoolFees?: readonly FeeMillionths[];
}

export interface ThriftRules {
  /** The coin's own pool may keep at most this much of a trade, unless a small trade can go through another of its pools that does… */
  maxPoolFee: FeeMillionths;
  /** …and has to keep more than this. Coins in cheaper pools lost nearly everything at once far more often than the rest. */
  overPoolFee: FeeMillionths;
  /** The coin's pool has to be at least this old. */
  minAgeSec: number;
  /** What the network keeps for buying AND selling, as a share of the purchase, in hundredths of a percent. */
  maxNetworkBps: number;
  /** Purchases in any 24 hours. */
  maxBuys: number;
}

export const THRIFT: Readonly<ThriftRules> = {
  maxPoolFee: 3_000,
  overPoolFee: 500,
  minAgeSec: 7 * 86_400,
  maxNetworkBps: 200,
  maxBuys: 2,
};

/** The purchase the two a day are counted in: $2.50, the fast Trencher's own (micro-USDG). */
const COUNTED_IN_USDG = 2_500_000;

/**
 * The savings a house runs with. ON unless the operator wrote MERRYMEN_THRIFT=0.
 *
 * Larger purchases are fewer: two of $2.50, one of $5. The dollars a day are
 * what stays the same, because what a trade loses is a share of them.
 */
export function thriftRules(env: Readonly<Record<string, string | undefined>>, purchaseUsdg: bigint): ThriftRules | null {
  if (env.MERRYMEN_THRIFT?.trim() === "0") return null;
  const size = Number(purchaseUsdg);
  const maxBuys = size > 0 ? Math.max(1, Math.floor((THRIFT.maxBuys * COUNTED_IN_USDG) / size)) : 1;
  return { ...THRIFT, maxBuys: Math.min(THRIFT.maxBuys, maxBuys) };
}

/** What a token calls itself, as its own contract says it (thrift-names.ts). */
export interface Called {
  symbol: string;
  name: string;
}

/** Dollars and shares, by either word; dollars and wrapped bitcoin, ether or gold, by the symbol alone. */
export const NO_COINS: Readonly<Record<"either" | "symbol", readonly RegExp[]>> = {
  either: [
    /• robinhood token|\b(common|preferred|capital) stock\b|\b(ordinary|depositary) shares?\b|\bexchange-traded\b|\betf\b/,
    /\b(usd|usdc|usdt|usdg|usde|dai|dollars?|frax|pyusd|susds)\b/,
  ],
  symbol: [/^[a-z]{0,6}usd[a-z0-9.]{0,3}$/, /^((cb|w|t|lb|k|u)?btc|btcb|(w|we|ws|r|cb|ws?t|m)eth|steth|wsteth|paxg|xaut|xaum)$/],
};

/** Is it a coin to hunt, by what it calls itself? Whoever says nothing is not refused here. */
export function namedLikeACoin({ symbol, name }: Called): boolean {
  const s = symbol.trim().toLowerCase(), either = `${s} ${name.toLowerCase()}`;
  return !NO_COINS.either.some((x) => x.test(either)) && !NO_COINS.symbol.some((x) => x.test(s));
}

/** Why a purchase was left alone. The first four are about the day, the rest about one coin. */
export type ThriftRefusal =
  | "day-unread"
  | "day-done"
  | "network-unread"
  | "network-dear"
  | "fee-unread"
  | "fee-high"
  | "fee-low"
  | "too-young"
  | "name-unread"
  | "no-coin";

export interface ThriftAsk {
  /** This agent's own purchases of the last 24 hours. Null: they could not be counted. */
  bought: number | null;
  /** What the network keeps of ONE trade, micro-USDG. Null: it could not be read. */
  networkUsdg: number | null;
  /** The purchase, micro-USDG. */
  purchaseUsdg: number;
  /** The coin, once one is looked at. Left out, only the day is asked. */
  coin?: PoolFees & { ageSec: number; called: Called | null };
}

const read = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);

/** THE ONE FUNCTION: the first reason to leave this purchase alone, or null. */
export function thriftRefusal(ask: ThriftAsk, rules: ThriftRules | null): ThriftRefusal | null {
  if (!rules) return null;
  if (!read(ask.bought) || ask.bought < 0) return "day-unread";
  if (ask.bought >= rules.maxBuys) return "day-done";
  if (!read(ask.networkUsdg) || ask.networkUsdg <= 0 || !read(ask.purchaseUsdg) || ask.purchaseUsdg <= 0) return "network-unread";
  if (2 * ask.networkUsdg * 10_000 > rules.maxNetworkBps * ask.purchaseUsdg) return "network-dear";
  if (!ask.coin) return null;
  const { poolFee, otherPoolFees = [], ageSec, called } = ask.coin;
  if (!read(poolFee) || poolFee <= 0) return "fee-unread";
  if (poolFee > rules.maxPoolFee && !otherPoolFees.some((fee) => fee > rules.overPoolFee && fee <= rules.maxPoolFee)) return "fee-high";
  if (poolFee <= rules.overPoolFee) return "fee-low";
  if (!read(ageSec) || ageSec < rules.minAgeSec) return "too-young";
  if (!called) return "name-unread";
  if (!namedLikeACoin(called)) return "no-coin";
  return null;
}

/**
 * Why ONE coin was passed on, for the owner's notes: "trencher: passing on X — …".
 * No figure that moves, so a coin is said once and not once a look.
 */
export const THRIFT_WHY: Readonly<Record<ThriftRefusal, string>> = {
  "day-unread": "my purchases of the last 24 hours could not be counted",
  "day-done": "I bought as often as I do in 24 hours",
  "network-unread": "what the network charges could not be read",
  "network-dear": "the network takes too much of a small trade right now",
  "fee-unread": "what its pool keeps of a trade could not be read",
  "fee-high": "its pool keeps more than 0.3% of every trade",
  "fee-low": "its pool keeps 0.05% of a trade or less, and such coins fell to nothing at once more often",
  "too-young": "it is younger than seven days",
  "name-unread": "what it calls itself could not be read",
  "no-coin": "by its own name it is a dollar, a share or a wrapped coin, and no memecoin",
};

/** Left alone by its name: then it was never one of the coins that are too new or cost too much, which is what the owner hears when none is left. */
export const byItsName = (why: ThriftRefusal): boolean => why === "no-coin" || why === "name-unread";

/**
 * What going into a coin and out again costs, as a share of the purchase: the
 * pool's fee twice, and twice what the purchase itself moves the price. The
 * network's fee is the same for every coin and is left out. Unread costs most.
 */
export function costToTrade(coin: PoolFees & { liquidityUsd: number }, purchaseUsd: number): number {
  if (!read(coin.poolFee) || coin.poolFee <= 0 || !read(coin.liquidityUsd) || coin.liquidityUsd <= 0) return Number.POSITIVE_INFINITY;
  return (2 * Math.min(coin.poolFee, ...(coin.otherPoolFees ?? []))) / 1e6 + (2 * purchaseUsd) / (coin.liquidityUsd + purchaseUsd);
}

/** The coin that costs least to trade first. Equal costs keep the order they came in. */
export function cheapestFirst<T extends PoolFees & { liquidityUsd: number }>(coins: readonly T[], purchaseUsd: number): T[] {
  return coins
    .map((coin, i) => ({ coin, i, cost: costToTrade(coin, purchaseUsd) }))
    .sort((a, b) => (a.cost === b.cost ? a.i - b.i : a.cost < b.cost ? -1 : 1))
    .map((x) => x.coin);
}

/** A pool's fee as its feed name writes it ("CHUMP / WETH 0.3%"), in millionths. A hint for what to read first, never a fact. */
export function feeInName(name: string | null | undefined): FeeMillionths | null {
  const said = /(\d+(?:\.\d+)?)\s*%\s*$/.exec(name ?? "")?.[1];
  const fee = said === undefined ? Number.NaN : Math.round(Number(said) * 10_000);
  return Number.isFinite(fee) && fee > 0 && fee < 1_000_000 ? fee : null;
}

/** How long a dear network is left alone before it is asked again, and how old a reading of its fee may be. */
export const NETWORK_WAIT_SEC = 30 * 60;

export interface ThriftReads {
  /** This agent's own purchases of the last 24 hours, or null. */
  bought(): number | null | Promise<number | null>;
  /** What the network keeps of one trade now, micro-USDG, or null. */
  network(): number | null | Promise<number | null>;
  /** The most one purchase may be now by the owner's own limits, micro-USDG. */
  most?(): bigint | null;
}

/** The day as it was read for one look, and what it says. */
export interface ThriftDay {
  /** Why nothing at all is bought now, or null: then coins are looked at. */
  no: ThriftRefusal | null;
  /** The same rules for one coin at one size, micro-USDG. */
  coin(coin: PoolFees & { ageSec: number; called?: Called | null }, purchaseUsdg?: bigint): ThriftRefusal | null;
}

/**
 * THE SAVINGS AS ONE AGENT ASKS THEM. The same desk answers the strategy and
 * the review before it, so no review is paid for a purchase that is not made.
 *
 * IT KEEPS HALF AN HOUR. The network's fee moves by the minute and can sit at
 * the bound for hours; asked fresh every look, the owner would be told dear,
 * not dear, dear. So a dear network is left alone for half an hour, and a
 * reading that fails is answered by the last one while that is no older.
 */
export class ThriftDesk {
  /** Until when the network counts as dear, and for a purchase of what size it was found so. */
  private dear = { until: 0, size: 0n };
  private lastFee: { usdg: number; at: number } | null = null;

  constructor(
    readonly rules: ThriftRules,
    readonly purchaseUsdg: bigint,
    private readonly reads: ThriftReads,
    private readonly nowSec: () => number = () => Math.floor(Date.now() / 1000),
  ) {}

  async day(): Promise<ThriftDay> {
    const ask = async (of: () => number | null | Promise<number | null>) => {
      try {
        const n = await of();
        return read(n) ? n : null;
      } catch {
        return null;
      }
    };
    const [bought, fee] = await Promise.all([ask(() => this.reads.bought()), ask(() => this.reads.network())]);
    const now = this.nowSec();
    if (fee !== null && fee > 0) this.lastFee = { usdg: fee, at: now };
    const networkUsdg = this.lastFee && now - this.lastFee.at <= NETWORK_WAIT_SEC ? this.lastFee.usdg : null;
    // AN OWNER'S LIMIT BELOW THE SIZE OF A PURCHASE makes it smaller, and the
    // network keeps the same of it. Judged here, before a review is paid for a
    // purchase that would then be left alone every time.
    const most = this.reads.most?.() ?? null, size = most !== null && most > 0n && most < this.purchaseUsdg ? most : this.purchaseUsdg;
    const day = { bought, networkUsdg, purchaseUsdg: Number(size) };
    let no = thriftRefusal(day, this.rules);
    if (no === "network-dear") this.dear = { until: now + NETWORK_WAIT_SEC, size };
    else if (no === null && now < this.dear.until && size <= this.dear.size) no = "network-dear";
    return {
      no,
      coin: (coin, purchaseUsdg = size) =>
        no ?? thriftRefusal({ ...day, purchaseUsdg: Number(purchaseUsdg), coin: { poolFee: coin.poolFee, otherPoolFees: coin.otherPoolFees, ageSec: coin.ageSec, called: coin.called ?? null } }, this.rules),
    };
  }
}
