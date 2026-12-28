/**
 * SOLANA, FROM TWO PUBLIC INDEXES. Jupiter says which coins are traded now
 * (its lists) and what the busiest cost, about every ten seconds; DexScreener
 * says the same coins' pools and is the other opinion on the price. DexScreener
 * hands out an answer for half a minute before it looks again, so it cannot
 * lead: it stands in when Jupiter is silent.
 *
 * NOBODY HERE READS THE TRADES ONE BY ONE. A minute is drawn from the prices
 * asked within it, its dollars are a fifth of the last five minutes', and who
 * bought is not known.
 */
import { coinText, type CoinClass } from "../../../packages/core/src/coins";
import { canonicalId, CHAINS, SOLANA_USDG_MINT } from "../../../packages/core/src/ids";
import type { Db } from "../db";
import * as A from "./ask";
import { MAKER_SCHEMA, saveMakers, type Maker } from "./maker";
import type { FinderCtx, FinderPart } from "./parts";
import { Refused } from "./rpc";
import * as S from "./store";

const CHAIN = CHAINS.solana, SOL = "So11111111111111111111111111111111111111112";
/** What a pool's money may lie in. Another coin is not money, whatever its name. */
export const SOLANA_MONEY: ReadonlySet<string> = new Set([SOL, SOLANA_USDG_MINT, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  "USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB", "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo"]);
/** Asked every so many seconds: the busiest, those on a list within the hour, the others with money behind them, the rest. */
const FAST = 30, LISTED = 60, LIVING = 600, REST = 6 * 3600, FASTEST = 120;
/** A list says a coin's trades for this long; then its pool alone does. */
const LIST_S = 120;

/** What Jupiter's lists say of a coin. */
export interface Listed {
  address: string; symbol: string | null; name: string | null; decimals: number | null; supply: number | null; picture: string | null; maker: string | null; launchpad: string | null; class: CoinClass;
  /** Still on its launch curve, where hardly anybody else is. */
  young: boolean;
  price: number | null; liquidity: number | null; holders: number | null; topTen: number | null; madeAt: number | null; made: number | null; grown: number | null;
  stats: Record<"m5" | "h1" | "h24", { usd: number | null; buys: number | null; sells: number | null; people: number | null; change: number | null }>;
  at: number;
}
const STOCK = /stock|rwa|equit|pre-ipo/, MAJOR = /^(?:w|cb|t|z|x|lz|so)?(?:BTC|ETH|SOL|DOGE|HYPE|ZEC|XMR|NEAR|STRK|MON|XRP|BNB|LTC|BCH|ADA|SUI|AVAX|TRX|LINK|TON|DOT|APT|SEI|FIL|XLM)$/i;
/** Names and tags are whatever somebody typed; Jupiter's own mark (verified) is needed before a name counts. */
export function classOf(address: string, symbol: string | null, price: number | null, tags: readonly string[], verified: boolean): CoinClass {
  const has = (re: RegExp) => tags.some((t) => re.test(t));
  if (address === SOL || (verified && (has(/^lst$/) || symbol === "JLP" || MAJOR.test(symbol ?? "")))) return "wrapped";
  if (SOLANA_MONEY.has(address) || (verified && (has(/stable/) || (/usd/i.test(symbol ?? "") && price !== null && price > 0.9 && price < 1.3)))) return "dollar";
  return has(STOCK) ? "stock" : "meme";
}
export function listed(raw: Record<string, any>, at: number): Listed | null {
  // Whoever makes a coin fills in most of this. What the store could not take would keep every other coin of the round out of it.
  const n = A.num, address = canonicalId(CHAIN, "token", raw?.id);
  if (!address) return null;
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((t: unknown): t is string => typeof t === "string") : [], symbol = coinText(raw.symbol, 32), price = n(raw.usdPrice), liquidity = n(raw.liquidity), share = (v: unknown) => (n(v) === null ? null : n(v)! / 100);
  const stat = (s: any) => ({ usd: n(s?.buyVolume) === null && n(s?.sellVolume) === null ? null : (n(s.buyVolume) ?? 0) + (n(s.sellVolume) ?? 0), buys: A.count(s?.numBuys), sells: A.count(s?.numSells), people: A.count(s?.numNetBuyers), change: share(s?.priceChange) });
  return {
    address, symbol, name: coinText(raw.name, 80), decimals: A.count(raw.decimals), supply: n(raw.totalSupply), picture: typeof raw.icon === "string" && /^https:\/\/[\x21-\x7e]{1,400}$/.test(raw.icon) ? raw.icon : null,
    maker: canonicalId(CHAIN, "account", raw.dev), launchpad: coinText(raw.launchpad, 40), class: classOf(address, symbol, price, tags, raw.isVerified === true || tags.includes("verified")),
    young: !!raw.launchpad && !raw.graduatedPool && (liquidity ?? 0) < 20_000, price, liquidity, holders: A.count(raw.holderCount), topTen: share(raw.audit?.topHoldersPercentage), madeAt: A.secs(raw.firstPool?.createdAt),
    made: A.count(raw.audit?.devMints), grown: A.count(raw.audit?.devMigrations), stats: { m5: stat(raw.stats5m), h1: stat(raw.stats1h), h24: stat(raw.stats24h) }, at,
  };
}

interface Priced { price: number; at: number }
export interface Known {
  id: number; address: string; class: CoinClass; symbol: string | null; supply: number | null; madeAt: number | null;
  /** The last word of each. */
  list: Listed | null; jup: Priced | null; dex: A.Pair | null; liquidity: number | null;
  listedAt: number; dexAsked: number; usd1h: number; size: number | null; poolAt: string | null;
  /** The last price drawn, and when one jumped ten times within a minute. */
  drawn: Priced | null; wild: number; makerAt: number;
}
const known = (id: number, address: string, cls: CoinClass): Known => ({ id, address, class: cls, symbol: null, supply: null, madeAt: null, list: null, jup: null, dex: null, liquidity: null, listedAt: 0, dexAsked: 0, usd1h: 0, size: null, poolAt: null, drawn: null, wild: 0, makerAt: 0 });

/** The price to go by, and the other opinion. */
export function twoPrices(c: Pick<Known, "jup" | "dex">, now: number): [Priced | null, Priced | null] {
  const d = c.dex && { price: c.dex.price, at: c.dex.at };
  return c.jup && (!d || now - c.jup.at <= 30 || c.jup.at >= d.at) ? [c.jup, d] : [d, c.jup];
}
/** What the pool's money is believed to be: its dollars and SOL counted twice, never more than twice what Jupiter finds, and nothing at all when it would be more than all the coins are worth twice over. */
export function sizeOf(c: Pick<Known, "dex" | "liquidity">, value: number | null): number | null {
  if (!c.dex || c.dex.quoteUsd === null || !SOLANA_MONEY.has(c.dex.quote)) return null;
  const size = Math.min(2 * c.dex.quoteUsd, c.liquidity === null ? Infinity : 2 * c.liquidity);
  return value !== null && size > 2 * value ? null : size;
}
export function rowOf(c: Known, now: number): S.NowRow {
  const [p] = twoPrices(c, now), l = c.list && now - c.list.at <= LIST_S ? c.list.stats : null, d = c.dex, value = p && c.supply ? p.price * c.supply : null, size = sizeOf(c, value);
  // A change over a day the coin has not lived is no change.
  const old = (s: number) => c.madeAt !== null && now - c.madeAt >= s, change = (k: "m5" | "h1" | "h24", s: number) => (old(s) ? l ? l[k].change : d?.change[k] ?? null : null);
  const usd1h = l ? l.h1.usd : d?.usd.h1 ?? null, buys1h = l ? l.h1.buys : d?.buys.h1 ?? null, sells1h = l ? l.h1.sells : d?.sells.h1 ?? null, facts = c.list && now - c.list.at <= 3 * LIVING ? c.list : null;
  return {
    coinId: c.id, chain: CHAIN, price: p?.price ?? null, priceAt: p?.at ?? null, change5m: change("m5", 300), change1h: change("h1", 3600), change24h: change("h24", S.DAY),
    usd5m: l ? l.m5.usd : d?.usd.m5 ?? null, usd1h, usd24h: l ? l.h24.usd : d?.usd.h24 ?? null, buys1h, sells1h, buyers1h: l ? l.h1.people : null, buys24h: l ? l.h24.buys : d?.buys.h24 ?? null, sells24h: l ? l.h24.sells : d?.sells.h24 ?? null,
    sizeUsd: size, valueUsd: value, madeAt: c.madeAt, holders: facts?.holders ?? null, topTen: facts?.topTen ?? null,
    shown: p !== null && c.symbol !== null && size !== null && size >= S.SHOWN_FROM_USD && usd1h !== null && usd1h <= size * ((buys1h ?? 0) + (sells1h ?? 0)) && now - c.wild > 3600,
  };
}

interface Question { every: number; asked: number; ask(now: number): Promise<Known[]> | null }

export class SolanaReader implements FinderPart {
  readonly name = S.markOf(CHAIN);
  readonly everyMs = 1_000;
  private coins: Map<string, Known> | null = null;
  private busy: Known[] = [];
  private newer: Listed[] = [];
  private day = 0;
  private since = 0;
  private at = 0;
  private readonly questions: Question[];

  constructor(private readonly jupiter: A.Service = A.jupiter, private readonly dex: A.Service = A.dexscreener, quick = !!A.jupiterKey(), private readonly clock = () => Date.now() / 1000) {
    const list = (path: string, every: number): Question => ({ every, asked: 0, ask: async () => this.list(await this.jupiter.get(`${A.JUPITER}/tokens/v2/${path}`)) });
    this.questions = [
      { every: quick ? 5 : 10, asked: 0, ask: () => (this.busy.length ? this.prices(this.busy.slice(0, 50)) : null) },
      ...(quick ? [{ every: 10, asked: 0, ask: () => (this.busy.length > 50 ? this.prices(this.busy.slice(50, 100)) : null) }] : []),
      list("toptrending/5m?limit=100", 60), list("toptraded/1h?limit=100", 60), list("toptrending/1h?limit=100", 120), list("recent", 120),
      // Who fell off the lists is looked up by name, a hundred at once.
      { every: 120, asked: 0, ask: (now) => {
        const quiet = [...this.coins!.values()].filter((c) => (c.size ?? 0) >= S.SHOWN_FROM_USD && now - (c.list?.at ?? 0) > LIVING).sort((a, b) => (a.list?.at ?? 0) - (b.list?.at ?? 0)).slice(0, 100);
        return quiet.length ? this.jupiter.get(`${A.JUPITER}/tokens/v2/search?query=${quiet.map((c) => c.address).join(",")}`).then((a) => this.list(a, false)) : null;
      } },
    ];
  }

  private async load(ctx: FinderCtx): Promise<Map<string, Known>> {
    await ctx.write((db) => db.exec(MAKER_SCHEMA));
    const now = this.clock(), got = (await ctx.db.prepare(`SELECT c.id, c.address, c.class, c.symbol, c.supply, n.made_at, n.usd_1h, n.size_usd FROM coin c JOIN coin_now n ON n.coin_id = c.id WHERE c.chain = ? AND n.price_at > ?`).all(CHAIN, Math.floor(now - 7 * S.DAY))) as
      { id: number; address: string; class: CoinClass; symbol: string | null; supply: number | null; made_at: number | null; usd_1h: number | null; size_usd: number | null }[];
    this.since = Math.floor(now);
    return new Map(got.map((r) => [r.address, { ...known(r.id, r.address, r.class), symbol: r.symbol, supply: r.supply, madeAt: r.made_at, usd1h: r.usd_1h ?? 0, size: r.size_usd, listedAt: now - 3600 }]));
  }

  /** A list's coins. Those met for the first time wait in `newer` for their number. */
  private list(a: A.Answer, fresh = true): Known[] {
    if (a.status !== 200 || !Array.isArray(a.body)) throw new Refused(`Jupiter answered ${a.status} to a list`);
    const out: Known[] = [];
    for (const raw of a.body as Record<string, any>[]) {
      const l = listed(raw, a.at), c = l && this.coins!.get(l.address);
      if (!l) continue;
      if (!c) { if (fresh && !l.young) this.newer.push(l); continue; }
      if (fresh) c.listedAt = a.at;
      out.push(this.told(c, l));
    }
    return out;
  }
  private told(c: Known, l: Listed): Known {
    if (l.price! > 0 && l.at > (c.jup?.at ?? 0)) c.jup = { price: l.price!, at: l.at };
    c.list = l; c.liquidity = l.liquidity ?? c.liquidity; c.symbol = l.symbol ?? c.symbol; c.supply = l.supply ?? c.supply; c.madeAt = l.madeAt ?? c.madeAt;
    return c;
  }
  private async prices(coins: Known[]): Promise<Known[]> {
    const a = await this.jupiter.get(`${A.JUPITER}/price/v3?ids=${coins.map((c) => c.address).join(",")}`);
    if (a.status !== 200 || !a.body || typeof a.body !== "object") throw new Refused(`Jupiter answered ${a.status} to a price`);
    return coins.filter((c) => {
      const x = (a.body as Record<string, any>)[c.address], price = A.num(x?.usdPrice);
      if (!(price! > 0)) return false;
      c.jup = { price: price!, at: a.at };
      c.liquidity = A.num(x.liquidity) ?? c.liquidity;
      return true;
    });
  }
  /** How often DexScreener is asked about a coin. */
  private every(c: Known, now: number): number {
    return this.busy.indexOf(c) >= 0 ? FAST : now - c.listedAt < 3600 ? LISTED : (c.size ?? 0) >= S.SHOWN_FROM_USD ? LIVING : REST;
  }
  private async pools(now: number): Promise<Known[]> {
    const due = [...this.coins!.values()].map((c) => ({ c, late: (now - c.dexAsked) / this.every(c, now) })).sort((a, b) => b.late - a.late).slice(0, 30);
    if (!(due[0]?.late! >= 1)) return [];
    const coins = due.map((x) => x.c);
    // Asked, whatever comes: a question that fails must not be the only one that is ever asked.
    for (const c of coins) c.dexAsked = now;
    const got = await A.pairsOf("solana", coins.map((c) => c.address), this.dex);
    return coins.filter((c) => {
      const p = got.get(c.address);
      if (p) { c.dex = p; c.madeAt ??= p.madeAt; }
      return p !== undefined;
    });
  }
  /** The most overdue question to Jupiter. */
  private async jupiterSays(now: number): Promise<Known[]> {
    for (const q of this.questions.filter((x) => now - x.asked >= x.every).sort((a, b) => (now - b.asked) / b.every - (now - a.asked) / a.every)) {
      const said = q.ask(now);
      if (!said) continue;
      q.asked = now;
      return said;
    }
    return [];
  }

  async pass(ctx: FinderCtx): Promise<{ note: string }> {
    this.coins ??= await this.load(ctx);
    const now = this.clock();
    const said = await Promise.allSettled([this.jupiterSays(now), this.pools(now)]), changed = new Set(said.flatMap((s) => (s.status === "fulfilled" ? s.value : [])));
    const newer = this.newer.splice(0), fault = said.find((s) => s.status === "rejected");
    if (changed.size || newer.length) for (const done of await ctx.write((db) => this.save(db, [...changed], newer))) done();
    if (fault && said.every((s) => s.status === "rejected" || !s.value.length) && this.clock() - this.at > 60) throw fault.reason;
    const shown = [...this.coins.values()].filter((c) => (c.size ?? 0) >= S.SHOWN_FROM_USD).length;
    return { note: `${this.coins.size} coins, ${shown} with money, prices ${this.at ? Math.max(0, Math.round(this.clock() - this.at)) : "?"} s old; asked Jupiter ${this.jupiter.count.sent} (refused ${this.jupiter.count.refused}), DexScreener ${this.dex.count.sent} (${this.dex.count.refused})` };
  }

  /** Answers with what may be remembered once it is really written. */
  private async save(db: Db, changed: Known[], newer: Listed[]): Promise<(() => void)[]> {
    const now = this.clock(), done: (() => void)[] = [], all = [...newer, ...changed.flatMap((c) => (c.list && now - c.list.at < 5 ? [c.list] : []))];
    const ids = await S.saveCoins(db, all.map((l) => ({ chain: CHAIN, address: l.address, symbol: l.symbol, name: l.name, decimals: l.decimals, supply: l.supply, picture: l.picture, creator: l.maker, launchpad: l.launchpad, class: l.class, firstSeen: Math.floor(now) })));
    for (const l of newer) if (!this.coins!.has(l.address)) { const c = this.told(known(ids.get(l.address)!, l.address, l.class), l); c.listedAt = l.at; done.push(() => this.coins!.set(l.address, c)); changed.push(c); }
    // Jupiter may mark a coin later than it lists it.
    for (const c of changed) if (c.list && c.list.class !== c.class) { await db.prepare(`UPDATE coin SET class = ? WHERE id = ?`).run(c.list.class, c.id); done.push(() => { c.class = c.list!.class; }); }

    const pools = changed.filter((c) => c.dex && now - c.dexAsked < 60);
    await S.savePools(db, pools.filter((c) => c.poolAt !== c.dex!.address).map((c) => ({ chain: CHAIN, address: c.dex!.address, coinId: c.id, venue: c.dex!.venue, fee: null, hook: null, quote: c.dex!.quote, coinFirst: true, spacing: null, goal: null, madeAt: c.dex!.madeAt })));
    const at = new Map((await S.poolsAt(db, CHAIN, pools.map((c) => c.dex!.address))).map((p) => [p.address, p]));
    const lies = (c: Known) => { const p = at.get(c.dex!.address); return p?.coinId === c.id ? p.id : null; };
    done.push(() => { for (const c of pools) if (lies(c) !== null) c.poolAt = c.dex!.address; });

    const rows = changed.map((c) => rowOf(c, now)), second: { coinId: number; price: number; at: number }[] = [], minutes: Drawn[] = [];
    changed.forEach((c, i) => {
      const [p, other] = twoPrices(c, now), r = rows[i]!;
      c.usd1h = r.usd1h ?? 0; c.size = r.sizeUsd ?? null;
      if (other) second.push({ coinId: c.id, ...other });
      if (!p || (c.drawn && p.at <= c.drawn.at)) return;
      if (c.drawn && p.at - c.drawn.at <= 60 && Math.max(p.price / c.drawn.price, c.drawn.price / p.price) > 10) { c.wild = now; r.shown = false; }
      const l = c.list && now - c.list.at <= LIST_S ? c.list.stats.m5 : null, usd = r.usd5m;
      // Drawn only for who is asked every minute; nothing is drawn where nobody traded.
      if (usd && usd > 0 && this.every(c, now) <= LISTED) minutes.push({ id: c.id, minute: Math.floor(p.at / 60) * 60, price: p.price, usd: usd / 5, buys: Math.round(((l ? l.buys : c.dex?.buys.m5) ?? 0) / 5), sells: Math.round(((l ? l.sells : c.dex?.sells.m5) ?? 0) / 5) });
      c.drawn = p;
    });
    await S.saveNow(db, rows);
    await S.saveSecondPrices(db, second);
    await S.savePoolStates(db, pools.filter((c) => lies(c) !== null).map((c) => ({ id: lies(c)!, price: c.dex!.price, priceAt: c.dex!.at, sizeUsd: c.size, sizeAt: c.dex!.at })));
    const day = Math.floor(now / S.DAY);
    if (day !== this.day) { for (const t of [now - S.DAY, now]) await S.makeDay(db, "candle_1m", t); done.push(() => { this.day = day; }); }
    await drawMinutes(db, minutes);

    const makers = changed.filter((c) => c.list?.made && now - c.makerAt > 3600);
    await saveMakers(db, makers.map((c): Maker => ({ coinId: c.id, others: Math.max(0, c.list!.made! - 1), grown: c.list!.grown, since: null, source: "jupiter", checkedAt: c.list!.at })));
    const newest = Math.max(this.at, ...changed.map((c) => twoPrices(c, now)[0]?.at ?? 0));
    if (newest) await S.saveMark(db, CHAIN, { block: null, hash: null, at: newest, since: this.since, ethUsd: null });
    return [...done, () => { for (const c of makers) c.makerAt = now; this.at = newest; this.tidy(now); }];
  }
  private tidy(now: number): void {
    for (const [a, c] of this.coins!) if (now - c.listedAt > 7 * S.DAY && (c.size ?? 0) < S.SHOWN_FROM_USD) this.coins!.delete(a);
    this.busy = [...this.coins!.values()].filter((c) => c.usd1h > 0 && (c.size ?? 0) >= S.SHOWN_FROM_USD).sort((a, b) => Number(b.class === "meme") - Number(a.class === "meme") || b.usd1h - a.usd1h).slice(0, FASTEST);
  }
}

export interface Drawn { id: number; minute: number; price: number; usd: number; buys: number; sells: number }
/** One more price in its minute, and the hour counted anew from its minutes. */
export async function drawMinutes(db: Db, list: readonly Drawn[]): Promise<void> {
  if (!list.length) return;
  await db.prepare(`INSERT INTO candle_1m AS k (coin_id, minute, open, high, low, close, usd, buys, sells, buyers)
    SELECT id, minute, price, price, price, price, usd, buys, sells, NULL FROM jsonb_to_recordset(?::jsonb) AS x (id bigint, minute bigint, price float8, usd float8, buys int, sells int)
    ON CONFLICT (coin_id, minute) DO UPDATE SET high = greatest(k.high, excluded.high), low = least(k.low, excluded.low), close = excluded.close, usd = excluded.usd, buys = excluded.buys, sells = excluded.sells`).run(JSON.stringify(list));
  await db.prepare(`INSERT INTO candle_1h (coin_id, hour, open, high, low, close, usd, buys, sells, buyers)
    SELECT k.coin_id, x.hour, (array_agg(k.open ORDER BY k.minute))[1], max(k.high), min(k.low), (array_agg(k.close ORDER BY k.minute DESC))[1], sum(k.usd), sum(k.buys), sum(k.sells), NULL
    FROM (SELECT DISTINCT id, minute / 3600 * 3600 AS hour FROM jsonb_to_recordset(?::jsonb) AS y (id bigint, minute bigint)) x JOIN candle_1m k ON k.coin_id = x.id AND k.minute >= x.hour AND k.minute < x.hour + 3600 GROUP BY k.coin_id, x.hour
    ON CONFLICT (coin_id, hour) DO UPDATE SET open = excluded.open, high = excluded.high, low = excluded.low, close = excluded.close, usd = excluded.usd, buys = excluded.buys, sells = excluded.sells`).run(JSON.stringify(list));
}
