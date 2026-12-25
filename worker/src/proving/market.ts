/**
 * WHAT ONE LOOK SAYS ABOUT A COIN, and what a purchase and its sale would have brought. Pure arithmetic of a Uniswap v3
 * pool, exact while a trade stays within the liquidity that stands at its price; checked against 293,998 real trades of
 * this chain (off by more than one part in a million in fewer than one of a thousand).
 */
import type { Moment } from "./learner";
import { LONG, LOOK_SEC, timeOf, type WayOut } from "./rules";

/** A coin through one pool. None of it changes while the pool lives. */
export interface Coin {
  /** Its number in the tables. */
  id: number;
  pool: string;
  token: string;
  /** Is the cash the pool's token0, and is it wrapped ether (else dollars)? */
  cashFirst: boolean;
  weth: boolean;
  /** What the pool takes of a trade, in millionths, and the share of it that its liquidity earns (the rest is the exchange's). */
  fee: number;
  part: number;
  /** Unix time at which the pool was surely there, or null: not read, and then no rule takes it for old enough. */
  born: number | null;
  /** All the coin there is, in its smallest unit. Null: not read. */
  supply: number | null;
}

/** The pool at one look: square root of the price, liquidity, and what a unit of liquidity has earned so far in token0 and in token1. */
export type Seen = readonly [root: number, liquidity: number, earned0: number, earned1: number];

export interface Look {
  n: number;
  block: number;
  /** The block's own time. */
  at: number;
  /** Dollars of one ether, and dollars the network takes for one trade. */
  ether: number;
  gas: number;
  /** By the coin's number. */
  seen: ReadonlyMap<number, Seen>;
}

/** What the way over wrapped ether costs each time: the ether pool takes 0.05 %. */
export const ETHER_LEG = 0.0005;
/** Dollars for the smallest unit of the pool's cash. */
export const unitOf = (look: Look, c: Coin): number => (c.weth ? look.ether * 1e-18 : 1e-6);

/** Dollars for the smallest unit of the coin. */
export function priceOf(look: Look, c: Coin): number | null {
  const s = look.seen.get(c.id);
  return s && s[0] > 0 ? (c.cashFirst ? 1 / (s[0] * s[0]) : s[0] * s[0]) * unitOf(look, c) : null;
}
/** Dollars on the cash side at this price. */
export function depthOf(look: Look, c: Coin): number {
  const s = look.seen.get(c.id);
  return s && s[0] > 0 ? (c.cashFirst ? s[1] / s[0] : s[1] * s[0]) * unitOf(look, c) : 0;
}

/** How much of the coin `dollars` buy at this look, smallest units. 0: nothing comes out. */
export function bought(look: Look, c: Coin, dollars: number): number {
  const s = look.seen.get(c.id);
  if (!s || !(s[1] > 0) || !(s[0] > 0)) return 0;
  const [root, L] = s, cash = (dollars * (c.weth ? 1 - ETHER_LEG : 1) * (1 - c.fee / 1e6)) / unitOf(look, c);
  return c.cashFirst ? L * (root - 1 / (1 / root + cash / L)) : L * (1 / root - 1 / (root + cash / L));
}
/** What `amount` of the coin brings back at this look, dollars. Nothing where no liquidity is left. */
export function sold(look: Look, c: Coin, amount: number): number {
  const s = look.seen.get(c.id);
  if (!s || !(s[1] > 0) || !(s[0] > 0)) return 0;
  const [root, L] = s, coins = amount * (1 - c.fee / 1e6);
  const cash = c.cashFirst ? L * (1 / root - 1 / (root + coins / L)) : L * (root - 1 / (1 / root + coins / L));
  return Math.max(0, cash) * unitOf(look, c) * (c.weth ? 1 - ETHER_LEG : 1);
}

export interface Traded { buys: number; sells: number }
/** Dollars bought and sold between two readings, from what the pool's liquidity earned in between. */
function between(was: Seen, now: Seen, look: Look, c: Coin): Traded {
  const L = (was[1] + now[1]) / 2, all = 1e6 / c.fee / c.part, [cash, coin] = c.cashFirst ? [2, 3] as const : [3, 2] as const;
  return { buys: Math.max(0, now[cash] - was[cash]) * L * all * unitOf(look, c), sells: Math.max(0, now[coin] - was[coin]) * L * all * (priceOf(look, c) ?? 0) };
}

/** The looks that are known, by number. */
export class History {
  private readonly looks = new Map<number, Look>();
  constructor(looks: Iterable<Look> = []) { for (const l of looks) this.looks.set(l.n, l); }
  add(look: Look): void { this.looks.set(look.n, look); }
  at(n: number): Look | null { return this.looks.get(n) ?? null; }
  numbers(): number[] { return [...this.looks.keys()].sort((a, b) => a - b); }
  /** Let go of what nobody looks back to any more: long looks before `long`, the others before `short`. */
  forget(short: number, long: number): void { for (const k of this.looks.keys()) if (k < long || (k < short && k % LONG !== 0)) this.looks.delete(k); }

  /** The last `count` long looks of one coin up to look `n`, the newest last, null where one is missing. */
  moments(c: Coin, n: number, count: number): (Moment | null)[] {
    const out: (Moment | null)[] = [], last = n - (n % LONG);
    for (let k = count - 1; k >= 0; k--) {
      const look = this.at(last - k * LONG), price = look && priceOf(look, c), s = look?.seen.get(c.id);
      out.push(look && price && s ? { price, own: s[0], liquidity: s[1], depth: depthOf(look, c) } : null);
    }
    return out;
  }

  /** Dollars bought and sold over the last `seconds`, summed over every look there is in between. */
  traded(c: Coin, n: number, seconds: number): Traded {
    const all = { buys: 0, sells: 0 }, step = seconds > 3 * 3_600 ? LONG : 1, first = n - Math.ceil(seconds / LOOK_SEC);
    let look = this.at(n), now = look?.seen.get(c.id);
    if (!look || !now) return all;
    const add = (t: Traded) => { all.buys += t.buys; all.sells += t.sells; };
    for (let k = n - (step === 1 ? 1 : n % LONG || LONG); k >= first; k -= step) {
      const back = this.at(k), was = back?.seen.get(c.id);
      if (!back || !was) continue;
      add(between(was, now, look, c));
      [look, now] = [back, was];
    }
    // All that a pool made within this time has earned, it earned within this time.
    if (c.born !== null && c.born >= timeOf(n) - seconds) add(between([now[0], now[1], 0, 0], now, look, c));
    return all;
  }

  /** Did anybody trade it in the last `seconds`? What a pool has earned only ever grows, so two readings tell. */
  tradedLately(c: Coin, n: number, seconds: number): boolean {
    const now = this.at(n)?.seen.get(c.id), was = this.first(c, n, seconds);
    return !!now && !!was && (was[2] !== now[2] || was[3] !== now[3] || was[0] !== now[0]);
  }
  /** Did anybody sell it? Then the pool has earned something in the coin itself. */
  soldLately(c: Coin, n: number, seconds: number): boolean {
    const now = this.at(n)?.seen.get(c.id), was = this.first(c, n, seconds), coin = c.cashFirst ? 3 : 2;
    return !!now && !!was && was[coin] !== now[coin];
  }
  /** The oldest reading of it within the last `seconds`, the one at look `n` left out. */
  private first(c: Coin, n: number, seconds: number): Seen | null {
    for (let k = n - Math.floor(seconds / LOOK_SEC); k < n; k++) { const was = this.at(k)?.seen.get(c.id); if (was) return was; }
    return null;
  }
}

/** Why a coin was sold. */
export type Left = "up" | "down" | "drained" | "time";

/**
 * THE LOOK AT WHICH A COIN BOUGHT AT LOOK `n` IS SOLD, or null while it is still held at look `upTo`. The same question for
 * a way's own coin and for every coin somebody else could have bought. A look that was missed is no reason to sell; past
 * the time that was set, the first look there is ends it.
 */
export function leaves(h: History, c: Coin, n: number, out: WayOut, upTo: number): { look: number; why: Left } | null {
  const from = h.at(n), paid = from && priceOf(from, c), depth = from ? depthOf(from, c) : 0;
  if (!from || !paid) return null;
  for (let m = n + out.every; m <= upTo; m += m < n + out.looks ? out.every : 1) {
    const look = h.at(m), price = look && priceOf(look, c);
    if (!look || price === null) continue;
    const moved = price / paid - 1;
    if (out.drained !== null && depthOf(look, c) < depth * (1 - out.drained)) return { look: m, why: "drained" };
    if (out.down !== null && moved <= -out.down) return { look: m, why: "down" };
    if (out.up !== null && moved >= out.up) return { look: m, why: "up" };
    if (m >= n + out.looks) return { look: m, why: "time" };
  }
  return null;
}

/** What `stake` dollars put into it at look `n` and taken out at look `m` brought by our own arithmetic, a share of the stake, every cost taken off. */
export function brought(h: History, c: Coin, n: number, m: number, stake: number): number | null {
  const a = h.at(n), b = h.at(m), coins = a ? bought(a, c, stake) : 0;
  return a && b && coins > 0 ? sold(b, c, coins) / stake - 1 - (a.gas + b.gas) / stake : null;
}

export const ageSec = (c: Coin, n: number): number => (c.born === null ? 0 : Math.max(0, timeOf(n) - c.born));

/** By its name: no dollar, no wrapped bitcoin, ether or gold, no share. Those are no coins to hunt, and half of them hardly move. */
export function namedLikeACoin(symbol: string, name: string): boolean {
  const s = symbol.trim().toLowerCase(), both = `${s} ${name.toLowerCase()}`;
  if (/• robinhood token/.test(both)) return false;
  if (/\b(usd|usdc|usdt|usdg|usde|dai|dollar|frax|pyusd|susds)\b/.test(both) || /^(s|sy|syrup|st|w|a)?usd[a-z0-9]{0,3}$/.test(s)) return false;
  return !/^((cb|w|t|lb|k|u)?btc|btcb|(w|we|ws|r|cb|ws?t|m)eth|steth|wsteth|paxg|xaut|xaum)$/.test(s);
}
