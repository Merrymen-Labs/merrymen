/** PATIENT: the average of the 600 ways, on pretend money. Coins every four hours, the six at 22:00 UTC of days on which the exchange is open. */
import { closing, HOUR, isOpen, MINUTE, opening, utc } from "./calendar";
import type { Desk, Done, Want } from "./desk";
import { OWN, type Ledger } from "./lines";
import { emptyNews, want, type Memory, type Wanted } from "./memory";
import type { Round, Rule, Store } from "./run";
import { NUMBER, RULES } from "./rules";
import { hourOf, msOf, START, type News } from "./tape";
import { page } from "./venue";

const P = RULES.patient, SPOT = "https://data-api.binance.vision/api/v3/klines";
/** Every market with its coin at Binance, in the order of the 600's columns. */
const MARKETS = [...P.coins.map(([coin, name, id]) => ({ coin, name, id })), ...P.six.map(([name, id]) => ({ coin: null, name, id }))];
const IDS = new Map(MARKETS.map((m) => [m.name, m.id])), SIX = new Set(P.six.map((s) => s[1]));

const MEMORY = `patient-${NUMBER.patient}`;
interface Prepared { wanted: Wanted; missing: string[] }

export class Patient implements Rule<Prepared> {
  readonly early = 57 * MINUTE;
  private memory: Memory | null = null;
  /** Hours read since the hour of the memory. */
  private news: News[] = MARKETS.map(emptyNews);
  constructor(private readonly desk: Desk, private readonly store: Store, private readonly first: () => Memory) {}

  rounds(from: number, to: number): Round[] {
    const out: Round[] = [];
    for (let t = Math.ceil(from / HOUR) * HOUR; t <= to; t += HOUR) {
      const h = new Date(t).getUTCHours(), day = utc(t).slice(0, 10), id = utc(t).slice(0, 16), until = t + P.openMinutes * MINUTE;
      const looks = isOpen(day) && t > opening(day) && t < closing(day);
      if (h % P.everyHours === 0) out.push({ id: `${id}Z coins`, kind: "coins", day, for: id, hour: t, at: t + (looks ? P.afterDaySeconds * 1_000 : 0), until });
      else if (h === P.sixHour && isOpen(day)) out.push({ id: `${id}Z six`, kind: "six", day, for: id, hour: t, at: t, until });
    }
    return out;
  }

  /** The hours the memory does not have yet, up to `end`. Whatever could not be read is named; `late` when the venue does not tell a market's last hour yet. */
  private async read(m: Memory, end: number, until: number): Promise<{ missing: string[]; late: boolean }> {
    const { venue, w } = this.desk, missing: string[] = [];
    let late = false;
    await this.desk.look({ rank: 1, until });
    for (const [k, { coin, name, id }] of MARKETS.entries()) {
      if (missing.length > P.missing) break; // The round cannot be made: the venue is not asked for the rest.
      const news = this.news[k]!, from = (have: Map<number, unknown>) => Math.max(m.hour, ...have.keys()) + 1, last = hourOf(end);
      const off = (k < m.coins.length ? m.coins[k]! : m.six[k - m.coins.length]!).off, shut = off.at(-1)?.[1] === null, live = this.desk.by.get(id)?.live;
      if (!live && !shut) off.push([w.now(), null]); else if (live && shut) off.at(-1)![1] = w.now();
      try {
        for (let h = from(news.candles); h <= last; h += 480) {
          const to = Math.min(last, h + 479);
          for (const c of await venue.candles(id, "1h", msOf(h - 1), msOf(to) - 1, { until })) { const x = hourOf(c[0]) + 1; if (x >= h && x <= to && c[4] > 0) news.candles.set(x, [c[2], c[3], c[4]]); }
        }
        late ||= !!live && last > m.hour && !news.candles.has(last);
        for (let h = from(news.funding); h <= last; h += 480) {
          for (const [second, , percent] of await venue.fundings(id, msOf(h - 1) / 1_000, msOf(Math.min(last, h + 479)) / 1_000, { until })) news.funding.set(Math.ceil((Math.round(second / 60) * MINUTE - START) / HOUR), percent / 100);
        }
      } catch (e) { missing.push(`${name}: ${(e as Error).message.slice(0, 80)}`); }
      if (coin) try {
        for (let h = from(news.spot); h <= last; ) {
          const rows = (await page(w, `${SPOT}?symbol=${coin}USDT&interval=1h&startTime=${msOf(h - 1)}&endTime=${msOf(last) - 1}&limit=1000`, { none: [400, 404] })) as any[] | null;
          if (!rows?.length) break;
          for (const r of rows) { const x = hourOf(r[0]) + 1; if (x >= h && x <= last && Number(r[4]) > 0) news.spot.set(x, [Number(r[2]), Number(r[3]), Number(r[4]), Number(r[7])]); }
          h = hourOf(rows.at(-1)[0]) + 2;
          if (rows.length < 1_000) break;
          await w.sleep(300);
        }
        await w.sleep(200);
      } catch (e) { missing.push(`${coin} at Binance: ${(e as Error).message.slice(0, 80)}`); }
    }
    return { missing, late };
  }

  /** The prices up to the hour before, then what the 600 hold. */
  async prepare(r: Round): Promise<Prepared> {
    const { w } = this.desk, end = r.hour! - HOUR;
    await w.sleep(Math.max(0, end + 90_000 - w.now()));
    const m = (this.memory ??= (await this.store.load<Memory>(MEMORY)) ?? this.first());
    const { missing, late } = await this.read(m, end, r.until);
    if (missing.length > P.missing) throw new Error(`too many prices missing: ${missing.join("; ").slice(0, 200)}`);
    const { wanted, memory } = await want(m, this.news, hourOf(r.hour!), !missing.length && !late, () => w.sleep(0));
    if (memory !== m) {
      this.memory = memory;
      this.news = MARKETS.map(emptyNews);
      await this.store.save(MEMORY, memory);
    }
    return { wanted, missing };
  }

  async round(l: Ledger, r: Round, x: Prepared): Promise<void> {
    await this.desk.look({ rank: 1, until: r.until });
    const decided = this.desk.w.now(), px = this.desk.prices(l), wants = new Map<number, Want>();
    for (const k of OWN) {
      const units = l.s.accounts[k].units, worth = l.s.worthAt(k, px), have = (id: number) => ((units[id] ?? 0) * px[id]!) / worth;
      const sum = (ids: Iterable<number>, share: (id: number) => number) => { let s = 0; for (const id of ids) s += Math.abs(share(id)) || 0; return s; };
      const go = (id: number, w: number) => {
        if (!((this.desk.by.get(id)?.mark ?? 0) > 0)) return;
        const h = have(id);
        if (w === h || (w !== 0 && Math.abs(w - h) <= P.band * Math.max(Math.abs(w), Math.abs(h)))) return;
        if (!wants.has(id)) wants.set(id, { id, mark: px[id]!, units: {} });
        wants.get(id)!.units[k] = (w * worth) / px[id]!;
      };
      const wanted = Object.entries(x.wanted).map(([name, y]) => ({ id: IDS.get(name)!, ...y })), coins = wanted.filter((y) => !SIX.has(y.id)), six = wanted.filter((y) => SIX.has(y.id));
      if (r.kind === "coins") {
        // All together at most twice the money; what the six hold comes first.
        const all = coins.reduce((s, y) => s + Math.abs(y.w), 0), part = all > 0 ? Math.min(1, Math.max(0, P.most - sum(six.map((y) => y.id), have)) / all) : 1;
        for (const y of coins) go(y.id, y.on ? y.w * part : 0);
        for (const y of six) if (!y.on && units[y.id]) go(y.id, 0);
      } else for (const y of six) {
        const room = Math.max(0, P.most - sum(Object.keys(units).map(Number).filter((id) => id !== y.id), have));
        go(y.id, y.on ? Math.sign(y.w) * Math.min(Math.abs(y.w), room) : 0);
      }
    }
    const done: Done = await this.desk.orders(l, r.id, [...wants.values()], "the average of the 600", { rank: 1, until: r.until, decided });
    l.add({ kind: "round", round: r.id, late: Math.round((decided - r.hour!) / 1_000), ...done, want: Object.fromEntries(Object.entries(x.wanted).map(([n, y]) => [n, Number(y.w.toFixed(5))])), ...(x.missing.length ? { missing: x.missing } : {}) });
  }
}
