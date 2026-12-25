/**
 * THE PROVING GROUND AT WORK: look after look, in order, each one once.
 *
 *   1. read the pools on the list, and glance at who else is being traded
 *   2. ask every way what it sells and what it buys, and see what the coin-flippers would have made of it
 *   3. save the look, the trades and the day's rows together
 *   4. half a minute later, ask the chain what the trades would really have brought
 *
 * A STOP ANYWHERE LOSES NOTHING AND COUNTS NOTHING TWICE. Before step 3 nothing of the look exists, and it is read again
 * at its own block. After it, everything follows from what was saved: the prices of step 4 are asked at a block that is
 * past and say the same later. Looks missed for less than a day are made up for, one by one, as the chain stood then.
 * After a longer pause the ways go on from now, and only what they look back to is read in.
 *
 * It holds no clock, no address and no database of its own: `deps` brings them.
 */
import { atLook, dayRows, learn, resultOf, type DayRow, type Fact, type Trade } from "./book";
import { buyQuote, sellQuote } from "./fill";
import type { Trees } from "./learner";
import { bornOf, papersOf, provenOf, readLook, readPast, tradedAround, Unanswered, type Line } from "./look";
import { depthOf, History, type Coin, type Look } from "./market";
import { dayOf, isLong, LONG, LOOK_SEC, lookAt, RULES, timeOf, wayId, type Rule } from "./rules";
import { poolsText, type Batch, type KeptLook, type Way } from "./store";
import { grown } from "./ways";

const A_DAY = 86_400 / LOOK_SEC;
/** Looks are kept this many looks long: five hours, the long ones a little over three days. */
export const KEPT = { short: 75, long: 3 * A_DAY + 18 };
/** The list: pools at least this many dollars deep, traded within three days, at most so many. A pool in an unfinished comparison stays on it whatever happens to it. */
export const LIST = { enter: 15_000, leave: 10_000, quietSec: 3 * 86_400, most: 400 };
/** The glances that make the first list: spread over two days. */
const GLANCES = 240;
/** A trade that no answer could be had for in this many looks is settled without one. */
const GIVE_UP = A_DAY;

export interface GroundDeps {
  line: Line;
  save: (b: Batch) => Promise<void>;
  /** Milliseconds. */
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  say: (line: string) => void;
  trees: Trees;
  rules?: readonly Rule[];
}
export interface Known { coins: Coin[]; looks: (Look & { judged: boolean })[]; trades: Trade[]; ways: Way[] }

export class Ground {
  private readonly history: History;
  private readonly coins: Map<number, Coin>;
  private readonly byPool: Map<string, Coin>;
  private readonly books: { rule: Rule; way: string; trades: Trade[]; first: number | null; last: number | null }[];
  private readonly entered: Set<string>;
  /** The coins on the list, and those of them somebody traded in the last day. */
  private readonly list = new Set<number>();
  private lively = new Set<number>();
  /** Addresses that will never be a coin against cash. Not saved: it is only a shortcut. */
  private readonly never = new Set<string>();
  private judged: number | null;
  /** The next look. */
  next = 0;

  constructor(known: Known, private readonly d: GroundDeps) {
    this.history = new History(known.looks);
    this.coins = new Map(known.coins.map((c) => [c.id, c]));
    this.byPool = new Map(known.coins.map((c) => [c.pool, c]));
    this.entered = new Set(known.ways.map((w) => w.way));
    this.books = (d.rules ?? RULES).map((rule) => {
      const way = wayId(rule), w = known.ways.find((x) => x.way === way);
      return { rule, way, trades: known.trades.filter((t) => t.way === way), first: w?.first ?? null, last: w?.last ?? null };
    });
    this.judged = known.looks.reduce<number | null>((a, l) => (l.judged && (a === null || l.n > a) ? l.n : a), null);
    const newest = this.history.numbers().filter(isLong).at(-1);
    for (const l of known.looks) if (newest !== undefined && l.n >= newest) for (const id of l.seen.keys()) this.list.add(id);
    this.tidy(newest ?? 0);
  }

  private nowSec = (): number => Math.floor(this.d.now() / 1000);

  /** Before the first look, and again after a pause of more than a day: a list, and the three days the ways look back to. */
  async prepare(): Promise<void> {
    const here = lookAt(this.nowSec());
    this.next = this.judged !== null && here - this.judged <= A_DAY ? this.judged + 1 : here + 1;
    const newest = this.history.numbers().at(-1), known = this.history.numbers().map((n) => this.history.at(n)!).map(({ block, at }) => ({ block, at }));
    const now = await readLook(this.d.line, here, [], "latest");
    known.push({ block: now.block, at: now.at });
    if (!this.list.size || newest === undefined || here - newest > A_DAY) await this.gather(now);
    const missing: number[] = [], coins = this.watched(true);
    for (let n = this.next - 1 - ((this.next - 1) % LONG); n > this.next - KEPT.long; n -= LONG) if (!this.history.at(n)) missing.push(n);
    if (missing.length) this.d.say(`reading in ${missing.length} looks of the last three days for ${coins.length} coins`);
    for (const n of missing) {
      // One that cannot be read is a gap, and a gap is allowed for everywhere.
      const look = await readPast(this.d.line, n, coins, known).catch((e) => { if (e instanceof Unanswered) return null; throw e; });
      if (!look) continue;
      await this.d.save({ past: [this.kept(look, false, 0)] });
      this.history.add(look);
    }
    this.tidy(this.next - 1 - ((this.next - 1) % LONG));
    this.d.say(`${this.list.size} coins on the list, the next look is ${new Date(timeOf(this.next) * 1000).toISOString().slice(0, 16)}`);
  }

  /** The first list: who was traded in 240 moments of the last two days. */
  private async gather(now: Look): Promise<void> {
    const seen = new Set<string>(), step = Math.round((2 * 86_400 * 9) / GLANCES);
    this.d.say("making the list of coins from the last two days");
    for (let k = 0; k < GLANCES; k++) {
      const some = await tradedAround(this.d.line, now.block - k * step).catch((e) => { if (e instanceof Unanswered) return []; throw e; });
      for (const a of some) seen.add(a);
    }
    const found = await this.meet([...seen], now);
    if (found.fresh.length) await this.d.save({ coins: found.fresh });
    for (const c of found.fresh) this.know(c);
    for (const id of found.seen.keys()) this.list.add(id);
  }

  private know(c: Coin): void { this.coins.set(c.id, c); this.byPool.set(c.pool, c); }

  /** Who stands behind these addresses? `fresh`: coins nobody had a number for. `seen`: how all that belong on the list stand at this look. */
  private async meet(addresses: readonly string[], look: Pick<Look, "block" | "at" | "ether">): Promise<{ fresh: Coin[]; seen: Look["seen"] }> {
    const seen = new Map<number, [number, number, number, number]>(), ask = addresses.filter((a) => !this.never.has(a) && !(this.byPool.has(a) && this.list.has(this.byPool.get(a)!.id)));
    if (!ask.length) return { fresh: [], seen };
    const papers = await papersOf(this.d.line, ask, look, LIST.enter), strangers = papers.good.filter((p) => !this.byPool.has(p.pool));
    const proven = strangers.length ? await provenOf(this.d.line, strangers, look.block) : { good: [], never: [] };
    for (const a of [...papers.never, ...proven.never]) this.never.add(a);
    if (this.never.size > 50_000) this.never.clear();
    const born = proven.good.length ? await bornOf(this.d.line, proven.good.map((p) => p.pool), look) : new Map<string, number>();
    let id = Math.max(0, ...this.coins.keys());
    const fresh = proven.good.map(({ pool, token, cashFirst, weth, fee, part, supply }): Coin => ({ id: ++id, pool, token, cashFirst, weth, fee, part, supply, born: born.get(pool) ?? null }));
    const number = new Map(fresh.map((c) => [c.pool, c.id]));
    for (const p of papers.good) { const known = this.byPool.get(p.pool)?.id ?? number.get(p.pool); if (known !== undefined) seen.set(known, [...p.seen]); }
    return { fresh, seen };
  }

  /** Coins whose looks are still needed: a trade is open on them, or a comparison is not over. */
  private needed(): Set<number> {
    const ids = new Set<number>();
    for (const b of this.books) for (const t of b.trades) if (!t.gone && (t.out === null || t.calc === null)) { ids.add(t.coin); for (const id of t.could) ids.add(id); }
    return ids;
  }
  private watched(long: boolean): Coin[] {
    const ids = long ? new Set([...this.list, ...this.needed()]) : new Set([...this.lively, ...this.needed()]);
    return [...ids].map((id) => this.coins.get(id)).filter((c): c is Coin => !!c);
  }
  /** After a long look: who stays on the list, and who is lively. */
  private tidy(n: number): void {
    const look = this.history.at(n);
    if (!look) return;
    const needed = this.needed(), all = [...this.list].map((id) => this.coins.get(id)).filter((c): c is Coin => !!c && look.seen.has(c.id)).map((c) => ({ c, deep: depthOf(look, c), needed: needed.has(c.id) }));
    const newcomer = (c: Coin) => !this.history.at(n - (A_DAY / 2 - (A_DAY / 2) % LONG))?.seen.has(c.id);
    const stay = all.filter((x) => x.needed || (x.deep >= LIST.leave && (newcomer(x.c) || this.history.tradedLately(x.c, n, LIST.quietSec)))).sort((a, b) => Number(b.needed) - Number(a.needed) || b.deep - a.deep).slice(0, LIST.most);
    this.list.clear();
    for (const { c } of stay) this.list.add(c.id);
    this.lively = new Set(stay.filter(({ c }) => newcomer(c) || this.history.tradedLately(c, n, 86_400)).map(({ c }) => c.id));
  }

  private kept = (look: Look, judged: boolean, choice: number): KeptLook => ({ n: look.n, block: look.block, at: look.at, ether: look.ether, gas: look.gas, judged, choice, pools: poolsText(look.seen) });

  /** One look, from the waiting for it to the prices of its trades. Throws Unanswered when the chain could not be read; the same look is asked for again then. */
  async pass(): Promise<void> {
    const n = this.next, due = timeOf(n) * 1000 + 4_000;
    if (lookAt(this.nowSec()) - n > A_DAY) return this.prepare();
    if (this.d.now() < due) await this.d.sleep(due - this.d.now());
    const coins = this.watched(isLong(n)), late = this.d.now() - due > 60_000;
    const known = this.history.numbers().slice(-4).map((k) => this.history.at(k)!).map(({ block, at }) => ({ block, at }));
    if (late) { const now = await readLook(this.d.line, n, [], "latest"); known.push({ block: now.block, at: now.at }); }
    const read = late ? await readPast(this.d.line, n, coins, known) : await readLook(this.d.line, n, coins, "latest");
    // A node that is minutes behind speaks of another moment. Asked again half a minute later, the look is read at its own block.
    if (!late && Math.abs(read.at - timeOf(n)) > 60) throw new Unanswered("the block is not of this moment");

    // Who else is being traded? Without an answer the look stands as it is.
    const met = await tradedAround(this.d.line, read.block).then((a) => this.meet(a, read)).catch((e) => { if (e instanceof Unanswered) return { fresh: [], seen: new Map() }; throw e; });
    const look: Look = { ...read, seen: new Map([...read.seen, ...met.seen]) };
    this.history.add(look);
    const scene = { look, coins: [...this.coins.values(), ...met.fresh], history: this.history, trees: this.d.trees }, bought: Trade[] = [], facts: Fact[] = [];
    for (const b of this.books) {
      const did = atLook(b.rule, b.way, b.trades, scene);
      facts.push(...did.facts);
      if (did.bought) bought.push(did.bought);
    }
    const drop = n % 15 === 0 ? { short: n - KEPT.short, long: n - KEPT.long } : undefined;
    const days = this.daysAfter(n, facts, bought);
    await this.d.save({ look: this.kept(look, true, grown(scene).length), coins: met.fresh, trades: bought, facts, days, ...(drop ? { drop } : {}) });
    this.took(facts, bought, days);
    for (const c of met.fresh) this.know(c);
    for (const id of met.seen.keys()) { this.list.add(id); this.lively.add(id); }
    if (drop) this.history.forget(drop.short, drop.long);
    if (isLong(n)) this.tidy(n);
    this.judged = n;
    this.next = n + 1;
    await this.price(look);
  }

  /** The rows of the days these facts change, today's among them, and of every day that has none yet. */
  private daysAfter(n: number, facts: readonly Fact[], bought: readonly Trade[]): DayRow[] {
    const today = dayOf(n), out: DayRow[] = [], tries = new Set([...this.entered, ...this.books.map((b) => b.way)]).size;
    for (const b of this.books) {
      const mine = facts.filter((f) => f.way === b.way), trades = b.trades.map((t) => ({ ...t }));
      for (const f of mine) learn(trades.find((t) => t.no === f.no)!, f);
      trades.push(...bought.filter((t) => t.way === b.way));
      if (!mine.length && trades.length === b.trades.length && b.last !== null && b.last >= today) continue;
      const first = b.first ?? today, touched = mine.map((f) => trades.find((t) => t.no === f.no)?.out).filter((x): x is number => typeof x === "number").map(dayOf);
      const from = Math.max(first, Math.min(today, b.last === null ? today : b.last + 1, ...touched)), days = Array.from({ length: today - from + 1 }, (_, k) => from + k);
      out.push(...dayRows(b.rule, b.way, trades, days, first, tries));
    }
    return out;
  }
  /** What was saved, as this process knows it from now on. */
  private took(facts: readonly Fact[], bought: readonly Trade[], days: readonly DayRow[]): void {
    for (const b of this.books) {
      b.trades.push(...bought.filter((t) => t.way === b.way));
      for (const f of facts) if (f.way === b.way) learn(b.trades.find((t) => t.no === f.no)!, f);
      for (const r of days) if (r.way === b.way) { b.first = Math.min(b.first ?? r.day, r.day); b.last = Math.max(b.last ?? r.day, r.day); this.entered.add(r.way); }
    }
  }

  /** What would the trades that wait for a price really have brought? One that gets no answer waits for the next look. */
  private async price(look: Look): Promise<void> {
    const n = look.n, open = this.books.flatMap((b) => b.trades.filter((t) => !t.gone && (t.got === null || (t.out !== null && t.result === null))));
    if (!open.length) return;
    // The blocks the prices are asked at are half a minute away: 300 of them, at the eight to ten a second the chain makes.
    const ready = (look.at + 42) * 1000;
    if (this.d.now() < ready) await this.d.sleep(ready - this.d.now());
    for (const t of open) {
      const c = this.coins.get(t.coin)!, old = n - (t.out ?? t.look) > GIVE_UP;
      try {
        if (t.got === null) {
          const got = await buyQuote(this.d.line, c, BigInt(t.paid), t.block).catch((e) => { if (e instanceof Unanswered && old) return null; throw e; });
          await this.tell(n, got === null ? { way: t.way, no: t.no, gone: true } : { way: t.way, no: t.no, got: got.toString() });
        }
        if (!t.gone && t.out !== null && t.result === null) {
          // Nobody would take it: it is worth nothing. No answer for a day: then our own arithmetic has to do.
          const back = await sellQuote(this.d.line, c, BigInt(t.got!), t.outBlock!).catch((e) => { if (e instanceof Unanswered && old && t.calc !== null) return undefined; throw e; });
          if (back === undefined) await this.tell(n, { way: t.way, no: t.no, back: "0", result: t.calc! });
          else await this.tell(n, { way: t.way, no: t.no, back: (back ?? 0n).toString(), result: resultOf(t, back ?? 0n) });
        }
      } catch (e) { if (!(e instanceof Unanswered)) throw e; }
    }
  }
  private async tell(n: number, fact: Fact): Promise<void> {
    const days = this.daysAfter(n, [fact], []);
    await this.d.save({ facts: [fact], days });
    this.took([fact], [], days);
  }
}
