/**
 * WHAT ONE AGENT COSTS US, DAY BY DAY, in dollars: the Brain's looks, its other
 * questions to a model, its messages, and the network fees we pay for it.
 *
 * What a look cost stood among the signals of its decision, what a fee cost in
 * wei on its trade, and what a message cost nowhere. Nobody could say what an
 * agent costs, or which one costs most.
 *
 * ONLY WHAT WE PAY. A question on an owner's own key is theirs (llm.ts `bill`),
 * and so is a fee their wallet paid itself.
 *
 * A QUESTION IS ADDED WHEN ITS ANSWER COMES, in one statement. FEES ARE COUNTED
 * ANEW from the day's trades every ten minutes, each operation once, at what ETH
 * is worth then: a receipt that comes late is in the next count, and an
 * operation written down twice is in it once.
 *
 * THE SWITCH, MERRYMEN_COST_METER: `off`, nothing is counted; `watch` (the
 * default), it is counted and said once a day in the log, for whoever runs
 * Merrymen; `on`, the same, and an owner may be shown their own agent's days.
 *
 * IT DECIDES NOTHING. No trade waits for it and none is refused by it. A sum that
 * could not be written is kept and goes with the next one.
 */
import type { Db } from "./db";
import { gasCostUsdg } from "./gas-price";

type Book = Pick<Db, "prepare">;

export type Position = "off" | "watch" | "on";
/** A switch with three positions. Anything else than one of the three words is `otherwise`. */
export function positionOf(raw: string | undefined, otherwise: Position): Position {
  const word = raw?.trim().toLowerCase();
  return word === "off" || word === "watch" || word === "on" ? word : otherwise;
}
export const meterPosition = (env: Readonly<Record<string, string | undefined>> = process.env): Position =>
  positionOf(env.MERRYMEN_COST_METER, "watch");

/** What was paid for: a look of the Brain, another question about trading, or a message (what is said to people). */
export type SpendKind = "looks" | "asks" | "talks";
const KINDS = ["looks", "asks", "talks"] as const satisfies readonly SpendKind[];

export interface Spend {
  what: SpendKind;
  /** Micro-dollars. Null: it was paid for, and nobody can say how much. */
  usd6: number | null;
}

/**
 * Where this process says what it has just paid for. One process serves one
 * agent, and index.ts listens; in any other process nobody does, unless the
 * question itself names its listener (llm.ts `Bill.tell`).
 */
export const spends = {
  listener: null as ((s: Spend) => void) | null,
  say(s: Spend): void {
    this.listener?.(s);
  },
};

/** What the Brain says that an answer of its own cost. One for which no model was asked cost nothing, and is none. */
export function sayBrain(what: SpendKind, cost: unknown): void {
  const { model_calls: calls, usd } = (cost && typeof cost === "object" ? cost : {}) as { model_calls?: unknown; usd?: unknown };
  if (typeof calls !== "number" || calls <= 0) return;
  // Tokens at no price: the Brain had none for the model that it asked (its budget.py says which).
  spends.say({ what, usd6: typeof usd === "number" && usd > 0 ? usd * 1e6 : null });
}

/** One agent's day, one place that writes it: "worker", or "web" for what is answered there. */
export type CostSum = Record<SpendKind | `${SpendKind}_usd6` | "unpriced", number>;
const nothing = (): CostSum => ({ looks: 0, looks_usd6: 0, asks: 0, asks_usd6: 0, talks: 0, talks_usd6: 0, unpriced: 0 });
const SUMS = [...KINDS.flatMap((k) => [k, `${k}_usd6`] as const), "unpriced"] as const;

export const DAY_SEC = 86_400;
/** The UTC day of a moment, as the table writes it. */
export const dayOf = (sec: number): string => new Date(sec * 1000).toISOString().slice(0, 10);
const startOf = (day: string): number => Date.parse(`${day}T00:00:00Z`) / 1000;

/** Add to an agent's day, in one statement; both databases. */
export async function addToDay(db: Book, agentId: string, place: string, nowSec: number, add: CostSum): Promise<void> {
  await db
    .prepare(
      `INSERT INTO cost_days (agent_id, day, place, ${SUMS.join(", ")}, updated_at) VALUES (?, ?, ?, ${SUMS.map(() => "?").join(", ")}, ?)
       ON CONFLICT (agent_id, day, place) DO UPDATE SET ${SUMS.map((c) => `${c} = cost_days.${c} + excluded.${c}`).join(", ")}, updated_at = excluded.updated_at`,
    )
    .run(agentId, dayOf(nowSec), place, ...SUMS.map((c) => Math.round(add[c])), nowSec);
}

/** One thing that was paid for, added to its agent's day: for a process that serves many agents. */
export async function addSpend(db: Book, agentId: string, place: string, s: Spend, nowSec = Math.floor(Date.now() / 1000)): Promise<void> {
  await addToDay(db, agentId, place, nowSec, plus(nothing(), s));
}

function plus(sum: CostSum, s: Spend): CostSum {
  return { ...sum, [s.what]: sum[s.what] + 1, [`${s.what}_usd6`]: sum[`${s.what}_usd6`] + (s.usd6 ?? 0), unpriced: sum.unpriced + (s.usd6 === null ? 1 : 0) };
}

/** What one operation cost us, and when it was sent. */
export interface Fee {
  at: number;
  wei: bigint;
}

/** A second row of an operation, written down later by another hand, is looked for this far behind the first. */
const COPY_SEC = 7 * DAY_SEC;

/**
 * The network fees paid FOR this account from `fromSec` until `untilSec`, each
 * operation once and at its first row, the oldest first. Both columns say who
 * paid; only what we did is here. The run (epoch) is not asked: starting over
 * does not give a fee back.
 */
export async function feesPaidFor(db: Book, agentId: string, fromSec: number, untilSec: number): Promise<Fee[]> {
  const rows = (await db
    .prepare(
      `SELECT id, LOWER(user_op_hash) AS op, sponsored_gas_wei AS wei, created_at AS at FROM trades
        WHERE agent_id = ? AND created_at >= ? AND created_at < ? AND sponsored_gas_wei IS NOT NULL AND sponsored_gas_wei <> ''
        ORDER BY created_at, id`,
    )
    .all(agentId, fromSec - COPY_SEC, untilSec)) as { id: number; op: string | null; wei: string; at: number }[];
  const paid = new Map<string, Fee>();
  for (const r of rows) {
    const op = r.op || `row:${r.id}`;
    if (/^\d+$/.test(r.wei) && !paid.has(op)) paid.set(op, { at: Number(r.at), wei: BigInt(r.wei) });
  }
  return [...paid.values()].filter((f) => f.at >= fromSec);
}

/** How often a worker counts the fees of its day anew. */
const FEES_EVERY_SEC = 600;

/** The worker's own: everything is about the one account that is armed. */
export class CostMeter {
  private open: CostSum | null = null;
  private last: Promise<void> = Promise.resolve();
  private countedAt = -Infinity;
  private countedDay = "";
  private saidWhy = "";
  constructor(
    private readonly o: {
      position: Position;
      book: () => Book;
      agent: () => string | null;
      log?: (line: string) => void;
      nowSec?: () => number;
    },
  ) {}

  private now = (): number => this.o.nowSec?.() ?? Math.floor(Date.now() / 1000);

  add(s: Spend): void {
    if (this.o.position === "off") return;
    this.open = plus(this.open ?? nothing(), s);
    this.last = this.last.then(() => this.write());
  }

  /** What has been said so far is written, or kept for the next time. */
  settled(): Promise<void> {
    return this.last;
  }

  private async write(): Promise<void> {
    const agent = this.o.agent(), sum = this.open;
    if (!agent || !sum) return; // Before an account is armed nobody is there to write it to.
    this.open = null;
    try {
      await addToDay(this.o.book(), agent, "worker", this.now(), sum);
    } catch (e) {
      const since = this.open as CostSum | null;
      this.open = since ? (Object.fromEntries(SUMS.map((c) => [c, since[c] + sum[c]])) as CostSum) : sum;
      this.cannot(e);
    }
  }

  /** Today's fees, and once more those of the day before when a day begins. `price8` is asked only when there are any. */
  async countFees(price8: () => Promise<bigint | null>): Promise<void> {
    const agent = this.o.agent(), now = this.now();
    if (this.o.position === "off" || !agent || now - this.countedAt < FEES_EVERY_SEC) return;
    this.countedAt = now;
    if (this.open) this.last = this.last.then(() => this.write()); // What was asked before an account was armed, or could not be written.
    const today = dayOf(now), days = this.countedDay === today ? [today] : [dayOf(now - DAY_SEC), today];
    try {
      const db = this.o.book();
      for (const day of days) {
        const fees = await feesPaidFor(db, agent, startOf(day), startOf(day) + DAY_SEC);
        if (!fees.length) continue;
        const eth = await price8();
        if (eth === null) return; // Without a price nothing is written; the next count has one.
        await db
          .prepare(
            `INSERT INTO cost_days (agent_id, day, place, fees, fees_usd6, updated_at) VALUES (?, ?, 'worker', ?, ?, ?)
             ON CONFLICT (agent_id, day, place) DO UPDATE SET fees = excluded.fees, fees_usd6 = excluded.fees_usd6, updated_at = excluded.updated_at`,
          )
          .run(agent, day, fees.length, Number(gasCostUsdg(fees.reduce((a, f) => a + f.wei, 0n), eth)), now);
      }
      this.countedDay = today;
    } catch (e) {
      this.cannot(e);
    }
  }

  private cannot(e: unknown): void {
    const why = e instanceof Error ? e.message : String(e);
    if (why !== this.saidWhy) this.o.log?.(`[cost] not written down: ${why}`);
    this.saidWhy = why;
  }
}

// ── the fleet ────────────────────────────────────────────────────────────────

const COLUMNS = ["agent_id", "day", "place", ...SUMS, "fees", "fees_usd6", "updated_at"] as const;
type CostRow = Record<(typeof COLUMNS)[number], unknown>;
const num = (v: unknown): number => Number(v ?? 0) || 0;
/** Of a day whose book was begun anew on the way, the fuller count speaks, with its own dollars. */
const FULLER = [...KINDS, "fees"] as const;

/** A look is less than a cent, and so is the whole day of a quiet agent. */
const dollars = (usd6: number): string => `$${(usd6 / 1e6).toFixed(usd6 < 1e6 ? 3 : 2)}`;

/**
 * The supervisor's half: carries the days up to the shared database, and says
 * the day that has ended in the log, once: every agent, the dearest first, and
 * all of them together.
 */
export class FleetCosts {
  /** Up to which moment each agent's rows have been carried, and the ones of that very second. */
  private readonly carried = new Map<string, { upTo: number; rows: Set<string> }>();
  private saidDay = "";
  constructor(
    private readonly position: Position,
    private readonly log: (line: string) => void,
    private readonly nowSec: () => number = () => Math.floor(Date.now() / 1000),
  ) {}

  /** Never throws: a day that did not come up now comes with the next pass. */
  async carry(tenant: string, child: Book, shared: Book): Promise<void> {
    if (this.position === "off") return;
    // After its own start it looks at the last week again; what is older was carried by the one before it.
    const done = this.carried.get(tenant) ?? { upTo: this.nowSec() - 7 * DAY_SEC, rows: new Set<string>() };
    this.carried.set(tenant, done);
    try {
      const rows = (await child.prepare(`SELECT ${COLUMNS.join(", ")} FROM cost_days WHERE updated_at >= ? ORDER BY updated_at`).all(done.upTo)) as CostRow[];
      for (const r of rows) {
        const values = COLUMNS.map((c) => r[c] ?? null), word = values.join("|");
        if (done.rows.has(word)) continue;
        await shared
          .prepare(
            `INSERT INTO cost_days (${COLUMNS.join(", ")}) VALUES (${COLUMNS.map(() => "?").join(", ")})
             ON CONFLICT (agent_id, day, place) DO UPDATE SET
               ${FULLER.map((k) => `${k}_usd6 = CASE WHEN excluded.${k} >= cost_days.${k} THEN excluded.${k}_usd6 ELSE cost_days.${k}_usd6 END, ${k} = CASE WHEN excluded.${k} >= cost_days.${k} THEN excluded.${k} ELSE cost_days.${k} END`).join(", ")},
               unpriced = CASE WHEN excluded.unpriced >= cost_days.unpriced THEN excluded.unpriced ELSE cost_days.unpriced END,
               updated_at = excluded.updated_at`,
          )
          .run(...values);
        if (num(r.updated_at) > done.upTo) done.rows.clear();
        done.upTo = num(r.updated_at);
        done.rows.add(word);
      }
    } catch {
      /* a book from before the table, or a database that is away: both say so elsewhere */
    }
  }

  async sayYesterday(shared: Book): Promise<void> {
    const now = this.nowSec(), day = dayOf(now - DAY_SEC);
    // A quarter of an hour into the day, when the workers have counted the last fees of the one before.
    if (this.position === "off" || this.saidDay === day || now % DAY_SEC < 900) return;
    try {
      const lines = await costLines(shared, day);
      this.saidDay = day;
      for (const line of lines) this.log(line);
    } catch {
      /* the next pass says it */
    }
  }
}

const AT_MOST = 20;

/** One day in words, for the operator's log: the fleet, then its dearest agents with their last 30 days. */
export async function costLines(db: Book, day: string): Promise<string[]> {
  const from = dayOf(startOf(day) - 29 * DAY_SEC);
  const rows = (await db.prepare(`SELECT ${COLUMNS.join(", ")} FROM cost_days WHERE day >= ? AND day <= ?`).all(from, day)) as CostRow[];
  const sumOf = (some: CostRow[]) => {
    const of = (c: (typeof COLUMNS)[number]) => some.reduce((a, r) => a + num(r[c]), 0);
    const thinking = of("looks_usd6") + of("asks_usd6"), talking = of("talks_usd6"), fees = of("fees_usd6");
    return { looks: of("looks"), asks: of("asks"), talks: of("talks"), ops: of("fees"), unpriced: of("unpriced"), thinking, talking, fees, all: thinking + talking + fees };
  };
  const words = (s: ReturnType<typeof sumOf>) =>
    `thinking ${dollars(s.thinking)} (${s.looks} looks, ${s.asks} questions), messages ${dollars(s.talking)} (${s.talks}), ` +
    `network fees ${dollars(s.fees)} (${s.ops}), together ${dollars(s.all)}` + (s.unpriced ? `; ${s.unpriced} answers without a price are not in it` : "");
  const today = rows.filter((r) => String(r.day) === day);
  if (!today.length) return [];
  const agents = [...new Set(today.map((r) => String(r.agent_id)))]
    .map((id) => ({ id, day: sumOf(today.filter((r) => r.agent_id === id)), month: sumOf(rows.filter((r) => r.agent_id === id)) }))
    .sort((a, b) => b.day.all - a.day.all);
  return [
    `cost| ${day} ${agents.length} agents: ${words(sumOf(today))}; the last 30 days ${dollars(sumOf(rows).all)}`,
    ...agents.slice(0, AT_MOST).map((a) => `cost| ${day} ${a.id.slice(0, 10)}…: ${words(a.day)}; its last 30 days ${dollars(a.month.all)}`),
    ...(agents.length > AT_MOST ? [`cost| ${day} and ${agents.length - AT_MOST} more, each of them cheaper`] : []),
  ];
}
