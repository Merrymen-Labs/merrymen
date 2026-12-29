/**
 * WHAT CAN GO WRONG WITH A COIN: can it be sold again, can somebody make more,
 * can somebody stop or tax it, is the pool locked. Each answer is yes, no or not
 * known, with what was seen, who said it and when. Beside them: who holds it,
 * and what else its maker made.
 *
 * READ AGAIN BEFORE THEY ARE OLD, the busiest first. An answer that could not be
 * read again in time becomes "not known": an old "fine" is nobody's.
 */
import type { CoinAnswer, CoinFactName, CoinWay } from "../../../packages/core/src/coins";
import { CHAINS, type ChainRef } from "../../../packages/core/src/ids";
import * as A from "./ask";
import { LAUNCHER, TOPIC, topicAddress } from "./events";
import { MAKER_SCHEMA, saveMakers } from "./maker";
import type { FinderCtx, FinderPart } from "./parts";
import type { Call } from "./rpc";
import { checkRobinhood } from "./safety-robinhood";
import { checkSolana, trySale } from "./safety-solana";
import * as S from "./store";

export interface CoinToCheck {
  id: number; address: string; creator: string | null;
  pool: { address: string; venue: string; quote: string; fee: number | null; hook: string | null; spacing: number | null; coinFirst: boolean } | null;
  /** The pool agents go through, as far as it is known. */
  way?: CoinWay | null;
}
export interface Said { coinId: number; fact: CoinFactName; answer: CoinAnswer; value: string | null; source: string }

/** Read again after so many seconds: the BUSY busiest, the others. After GONE an answer that was not is none any more. */
const BUSY = 60, SOON = 600, LATER = 1_800, GONE = 3_600, TOO_OLD = "not read again in time";
/** So many blocks, about two weeks, may one question for the launchpad's events reach back. */
const BACK = 9_000_000;
type Row = CoinToCheck & { facts: number; oldest: number | null; sellAt: number | null; holders: number | null; makerAt: number | null };

export class SafetyReader implements FinderPart {
  readonly name = "safety";
  readonly everyMs = 4_000;
  private ready = false;
  private list = new Map<ChainRef, Row[]>();
  private listAt = 0;
  /** When the chain answered for each of Solana's coins. */
  private solanaAt = new Map<number, number>();
  private solanaRound = 0;
  /** A question that brought nothing is not asked again at once. */
  private waits = new Map<string, { until: number; s: number }>();
  private holdersAt = new Map<number, number>();
  /** Coins the launchpad has not launched, or longer ago than can be asked. */
  private elsewhere = new Set<number>();
  private said = { yes: 0, no: 0, unknown: 0 };
  constructor(private readonly by: { jupiter?: A.Service; rpc?: A.Service; rpcUrl?: string; gecko?: A.Service } = {}, private readonly clock = () => Date.now() / 1000) {}

  private async look(ctx: FinderCtx, now: number): Promise<void> {
    if (now - this.listAt < 30) return;
    const got = (await ctx.db.prepare(`
      SELECT n.chain, c.id, c.address, c.creator, p.address AS pool, p.venue, p.quote, p.fee, p.hook, p.spacing, p.coin_first, n.holders, m.checked_at AS maker_at, f.facts, f.oldest, f.sell_at
      FROM coin_now n JOIN coin c ON c.id = n.coin_id LEFT JOIN coin_maker m ON m.coin_id = c.id
      LEFT JOIN LATERAL (SELECT * FROM pool WHERE (n.pool_id IS NOT NULL AND id = n.pool_id) OR (n.pool_id IS NULL AND coin_id = c.id) ORDER BY size_at DESC NULLS LAST, size_usd DESC NULLS LAST, id LIMIT 1) p ON true
      JOIN LATERAL (SELECT count(*)::int AS facts, min(checked_at) AS oldest, max(checked_at) FILTER (WHERE fact = 'sell') AS sell_at FROM coin_safety WHERE coin_id = c.id AND source <> ?) f ON true
      WHERE n.shown AND c.class = 'meme' ORDER BY n.usd_1h DESC NULLS LAST, n.usd_5m DESC NULLS LAST LIMIT 1500`).all(TOO_OLD)) as Record<string, any>[];
    this.list = new Map([CHAINS.robinhood, CHAINS.solana].map((chain) => [chain, got.filter((r) => r.chain === chain).map((r): Row => ({
      id: r.id, address: r.address, creator: r.creator, holders: r.holders, facts: r.facts, oldest: r.oldest, sellAt: r.sell_at, makerAt: r.maker_at,
      pool: r.pool ? { address: r.pool, venue: r.venue, quote: r.quote, fee: r.fee, hook: r.hook, spacing: r.spacing, coinFirst: r.coin_first } : null,
    }))]));
    this.listAt = now;
    for (const [k, w] of this.waits) if (w.until + 3600 < now) this.waits.delete(k);
  }
  /** Those whose turn it is: never read first, then the most overdue. */
  private due(chain: ChainRef, at: (r: Row) => number | null, most: number, now: number, what: string): Row[] {
    return (this.list.get(chain) ?? []).map((r, i) => { const t = at(r); return { r, late: t === null ? 1e9 - i : (now - t) / (i < BUSY ? SOON : LATER) }; })
      .filter(({ r, late }) => late >= 1 && !this.waiting(what, r.id, now)).sort((a, b) => b.late - a.late).slice(0, most).map((x) => x.r);
  }
  private waiting(what: string, id: number, now: number): boolean { return (this.waits.get(`${what} ${id}`)?.until ?? 0) > now; }
  private wait(what: string, id: number, now: number): void {
    const k = `${what} ${id}`, s = Math.min((this.waits.get(k)?.s ?? 60) * 2, 3600);
    this.waits.set(k, { until: now + s, s });
  }
  /** A service that refused has said nothing about this coin: it steps aside for a minute, in case it was the reason. */
  private aside(what: string, id: number, now: number): void {
    const k = `${what} ${id}`;
    this.waits.set(k, { until: now + 60, s: this.waits.get(k)?.s ?? 60 });
  }
  private async keep(ctx: FinderCtx, list: readonly Said[], at: number): Promise<void> {
    if (!list.length) return;
    await ctx.write((db) => S.saveFacts(db, list.map((x) => ({ ...x, block: null, checkedAt: Math.floor(at) }))));
    const rows = new Map([...this.list.values()].flat().map((r) => [r.id, r]));
    for (const x of list) {
      this.said[x.answer]++;
      const r = rows.get(x.coinId);
      if (!r) continue;
      if (x.fact === "sell") { r.sellAt = at; this.waits.delete(`sell ${r.id}`); }
      r.oldest = at; r.facts = Math.max(r.facts, list.filter((y) => y.coinId === r.id).length);
    }
  }

  private async robinhood(ctx: FinderCtx, now: number, eth: number | null): Promise<void> {
    // One that lacks an answer is read again, after a while.
    const coins = this.due(CHAINS.robinhood, (r) => (r.facts < 4 ? null : r.oldest), 10, now, "all");
    if (!coins.length) return;
    let said: Said[];
    const ways = await S.waysOf(ctx.db, coins.map((c) => c.id));
    try { said = await checkRobinhood(ctx.line, coins.map((c) => ({ ...c, way: ways.get(c.id) })), eth); } catch (e) { for (const c of coins) this.aside("all", c.id, now); throw e; }
    await this.keep(ctx, said, now);
    // Only who has all four answers comes again in its turn: another one would be asked for ever, before everybody else.
    for (const c of coins) if (said.filter((x) => x.coinId === c.id).length === 4) this.waits.delete(`all ${c.id}`); else this.wait("all", c.id, now);
  }
  private async solana(ctx: FinderCtx, now: number): Promise<void> {
    const rpc = this.by.rpc ?? A.solanaRpc, at = (r: Row) => this.solanaAt.get(r.id) ?? 0;
    if (rpc.resting || now - this.solanaRound < 60) return;
    // The chain answers for a hundred at once: once a minute whoever is new or nearly due.
    const due = (this.list.get(CHAINS.solana) ?? []).filter((r) => now - at(r) >= SOON - 60).sort((a, b) => at(a) - at(b));
    for (let i = 0; i < due.length; i += 100) {
      if (rpc.resting) return;
      const part = due.slice(i, i + 100);
      try { await this.keep(ctx, await checkSolana(rpc, this.by.rpcUrl ?? A.SOLANA_RPC, part), now); }
      // A refused hundred comes last in a minute; the next round goes on with the others.
      catch (e) { for (const r of part) this.solanaAt.set(r.id, now - SOON + 120); throw e; }
      for (const r of part) this.solanaAt.set(r.id, now);
    }
    this.solanaRound = now;
  }
  private async sale(ctx: FinderCtx, now: number): Promise<boolean> {
    const jupiter = this.by.jupiter ?? A.jupiter, [c] = jupiter.resting ? [] : this.due(CHAINS.solana, (r) => r.sellAt, 1, now, "sell");
    if (!c) return false;
    let v: Awaited<ReturnType<typeof trySale>>;
    try { v = await trySale(jupiter, c.address); } catch (e) { this.aside("sell", c.id, now); throw e; }
    if (!v) this.wait("sell", c.id, now);
    else await this.keep(ctx, [{ coinId: c.id, fact: "sell", answer: v[0], value: v[1], source: "Jupiter, both ways" }], now);
    return true;
  }
  /** Who holds a Robinhood coin: nobody counts it for us but GeckoTerminal, one coin at a time. */
  private async holders(ctx: FinderCtx, now: number): Promise<boolean> {
    const gecko = this.by.gecko ?? A.geckoterminal;
    if (gecko.resting) return false;
    const c = (this.list.get(CHAINS.robinhood) ?? []).map((r, i) => ({ r, late: (now - (this.holdersAt.get(r.id) ?? (r.holders === null ? 0 : now - LATER))) / (i < BUSY ? LATER : 4 * LATER) })).filter((x) => x.late >= 1 && !this.waiting("holders", x.r.id, now)).sort((a, b) => b.late - a.late)[0]?.r;
    if (!c) return false;
    const a = await gecko.get(`https://api.geckoterminal.com/api/v2/networks/robinhood/tokens/${c.address}/info`).catch((e) => { this.aside("holders", c.id, now); throw e; }), h = (a.body as any)?.data?.attributes?.holders, top = A.num(h?.distribution_percentage?.top_10);
    this.holdersAt.set(c.id, now);
    const holders = A.count(h?.count);
    await ctx.write((db) => S.saveHolders(db, [{ coinId: c.id, holders, topTen: top === null ? null : top / 100 }]));
    return true;
  }
  /** Who made a launchpad's coin, and what else they launched there, over the two weeks one question reaches. */
  private async maker(ctx: FinderCtx, now: number, mark: S.Mark): Promise<void> {
    const all = this.list.get(CHAINS.robinhood) ?? [], c = all.find((r) => r.creator && (r.makerAt === null || now - r.makerAt > S.DAY) && !this.waiting("maker", r.id, now));
    const nameless = c ? [] : all.filter((r) => !r.creator && !this.elsewhere.has(r.id) && !this.waiting("maker", r.id, now)).slice(0, 3);
    if (!mark.block || !mark.at || (!c && !nameless.length)) return;
    const topic = (a: string) => `0x${a.slice(2).padStart(64, "0")}`, launches = async (topics: (string | null)[][]) => (await ctx.line.far(topics.map((t): Call => ["eth_getLogs", [{ address: LAUNCHER, fromBlock: `0x${Math.max(1, mark.block! - BACK).toString(16)}`, toBlock: `0x${mark.block!.toString(16)}`, topics: [TOPIC.launch, ...t] }]]))) as ({ topics: string[] }[] | null)[];
    for (const r of c ? [c] : nameless) this.wait("maker", r.id, now);
    if (!c) {
      const got = await launches(nameless.map((r) => [topic(r.address)])), made = nameless.flatMap((r, i) => { const l = got[i]; if (l && !l.length) this.elsewhere.add(r.id); return l?.[0] ? [{ r, who: topicAddress(l[0].topics[3]) }] : []; });
      if (made.length) await ctx.write(async (db) => { for (const { r, who } of made) await db.prepare(`UPDATE coin SET creator = ?, launchpad = coalesce(launchpad, 'pons') WHERE id = ? AND creator IS NULL`).run(who, r.id); });
      for (const { r, who } of made) { r.creator = who; this.waits.delete(`maker ${r.id}`); }
      return;
    }
    const [got] = await launches([[null, null, topic(c.creator!)]]);
    if (!got) return;
    const others = new Set(got.map((l) => topicAddress(l.topics[1])).filter((a) => a !== c.address)).size;
    await ctx.write((db) => saveMakers(db, [{ coinId: c.id, others, grown: null, since: Math.floor(mark.at! - BACK / 7.5), source: "the launchpad's events", checkedAt: Math.floor(now) }]));
    c.makerAt = now;
  }
  private async forget(ctx: FinderCtx, now: number): Promise<void> {
    const old = (await ctx.db.prepare(`SELECT coin_id AS "coinId", fact FROM coin_safety WHERE answer <> 'unknown' AND checked_at < ? LIMIT 1000`).all(Math.floor(now - GONE))) as { coinId: number; fact: CoinFactName }[];
    if (old.length) await ctx.write((db) => S.saveFacts(db, old.map((o) => ({ ...o, answer: "unknown" as const, value: null, source: TOO_OLD, block: null, checkedAt: Math.floor(now) }))));
  }

  async pass(ctx: FinderCtx): Promise<{ note: string }> {
    if (!this.ready) { await ctx.write((db) => db.exec(MAKER_SCHEMA)); this.ready = true; }
    const now = this.clock();
    await this.forget(ctx, now);
    await this.look(ctx, now);
    // Side by side: who is refused holds up nobody else, and the quick ones go on while the slow ones wait.
    let slow = true;
    // The trades come first: while their reader is behind, nobody else asks Robinhood Chain anything.
    const mark = await S.readMark(ctx.db, S.markOf(CHAINS.robinhood)), near = mark?.at && now - mark.at < 60 ? mark : null;
    const chains = Promise.allSettled([this.solana(ctx, now), near && this.robinhood(ctx, now, near.ethUsd), near && this.maker(ctx, now, near)]).finally(() => { slow = false; });
    const on = async (one: (at: number) => Promise<boolean>) => { while ((await one(this.clock())) && slow) { /* the next one */ } };
    const said = (await Promise.all([chains, Promise.allSettled([on((at) => this.sale(ctx, at)), on((at) => this.holders(ctx, at))])])).flat(), faults = said.flatMap((s) => (s.status === "rejected" ? [s.reason] : []));
    if (faults.length && faults.length >= said.length - (near ? 0 : 2)) throw faults[0];
    const left = [...this.list].map(([c, l]) => `${c.split(":")[0] === "solana" ? "Solana" : "Robinhood"} ${l.filter((r) => r.facts === 4).length} of ${l.length}`).join(", ");
    return { note: `${left} answered; since the start ${this.said.yes} yes, ${this.said.no} no, ${this.said.unknown} not known${faults.length ? `; ${String((faults[0] as Error)?.message ?? faults[0]).slice(0, 120)}` : ""}` };
  }
}
