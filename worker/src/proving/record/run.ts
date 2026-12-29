/**
 * WHAT KEEPS THE THREE RECORDS: it sleeps between the rounds, makes each one at its time, says "missed" where nobody was
 * there, and once an hour writes down what everything is worth. Prices of missed hours may be read later, because the rule
 * needs them; an order is never made up later.
 */
import { DAY, HOUR, MINUTE } from "./calendar";
import { Day } from "./day";
import { Desk } from "./desk";
import { ACCOUNTS, type Ledger, type Played } from "./lines";
import { seed, type Memory } from "./memory";
import { Patient } from "./patient";
import { Results } from "./results";
import { DEAD, ONE_IN_TWENTY, SHARED, type Key } from "./rules";
import type { Venue } from "./venue";

export interface Round { id: string; kind: "coins" | "six" | "opening" | "look" | "close"; day: string; /** One preparation serves all rounds with the same. */ for: string; at: number; until: number; hour?: number; minute?: number }
export interface Rule<P> {
  /** So long before a round its preparation begins. */
  readonly early: number;
  rounds(from: number, to: number): Round[];
  prepare(r: Round, l: Ledger): Promise<P>;
  /** `x` is null when the preparation has not ended yet; `coming` is its end. */
  round(l: Ledger, r: Round, x: P | null, coming: Promise<P>): Promise<void>;
  /** Closes what should not be held any more. */
  catchUp?(l: Ledger): Promise<void>;
}
/** What is remembered beside the lines, and may be written over. */
export interface Store { load<T>(key: string): Promise<T | null>; save(key: string, value: unknown): Promise<void> }

/** Is the record dead? Measured on the $1,000 account, after all costs. */
export function deadBy(key: Key, s: Played, now: number): { why: "fall" | "too-little"; say: string } | null {
  const a = s.accounts.big, d = DEAD[key];
  if (a.fall >= d.fall) return { why: "fall", say: `fell ${(100 * a.fall).toFixed(1)} % from its highest point` };
  const years = (now - Date.parse(s.began!.at)) / (365.25 * DAY), jumps = s.signals.filter((x) => x.go).length, gain = Math.log(Math.max(a.worth, 1e-9) / a.start);
  const much = d.jumps ? jumps : years, enough = d.jumps ? jumps >= d.jumps : years >= d.years! && a.trades >= d.trades!;
  return enough && gain < d.want * much - ONE_IN_TWENTY * d.swing * Math.sqrt(much) ? { why: "too-little", say: `too little for what was tested: ${JSON.stringify({ gain, years, trades: a.trades, jumps })}` } : null;
}

interface Preparation { x: unknown; coming: Promise<unknown> }
class Keeping {
  busy = false;
  marked = -1;
  private cursor: number;
  private lookedOut = 0;
  private plan: { at: number; list: Round[] } | null = null;
  private readonly prepared = new Map<string, Preparation>();
  /** Why a round could not be made the last time it was tried. */
  private readonly failed = new Map<string, string>();
  constructor(readonly key: Key, readonly l: Ledger, readonly rule: Rule<unknown>, private readonly desk: Desk) {
    this.cursor = Date.parse(l.s.began!.at);
  }
  private now = () => this.desk.w.now();
  say(line: string): void { this.desk.w.say(`${this.key}: ${line}`); }

  /** Rounds of the next hours that are not written down yet; worked out once a minute. */
  private rounds(now: number): Round[] {
    if (!this.plan || now - this.plan.at > MINUTE || !this.plan.list.length) this.plan = { at: now, list: this.rule.rounds(this.cursor, now + 4 * HOUR) };
    const list = (this.plan.list = this.plan.list.filter((r) => !this.l.s.rounds.has(r.id)));
    this.cursor = Math.max(this.cursor, Math.min(now, list[0]?.at ?? now) - HOUR); // Before the first open one all are written down.
    return list;
  }
  private ready(r: Round): Preparation {
    const had = this.prepared.get(r.for);
    if (had) return had;
    const w = this.desk.w, until = this.key === "day" ? r.at + 6 * HOUR : r.until - MINUTE;
    const prepare = async (): Promise<unknown> => {
      for (let k = 1; ; k++) {
        try { const x = await this.rule.prepare(r, this.l); this.say(`${r.for} is prepared`); return x; } catch (e) {
          this.say(`${r.for} is not prepared: ${(e as Error).message.slice(0, 300)}`);
          if (w.now() > until) throw e;
          await w.sleep(Math.min(5 * MINUTE, 15_000 * k));
        }
      }
    };
    const p: Preparation = { x: null, coming: prepare() };
    p.coming.then((x) => { p.x = x; }).catch(() => { /* It was said, and the round will be missed. */ });
    this.prepared.set(r.for, p);
    for (const k of [...this.prepared.keys()].slice(0, -3)) this.prepared.delete(k);
    return p;
  }

  async step(): Promise<void> {
    const { l, rule } = this, now = this.now();
    if (l.s.dead) return;
    for (const r of [...this.rounds(now)]) {
      if (now <= r.until) break;
      const p = this.prepared.get(r.for), begun = [...l.s.done].some((x) => x.startsWith(`${r.id}|`));
      l.add({ kind: "missed", round: r.id, why: p && !p.x ? "the prices were not there in time" : this.failed.has(r.id) ? `it was tried, and could not be made: ${this.failed.get(r.id)}` : begun ? "begun, but the program ended before it was finished" : "nobody was here" });
      this.say(`${r.id} is missed`);
      if (r.kind === "close" || r.kind === "opening") await rule.catchUp?.(l);
    }
    const r = this.rounds(now).find((x) => now <= x.until);
    // An exit that found no answer is tried again until it is made.
    if (rule.catchUp && !(r && now >= r.at - MINUTE) && now - this.lookedOut > 5 * MINUTE) { this.lookedOut = now; await rule.catchUp(l); }
    if (!r || now < r.at - rule.early) return;
    const p = this.ready(r);
    if (now < r.at) return;
    if (!p.x && (this.key === "patient" || (r.kind === "look" && now < r.until - 90_000))) return;
    try {
      await rule.round(l, r, p.x, p.coming);
      this.say(`${r.id} is done`);
    } catch (e) {
      const why = (e as Error).message.slice(0, 160);
      this.failed.set(r.id, why);
      this.say(`${r.id} failed: ${why}`);
      await this.desk.w.sleep(5_000);
    }
  }
  catchUp = async () => { if (!this.l.s.dead) await this.rule.catchUp?.(this.l); };
}

export interface Work { venue: Venue; store: Store; ledgers: Ledger[]; /** A sign of life, every few minutes. */ alive: () => void; seed?: () => Memory }

export async function run({ venue, store, ledgers, alive, seed: first = seed }: Work): Promise<never> {
  const desk = new Desk(venue), { w } = venue;
  const guard = (what: string) => (e: unknown) => w.say(`${what} failed: ${(e as Error).message.slice(0, 300)}`);
  for (;;) { try { await desk.look({ rank: 0 }); break; } catch (e) { guard("the first question to the venue")(e); await w.sleep(MINUTE); } }
  const rules = { patient: new Patient(desk, store, first), results: new Results(desk), day: new Day(desk, store) };
  const all: Keeping[] = [];
  for (const l of ledgers) {
    try { l.open(); } catch (e) { guard(`${l.key}-${l.number} is not kept any more, it`)(e); continue; }
    all.push(new Keeping(l.key, l, rules[l.key] as Rule<unknown>, desk));
  }
  w.say(`up: ${all.map((k) => `${k.key}-${k.l.number} (${k.l.n} lines)`).join(", ")}`);
  for (const k of all) { await desk.holdTwo(k.l).catch(guard("holding")); await k.catchUp().catch(guard("catching up")); }

  /** What everything is worth, is a market closed for good, is a record dead. */
  const hourly = async (due: Keeping[]) => {
    await desk.look({ rank: 1 });
    const now = w.now(), shut = (await store.load<Record<string, number>>("shut")) ?? {}, before = JSON.stringify(shut);
    for (const k of due) {
      const { key, l } = k;
      while (k.busy) await w.sleep(400);
      k.busy = true;
      try {
        await desk.holdTwo(l);
        for (const id of new Set(ACCOUNTS.flatMap((a) => Object.keys(l.s.accounts[a].units)))) {
          if (desk.by.get(Number(id))?.live) { delete shut[id]; continue; }
          shut[id] ??= now;
          if (now - shut[id]! > SHARED.closedHours * HOUR) desk.settle(l, Number(id));
        }
        desk.mark(l);
        const why = l.s.dead ? null : deadBy(key, l.s, now);
        if (why) l.add({ kind: "dead", ...why });
        if (l.s.dead && l.s.holds()) await desk.closeAll(l, "closing down", "the record is dead");
      } catch (e) { guard(`the hour of ${key}`)(e); } finally { k.busy = false; }
    }
    if (JSON.stringify(shut) !== before) await store.save("shut", shut);
  };

  let marking = false, paid = 0, told = 0;
  for (;;) {
    const now = w.now(), hour = Math.floor(now / HOUR), into = now % HOUR;
    if (now - told > 5 * MINUTE) { told = now; alive(); }
    for (const k of all) if (!k.busy) { k.busy = true; void k.step().catch(guard(k.key)).finally(() => { k.busy = false; }); }
    await w.sleep(400);
    const due = all.filter((k) => k.marked !== hour && (into > MINUTE || k.marked < 0));
    if (!marking && due.length) {
      marking = true;
      for (const k of due) k.marked = hour;
      void hourly(due).catch(guard("the hour")).finally(() => { marking = false; });
    }
    if (now - paid > 4 * HOUR && into > 4 * MINUTE && into < 50 * MINUTE) { paid = now; void (async () => { for (const k of all) await desk.funding(k.l).catch(guard(`funding of ${k.key}`)); })(); }
    await w.sleep(400);
  }
}
