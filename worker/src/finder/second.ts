/**
 * ROBINHOOD CHAIN'S OTHER OPINION: what DexScreener says the busy coins cost,
 * beside what our own reader counted. Two prices more than 3 % apart make the
 * coin "being checked" (pricesAgree). Nothing is written for a coin it does not
 * know, and an old answer grows too old by itself: not known, never fine. It
 * also says how old a coin is whose first pool was made before we looked.
 */
import { CHAINS } from "../../../packages/core/src/ids";
import * as A from "./ask";
import type { FinderCtx, FinderPart } from "./parts";
import * as S from "./store";

/** The busiest are asked twice a minute, which is as often as DexScreener looks again itself. */
const FAST = 60, MOST = 300;
/** Whoever has no age is asked about again after six hours. */
const AGE_AGAIN = 6 * 3600;

export class SecondSource implements FinderPart {
  readonly name = "second source";
  readonly everyMs = 3_000;
  private asked = new Map<number, number>();
  private list: { id: number; address: string; price: number; madeAt: number | null }[] = [];
  private listAt = 0;
  private said = { asked: 0, known: 0, apart: 0 };
  private aged = new Map<number, number>();
  constructor(private readonly dex: A.Service = A.dexscreener, private readonly clock = () => Date.now() / 1000) {}

  async pass(ctx: FinderCtx): Promise<{ again?: boolean; note: string }> {
    const now = this.clock();
    if (now - this.listAt > 30) {
      this.list = (await ctx.db.prepare(`SELECT c.id, c.address, n.price, n.made_at AS "madeAt" FROM coin_now n JOIN coin c ON c.id = n.coin_id WHERE n.chain = ? AND n.shown AND n.price > 0 ORDER BY n.usd_1h DESC NULLS LAST, n.usd_5m DESC NULLS LAST LIMIT ${MOST}`).all(CHAINS.robinhood)) as typeof this.list;
      this.asked = new Map(this.list.map((c) => [c.id, this.asked.get(c.id) ?? 0]));
      this.listAt = now;
    }
    const late = (id: number, i: number) => (now - this.asked.get(id)!) / (i < FAST ? 30 : 60);
    const due = this.list.map((c, i) => ({ c, late: late(c.id, i) })).filter((x) => x.late >= 1).sort((a, b) => b.late - a.late).slice(0, 30).map((x) => x.c);
    if (due.length) {
      for (const c of due) this.asked.set(c.id, now);
      const got = await A.pairsOf("robinhood", due.map((c) => c.address), this.dex);
      const second = due.flatMap((c) => { const p = got.get(c.address); return p ? [{ coinId: c.id, price: p.price, at: p.at }] : []; });
      if (second.length) await ctx.write((db) => S.saveSecondPrices(db, second));
      this.said = { asked: this.said.asked + due.length, known: this.said.known + second.length, apart: this.said.apart + due.filter((c) => { const p = got.get(c.address); return p && Math.max(p.price / c.price, c.price / p.price) > 1.03; }).length };
    }
    // One coin's age with each round that leaves time for it, the busiest first.
    if (due.length < 30) {
      const c = this.list.find((x) => x.madeAt === null && now - (this.aged.get(x.id) ?? -Infinity) > AGE_AGAIN);
      if (c) {
        const at = await A.firstPoolAt("robinhood", c.address, this.dex);
        this.aged.set(c.id, now);
        if (at !== null && at <= now) { c.madeAt = at; await ctx.write((db) => db.prepare(`UPDATE coin_now SET made_at = ? WHERE coin_id = ? AND made_at IS NULL`).run(at, c.id)); }
      }
      if (this.aged.size > 5_000) this.aged.clear();
    }
    return { again: due.length === 30, note: `${this.list.length} busy coins, ${this.said.known} of ${this.said.asked} answers known, ${this.said.apart} further than 3 % from ours` };
  }
}
