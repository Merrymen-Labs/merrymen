/**
 * ONE LINE A DAY THAT SAYS WHERE BUYS ARE LOST: how many coins an agent was
 * offered, how many it looked at, how often it said yes, how many of those came
 * through the trial, were sent, landed and stand in the book, and why most were
 * lost on the way from one to the next. Real and pretend money apart.
 *
 * COUNTED ANEW EACH TIME from what is written down: a yes is a row of
 * `decisions`, and what became of it is its row in `trades`. So a restart counts
 * the same again, and an operation written down twice is one buy.
 *
 * A REASON IS SAID ONLY WHEN SOMEBODY FILED IT. A coin of which nobody said why
 * is "nothing-written", and never "waits for its turn".
 *
 * ONLY WHAT NOBODY WROTE DOWN HAS ROWS HERE (`buy_notes`): each coin once a day
 * and why it went no further, how often the coin feed was asked and answered, the
 * reviews that came to no verdict, whether a buy came through its trial, and for a
 * yes that never became an order, why, and which money it was about.
 *
 * A BUY BELONGS TO THE DAY OF ITS YES. One that is sent or lands after midnight
 * still counts there, so no day lands more than it sent.
 *
 * IT DECIDES NOTHING and it never throws: a note that could not be written stops no trade.
 */
import { randomUUID } from "node:crypto";
import { CASH } from "../../packages/core/src/index";
import { railOfTrade, RECEIPT_UNRESOLVED } from "./autonomy-funnel";
import type { ShadowOutcome } from "./brain-shadow";
import { DAY_SEC, dayOf } from "./cost-meter";
import type { Db } from "./db";
import type { Classified } from "./decision-funnel";
import { redactUrls } from "./redact-urls";
import { SHADOW_SOURCES } from "./thesis-policy";

type Book = Pick<Db, "prepare">;
const nowSec = (): number => Math.floor(Date.now() / 1000);
const startOf = (day: string): number => Date.parse(`${day}T00:00:00Z`) / 1000;
const messageOf = (e: unknown): string => redactUrls(e instanceof Error ? e.message : String(e)).slice(0, 200);

// ── the notes ───────────────────────────────────────────────────────────────

/**
 * `search`, `away`: how often the coin feed answered and did not; without an answer "none found" is not known.
 * `noverdict`: reviews that came to none. These three are counted by each process for itself, and added up.
 * `sum`: the coins of a day in one row, for the shared database.
 */
type What = "search" | "away" | "noverdict" | "found" | "looked" | "yes" | "trial" | "sum";
interface Note { agent_id: string; day: string; paper: number; what: What; about: string; why: string | null; n: number; at: number }
const COLUMNS = ["agent_id", "day", "paper", "what", "about", "why", "n", "at"] as const;

const SAID_YES = "yes", WAITING = "waits-for-its-turn", NO_WORD = "nothing-written";

/** A reason as one word of ours. A rule can carry an error's text or a model's; those get a word and are not repeated. */
export function reasonOf(text: string | null | undefined): string {
  const t = (text ?? "").trim();
  if (!t) return NO_WORD;
  if (t.startsWith("couldn't submit:")) return "could-not-submit";
  if (t.startsWith("paper: ")) return "paper-fill-refused";
  if (t.startsWith("review: ")) return "broker-review-refused";
  // What the Brain refused with is what tells an operator what to do.
  const code = t.replace(/^brain-refused: /, "brain-").split(":")[0]!.trim().toLowerCase();
  return /^[a-z][a-z0-9-]{0,47}$/.test(code) && !/0x|[0-9a-f]{16}/.test(code) ? code : "other";
}

/** A coin that had its turn and got no verdict: the next round lists it again, and that is not why it was not looked at. */
const HAD_ITS_TURN = /^(brain-(?!not-configured$)|evidence-unavailable$|review-not-run$|portfolio-quality-insufficient$)/;
/** Nobody was paid for these: no model was asked, or none was there. */
const UNPAID = /^(brain-(unreachable|provider-unavailable|schema-version-unsupported)|portfolio-quality-insufficient)$/;

/** Before the reason of a whole round, which is a coin's only while it has none of its own. */
const ROUND = "*";

/** Which of two words about one coin stands: the later one. But a yes stays, and silence takes nothing back. */
const later = (was: string | null, now: string | null): string | null =>
  now === null || was === SAID_YES || (now.startsWith(ROUND) && was !== null && was !== WAITING) || (now === WAITING && HAD_ITS_TURN.test(was ?? "")) ? was : now;

/** A yes stays one, a reason is never taken back, and no count goes down. */
async function write(db: Book, notes: readonly Note[]): Promise<void> {
  for (let i = 0; i < notes.length; i += 100) {
    const some = notes.slice(i, i + 100);
    await db
      .prepare(
        `INSERT INTO buy_notes (${COLUMNS.join(", ")}) VALUES ${some.map(() => `(${COLUMNS.map(() => "?").join(", ")})`).join(", ")}
         ON CONFLICT (agent_id, day, paper, what, about) DO UPDATE SET
           why = CASE WHEN buy_notes.why = '${SAID_YES}' THEN buy_notes.why ELSE COALESCE(excluded.why, buy_notes.why) END, n = excluded.n, at = excluded.at
         WHERE excluded.n >= buy_notes.n`,
      )
      .run(...some.flatMap((r) => COLUMNS.map((c) => r[c])));
  }
}

const FLUSH_SEC = 60, KEPT_DAYS = 8;

/** The worker's own: everything is about the one account that is armed. */
export class BuyNotes {
  private readonly run = randomUUID().slice(0, 8);
  private notes = new Map<string, Note>();
  private changed = new Set<string>();
  private recalled = false;
  private flushedAt = -Infinity;
  private cleanedDay = "";
  private saidWhy = "";
  private last: Promise<void> = Promise.resolve();
  constructor(
    private readonly o: {
      book: () => Book;
      agent: () => string | null;
      pretend: () => boolean;
      log?: (line: string) => void;
      nowSec?: () => number;
    },
  ) {}

  private note(what: What, about: string, why: string | null): Note | null {
    const agent = this.o.agent();
    if (!agent) return null;
    const at = (this.o.nowSec ?? nowSec)();
    return { agent_id: agent, day: dayOf(at), paper: this.o.pretend() ? 1 : 0, what, about, why, n: 0, at };
  }

  private keep(what: "found" | "looked", coin: string, why: string | null): void {
    try {
      const about = coin.toLowerCase();
      if (!/^0x[0-9a-f]{40}$/.test(about)) return;
      const note = this.note(what, about, why);
      if (!note) return;
      const key = keyOf(note), was = this.notes.get(key);
      if (was && later(was.why, why) === was.why) return;
      this.notes.set(key, note);
      this.changed.add(key);
    } catch { /* a reading aid; the tick goes on */ }
  }
  private count(what: "search" | "away" | "noverdict", why: string | null): void {
    try {
      const note = this.note(what, `${this.run} ${why ?? ""}`.trim(), why);
      if (!note) return;
      const key = keyOf(note);
      this.notes.set(key, { ...note, n: (this.notes.get(key)?.n ?? 0) + 1 });
      this.changed.add(key);
    } catch { /* as above */ }
  }

  /** The coin feed was asked: these came, or null, nobody answered. */
  searched(coins: Iterable<string> | null): void {
    this.count(coins ? "search" : "away", null);
    for (const coin of coins ?? []) this.keep("found", coin, null);
  }
  /** Where the funnel filed a coin (decision-funnel.ts), before anybody looked at it. */
  stopped(coin: string, detail: string): void {
    this.keep("found", coin, reasonOf(detail));
  }
  waits(coin: string): void {
    this.keep("found", coin, WAITING);
  }
  /** A whole tick that looks at nothing: that is why the coins which nothing else stopped were not looked at. */
  blocked(detail: string): void {
    for (const c of this.ofToday()) if (c.what === "found") this.keep("found", c.about, ROUND + reasonOf(detail));
  }
  private ofToday(): Note[] {
    try {
      const here = this.note("found", "", null);
      return here ? [...this.notes.values()].filter((c) => moneyKey(c) === moneyKey(here)) : [];
    } catch {
      return [];
    }
  }
  /** The entry rules looked at it, with no review to pay for. */
  byRules(coin: string): void {
    this.keep("found", coin, null);
    this.keep("looked", coin, "entry-rules");
  }
  /** A review that came back, and how the funnel files it. `held`: it was about leaving a coin, and only a buy that it asked for counts. */
  reviewed(coin: string, held: boolean, outcome: Pick<ShadowOutcome, "ran"> & { result?: { ok: boolean } }, c: Classified | null): void {
    if (!c) return;
    const why = reasonOf(c.detail), approved = c.stage === "BRAIN_APPROVED" && c.candidateAction === "buy";
    const yes = approved || why === "add-to-position-unsupported";
    if (outcome.ran && !outcome.result?.ok) this.count("noverdict", why);
    if (!held && outcome.ran && !UNPAID.test(why)) this.keep("looked", coin, yes ? SAID_YES : why);
    if (yes) this.yes(c.decisionId, approved ? null : why);
  }
  /** A yes, about which money, and the last word on what became of it. */
  yes(decisionId: string | null | undefined, why: string | null, coin?: string | null): void {
    if (coin && this.ofToday().some((c) => c.about === coin.toLowerCase())) this.keep("looked", coin, SAID_YES);
    if (decisionId) this.now("yes", decisionId, why === null ? null : reasonOf(why));
  }
  /** The whole buy came through its trial. Written before anything is signed, so that no sent buy lacks it. */
  trial(decisionId: string | null | undefined): Promise<void> {
    if (decisionId) this.now("trial", decisionId, null);
    return this.last;
  }

  private now(what: "yes" | "trial", about: string, why: string | null): void {
    try {
      const note = this.note(what, about, why);
      if (note) this.last = this.last.then(() => this.put([note])).then(() => {});
    } catch { /* as above */ }
  }

  private async put(notes: Note[]): Promise<boolean> {
    try {
      await write(this.o.book(), notes);
      return true;
    } catch (e) {
      this.away(e);
      return false;
    }
  }
  private away(e: unknown): void {
    const why = messageOf(e);
    if (why !== this.saidWhy) this.o.log?.(`[buys] not written down: ${why}`);
    this.saidWhy = why;
  }

  /** A restart goes on from what its book says of today. */
  private async recall(today: string): Promise<void> {
    const rows = (await this.o.book().prepare(`SELECT ${COLUMNS.join(", ")} FROM buy_notes WHERE day = ? AND what IN ('found', 'looked')`).all(today)) as Note[];
    for (const r of rows) {
      const key = keyOf(r), is = this.notes.get(key);
      this.notes.set(key, is ? { ...is, why: later(r.why, is.why) } : r);
    }
    this.recalled = true;
  }

  /** The coins since the last minute, or, `now`, whatever there is. Called after every tick. */
  flush(now = false): Promise<void> {
    const at = (this.o.nowSec ?? nowSec)(), today = dayOf(at);
    if (!now && at - this.flushedAt < FLUSH_SEC) return this.last;
    this.flushedAt = at;
    this.last = this.last.then(async () => {
      try {
        if (!this.recalled) await this.recall(today);
      } catch (e) {
        return this.away(e); // Written over unread, a reason would be lost: the next minute does both.
      }
      const keys = [...this.changed];
      this.changed.clear();
      if (keys.length && !(await this.put(keys.map((k) => this.notes.get(k)!)))) for (const k of keys) this.changed.add(k);
      if (this.cleanedDay === today) return;
      for (const [k, c] of this.notes) if (c.day !== today && !this.changed.has(k)) this.notes.delete(k);
      try {
        await this.o.book().prepare("DELETE FROM buy_notes WHERE day < ?").run(dayOf(at - KEPT_DAYS * DAY_SEC));
        this.cleanedDay = today;
      } catch { /* the next minute does it */ }
    });
    return this.last;
  }
}

// ── the count ───────────────────────────────────────────────────────────────

/** Between which two stages, in the words of the line. */
const STEPS = { look: "before a look", yes: "at the look", trial: "before or in the trial", sending: "before sending", landing: "on the way", booking: "before the book" } as const;
type Step = keyof typeof STEPS;
type Reasons = Record<string, number>;

export interface Stages {
  /** Null: nobody wrote down that this agent looked for coins and got an answer. */
  found: number | null;
  looked: number | null;
  /** How often the coin feed was asked, and how often it answered. */
  asked: number;
  answered: number;
  /** Reviews that came to no verdict, a held coin's too. */
  noVerdict: Reasons;
  yes: number;
  tried: number;
  /** Sent, or filled, and no trial of it is written down. */
  untried: number;
  sent: number;
  landed: number;
  booked: number;
  /** Said yes to or sent a moment ago, or sent and not heard of: not lost. */
  open: number;
  toSent: number[];
  toLanded: number[];
  lost: Record<Step, Reasons>;
}
export type Money = "real" | "pretend";
export type AgentDay = Record<Money, Stages>;

const none = (): Stages => ({ found: null, looked: null, asked: 0, answered: 0, noVerdict: {}, yes: 0, tried: 0, untried: 0, sent: 0, landed: 0, booked: 0, open: 0, toSent: [], toLanded: [], lost: { look: {}, yes: {}, trial: {}, sending: {}, landing: {}, booking: {} } });
const add = (to: Reasons, why: string, n = 1): void => { to[why] = (to[why] ?? 0) + n; };

/** The coins of one agent, day and money: of each why it went no further, and what came of the look at it (null: none). */
type Coins = Record<string, [why: string | null, look: string | null]>;
function coinsOf(notes: readonly Note[]): Coins {
  const out: Coins = {};
  for (const r of notes) {
    const c = (out[r.about] ??= [null, null]);
    if (r.what === "looked") c[1] = r.why ?? NO_WORD;
    else c[0] = r.why;
  }
  return out;
}
/** What another book of the same day says, put on top. */
function onTop(was: Coins, now: Coins): Coins {
  const out = { ...was };
  for (const [about, [why, look]] of Object.entries(now)) out[about] = [later(was[about]?.[0] ?? null, why), later(was[about]?.[1] ?? null, look)];
  return out;
}
function countCoins(s: Stages, coins: Coins): void {
  s.found = s.looked = 0;
  for (const [why, look] of Object.values(coins)) {
    s.found += 1;
    if (look === null) add(s.lost.look, why?.replace(ROUND, "") ?? NO_WORD);
    else s.looked += 1;
    if (look !== null && look !== SAID_YES) add(s.lost.yes, look);
  }
}
const COIN_NOTES: ReadonlySet<What> = new Set(["found", "looked"]);
const moneyKey = (r: Note): string => [r.agent_id, r.day, Number(r.paper)].join("|");
const keyOf = (r: Note): string => [moneyKey(r), r.what, r.about].join("|");
function byMoney(notes: readonly Note[]): Map<string, Note[]> {
  const out = new Map<string, Note[]>();
  for (const r of notes) if (COIN_NOTES.has(r.what)) out.set(moneyKey(r), [...(out.get(moneyKey(r)) ?? []), r]);
  return out;
}

interface TradeRow {
  id: number; agent_id: string; decision_id: string | null; kind: string; sell_token: string | null; buy_token: string | null; status: string; reject_rule: string | null;
  created_at: number; settled_at: number | null; user_op_hash: string | null; fill_side: string | null; fill_qty_raw: string | null; action: string | null; yes_at: number | null;
}
interface Buy { agent: string; yesAt: number | null; at: number; word: string | null; rows: TradeRow[] }

const CASHES: ReadonlySet<string> = new Set([CASH.USDG.toLowerCase(), CASH.WETH.toLowerCase()]);
function isBuy(t: TradeRow): boolean {
  if (t.kind === "energy-buy") return false;
  if (t.action !== null) return t.action === "buy";
  return t.fill_side === "buy" || (!!t.sell_token && !!t.buy_token && CASHES.has(t.sell_token.toLowerCase()) && !CASHES.has(t.buy_token.toLowerCase()));
}
/** How far a row got: 0 refused, 1 sent, 2 landed, 3 in the book. */
function gotTo(t: TradeRow): number {
  if (t.status === "paper") return 3;
  if (t.status === "landed") return t.fill_side === "buy" && t.fill_qty_raw ? 3 : 2;
  return t.status !== "rejected" || t.reject_rule === RECEIPT_UNRESOLVED ? 1 : 0;
}

/** A yes that nothing is written about yet is not lost: a review counts for a minute, and the trial and the signing take their time. */
const FRESH_SEC = 180;

/** One UTC day of every agent in this database, by its lowercased account. */
export async function countBuys(db: Book, day: string, o: { nowSec?: number; modeOf?: (agent: string) => string | null } = {}): Promise<Map<string, AgentDay>> {
  const from = startOf(day), to = from + DAY_SEC, now = o.nowSec ?? nowSec();
  const said = (await db
    .prepare(`SELECT id, agent_id, at, dropped_rule FROM decisions WHERE at >= ? AND at < ? AND action = 'buy' AND source NOT IN (${SHADOW_SOURCES.map(() => "?").join(", ")})`)
    .all(from, to, ...SHADOW_SOURCES)) as { id: string; agent_id: string; at: number; dropped_rule: string | null }[];
  const trades = (await db
    .prepare(
      `SELECT t.id, t.agent_id, t.decision_id, t.kind, t.sell_token, t.buy_token, t.status, t.reject_rule, t.created_at, t.budget_settled_at AS settled_at,
              t.user_op_hash, t.fill_side, t.fill_qty_raw, d.action, d.at AS yes_at
         FROM trades t LEFT JOIN decisions d ON d.id = t.decision_id
        WHERE t.created_at >= ? AND t.created_at < ? AND (d.action = 'buy' OR d.action IS NULL) ORDER BY t.created_at, t.id`,
    )
    .all(from - DAY_SEC, to + DAY_SEC)) as TradeRow[]; // A day more on either side: what was sent after midnight, and the first row of an operation that has a second.
  const notes = (await db
    .prepare(`SELECT ${COLUMNS.join(", ")} FROM buy_notes WHERE day = ? OR (day = ? AND what IN ('yes', 'trial'))`)
    .all(day, dayOf(to))) as Note[];

  const out = new Map<string, AgentDay>();
  const of = (agent: string): AgentDay => {
    const id = agent.toLowerCase(), have = out.get(id) ?? { real: none(), pretend: none() };
    out.set(id, have);
    return have;
  };

  const at = (r: Note): Stages => of(r.agent_id)[Number(r.paper) ? "pretend" : "real"];
  for (const some of byMoney(notes).values()) countCoins(at(some[0]!), coinsOf(some));
  for (const r of notes) {
    if (r.what === "sum") countCoins(at(r), JSON.parse(r.why!) as Coins);
    else if (r.what === "noverdict") add(at(r).noVerdict, r.why ?? NO_WORD, Number(r.n));
    else if (r.what === "search" || r.what === "away") {
      at(r).asked += Number(r.n);
      if (r.what === "search") at(r).answered += Number(r.n);
    }
  }
  for (const d of out.values()) for (const s of [d.real, d.pretend]) if (s.answered) Object.assign(s, { found: s.found ?? 0, looked: s.looked ?? 0 });

  // Each yes with every row that came of it. A row without its yes is a buy by its operation.
  const buys = new Map<string, Buy>(), byOp = new Map<string, Buy>();
  for (const d of said) buys.set(d.id, { agent: d.agent_id, yesAt: Number(d.at), at: Number(d.at), word: d.dropped_rule, rows: [] });
  for (const t of [...trades.filter((r) => r.yes_at !== null), ...trades.filter((r) => r.yes_at === null)]) {
    const at = Number(t.yes_at ?? t.created_at), op = t.user_op_hash ? `${t.agent_id}|${t.user_op_hash}`.toLowerCase() : null;
    if (!isBuy(t)) continue;
    const key = t.decision_id ?? op ?? `row:${t.id}`;
    let buy = (op ? byOp.get(op) : undefined) ?? buys.get(key);
    if (!buy) {
      buy = { agent: t.agent_id, yesAt: t.yes_at === null ? null : at, at, word: null, rows: [] };
      if (at >= from && at < to) buys.set(key, buy);
    }
    if (op) byOp.set(op, buy);
    buy.rows.push(t);
  }

  const yesNotes = new Map(notes.filter((r) => r.what === "yes").sort((a, b) => Number(a.at) - Number(b.at)).map((r) => [r.about, r]));
  const trials = new Set(notes.filter((r) => r.what === "trial").map((r) => r.about));
  for (const [key, b] of buys) {
    const best = b.rows.reduce<TradeRow | null>((a, t) => (a && gotTo(a) >= gotTo(t) ? a : t), null), got = best ? gotTo(best) : 0;
    const refused = b.rows.filter((t) => gotTo(t) === 0).at(-1), note = yesNotes.get(key), mode = o.modeOf?.(b.agent.toLowerCase()) ?? null;
    const pretend = got > 0 ? best!.status === "paper"
      : note ? Number(note.paper) === 1
      : refused ? railOfTrade(refused.status, refused.reject_rule ?? "", mode) === "paper" : mode !== "live";
    const s = of(b.agent)[pretend ? "pretend" : "real"], tried = trials.has(key);
    s.yes += 1;
    if (tried) s.tried += 1;
    if (got === 0) {
      const word = refused?.reject_rule ?? note?.why ?? b.word;
      if (!word && !refused && now - b.at < FRESH_SEC) s.open += 1;
      else add(tried ? s.lost.sending : s.lost.trial, reasonOf(word));
      continue;
    }
    if (!tried) s.untried += 1;
    if (got === 3) s.booked += 1;
    if (pretend) continue;
    s.sent += 1;
    if (b.yesAt !== null) s.toSent.push(Math.max(0, Number(best!.created_at) - b.yesAt));
    if (got === 1) {
      if (best!.status === "submitted" || best!.reject_rule === RECEIPT_UNRESOLVED) s.open += 1;
      else add(s.lost.landing, best!.reject_rule ? reasonOf(best!.reject_rule) : best!.status);
      continue;
    }
    s.landed += 1;
    if (best!.settled_at !== null) s.toLanded.push(Math.max(0, Number(best!.settled_at) - Number(best!.created_at)));
    if (got === 2) add(s.lost.booking, "amount-not-read");
  }
  return out;
}

/** Several agents as one. Of how many the coins are not known is said beside it. */
function together(days: readonly Stages[]): Stages {
  const out = none();
  for (const d of days) {
    for (const k of ["found", "looked"] as const) if (d[k] !== null) out[k] = (out[k] ?? 0) + d[k];
    for (const k of ["asked", "answered", "yes", "tried", "untried", "sent", "landed", "booked", "open"] as const) out[k] += d[k];
    out.toSent.push(...d.toSent);
    out.toLanded.push(...d.toLanded);
    for (const [why, n] of Object.entries(d.noVerdict)) add(out.noVerdict, why, n);
    for (const step of Object.keys(STEPS) as Step[]) for (const [why, n] of Object.entries(d.lost[step])) add(out.lost[step], why, n);
  }
  return out;
}

// ── the words ───────────────────────────────────────────────────────────────

const middle = (all: readonly number[]): number | null => {
  const s = [...all].sort((a, b) => a - b), i = s.length >> 1;
  return s.length ? Math.round(s.length % 2 ? s[i]! : (s[i - 1]! + s[i]!) / 2) : null;
};
const top = (r: Reasons): [string, number][] => Object.entries(r).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const totalOf = (r: Reasons): number => Object.values(r).reduce((a, n) => a + n, 0);
const idsOf = (days: ReadonlyMap<string, AgentDay>, running: readonly string[]): string[] => [...new Set([...running.map((a) => a.toLowerCase()), ...days.keys()])].sort();
const searched = (d: AgentDay | undefined): boolean => !!d && (d.real.found !== null || d.pretend.found !== null);
const written = (s: Stages): boolean => s.found !== null || s.yes > 0 || s.asked > 0 || totalOf(s.noVerdict) > 0;

function wordsOf(money: Money, s: Stages): string {
  const count = (n: number | null) => (n === null ? "not known" : String(n)), took = (all: number[]) => { const m = middle(all); return m === null ? "not known" : `${m} s`; };
  const lost = (Object.keys(STEPS) as Step[]).flatMap((step) => {
    const [first] = top(s.lost[step]);
    return first ? [`${totalOf(s.lost[step])} ${STEPS[step]} (${first[0]} ${first[1]})`] : [];
  });
  const [noVerdict] = top(s.noVerdict);
  return `${money} money: found ${count(s.found)}${s.answered < s.asked ? ` (the coin feed answered ${s.answered} of ${s.asked} times)` : ""}, looked at ${count(s.looked)}` +
    `${noVerdict ? ` (${totalOf(s.noVerdict)} reviews without a verdict: ${noVerdict[0]} ${noVerdict[1]})` : ""}, yes ${s.yes}, through the trial ${s.tried}${s.untried ? ` (${s.untried} went on without one)` : ""}, ` +
    (money === "real" ? `sent ${s.sent}, landed ${s.landed}, ` : "") + `in the book ${s.booked}` + (s.open ? `, not settled yet ${s.open}` : "") +
    (s.sent ? `; middle time from yes to sent ${took(s.toSent)}, from sent to landed ${took(s.toLanded)}` : "") +
    (lost.length ? `; lost ${lost.join(", ")}` : "");
}

/** One day in words: every agent, then all of them. `running` are named too when nothing is written about them. */
export function buyLines(day: string, days: ReadonlyMap<string, AgentDay>, running: readonly string[]): string[] {
  const ids = idsOf(days, running), blind = ids.filter((id) => !searched(days.get(id))).length;
  const line = (who: string, d: AgentDay | undefined) =>
    `buys| ${day} ${who}: ` + ((["real", "pretend"] as const).flatMap((m) => (d && written(d[m]) ? [wordsOf(m, d[m])] : [])).join(" | ") || "nothing written down");
  const lines = ids.map((id) => line(`${id.slice(0, 10)}…`, days.get(id)));
  if (ids.length > 1) {
    const all = [...days.values()];
    lines.push(line(`all ${ids.length} agents${blind ? ` (coins found not known of ${blind})` : ""}`, { real: together(all.map((d) => d.real)), pretend: together(all.map((d) => d.pretend)) }));
  }
  return lines;
}

/** The same for the heartbeat (fleet-heartbeat.ts): numbers under fixed words, no agent and no text of anybody's. Null is not known. */
export type BuyCounts = Record<string, number | null | Reasons>;
function countsOf(money: Money, days: readonly AgentDay[]): BuyCounts {
  const s = together(days.map((d) => d[money])), lost = (step: Step): Reasons => Object.fromEntries(top(s.lost[step]).slice(0, 3));
  return {
    found: s.found, feedAsked: s.asked, feedAnswered: s.answered, looked: s.looked, noVerdict: Object.fromEntries(top(s.noVerdict).slice(0, 3)), yes: s.yes, tried: s.tried, untried: s.untried,
    ...(money === "real" ? { sent: s.sent, landed: s.landed, yesToSentSec: middle(s.toSent), sentToLandedSec: middle(s.toLanded) } : {}),
    booked: s.booked, open: s.open,
    lostBeforeLook: lost("look"), lostAtLook: lost("yes"), lostInTrial: lost("trial"), lostBeforeSending: lost("sending"),
    ...(money === "real" ? { lostOnTheWay: lost("landing"), lostBeforeTheBook: lost("booking") } : {}),
  };
}

// ── whoever says it ─────────────────────────────────────────────────────────

const CARRY_SEC = 300, COUNT_SEC = 600;

/**
 * The supervisor's half, and a worker's own where there is none: once an hour the
 * day so far, at midnight (UTC) the day that has ended, and that one again when
 * something of it has settled since.
 */
export class FleetBuys {
  private readonly carried = new Map<string, { at: number; day: string; words: Map<string, string> }>();
  private countedAt = -Infinity;
  private saidHour = -1;
  private saidLast: readonly string[] = [];
  private saidWhy = "";
  private cleanedDay = "";
  /** The whole fleet, today and yesterday. Null until it has been counted. */
  counts: Record<string, number | BuyCounts> | null = null;
  constructor(
    private readonly log: (line: string) => void,
    private readonly clock: () => number = nowSec,
  ) {}

  /**
   * A worker's notes, up to the shared database; `last`: its home goes, and nothing waits for the next time.
   * A home is begun anew with every deploy, so its coins go on top of those the one before it carried up.
   * Never throws: what did not come up now comes the next time.
   */
  async carry(tenant: string, child: Book, shared: Book, last = false): Promise<void> {
    const now = this.clock(), today = dayOf(now), done = this.carried.get(tenant);
    if (!last && done && done.day === today && now - done.at < CARRY_SEC) return;
    const words = done?.day === today ? done.words : new Map<string, string>();
    this.carried.set(tenant, { at: now, day: today, words });
    try {
      const notes = (await child.prepare(`SELECT ${COLUMNS.join(", ")} FROM buy_notes WHERE day >= ?`).all(dayOf(now - DAY_SEC))) as Note[];
      const up = notes.filter((r) => !COIN_NOTES.has(r.what));
      for (const some of byMoney(notes).values()) {
        up.push({ ...some[0]!, what: "sum", about: "", why: JSON.stringify(coinsOf(some)), n: 0, at: Math.max(...some.map((r) => Number(r.at))) });
      }
      const word = (r: Note) => `${r.why ?? ""} ${r.n}`, fresh = up.filter((r) => words.get(keyOf(r)) !== word(r)), rows: Note[] = [];
      for (const r of fresh) {
        if (r.what !== "sum") { rows.push(r); continue; }
        const was = (await shared.prepare("SELECT why FROM buy_notes WHERE agent_id = ? AND day = ? AND paper = ? AND what = 'sum' AND about = ''").get(r.agent_id, r.day, r.paper)) as { why: string } | undefined;
        const coins = onTop(was ? (JSON.parse(was.why) as Coins) : {}, JSON.parse(r.why!) as Coins);
        rows.push({ ...r, why: JSON.stringify(coins), n: Object.keys(coins).length });
      }
      if (!rows.length) return;
      await write(shared, rows);
      for (const r of fresh) words.set(keyOf(r), word(r));
    } catch { /* a book from before the table, or a database that is away: both say so elsewhere */ }
  }

  /** Never throws. */
  async pass(db: Book, running: readonly string[]): Promise<void> {
    const now = this.clock(), hour = Math.floor(now / 3600);
    if (hour === this.saidHour && now - this.countedAt < COUNT_SEC) return;
    this.countedAt = now;
    try {
      const agents = (await db.prepare("SELECT smart_account, mode FROM agents").all()) as { smart_account: string; mode: string | null }[];
      const modes = new Map(agents.map((a) => [a.smart_account.toLowerCase(), a.mode])), modeOf = (a: string) => modes.get(a) ?? null;
      const day = dayOf(now), before = dayOf(now - DAY_SEC);
      const today = await countBuys(db, day, { nowSec: now, modeOf }), yesterday = await countBuys(db, before, { nowSec: now, modeOf });
      const [t, y] = [[...today.values()], [...yesterday.values()]];
      this.counts = { at: now, foundNotKnownOf: idsOf(today, running).filter((id) => !searched(today.get(id))).length, realToday: countsOf("real", t), pretendToday: countsOf("pretend", t), realYesterday: countsOf("real", y), pretendYesterday: countsOf("pretend", y) };
      if (hour !== this.saidHour) {
        const ended = buyLines(before, yesterday, running), said = new Set(this.saidLast);
        for (const line of ended) if (!said.has(line)) this.log(line);
        // In the first hour the day that has ended is what there is to say.
        if (hour % 24 !== 0) for (const line of buyLines(day, today, running)) this.log(line);
        this.saidLast = ended;
        this.saidHour = hour;
      }
      if (this.cleanedDay !== day) await db.prepare("DELETE FROM buy_notes WHERE day < ?").run(dayOf(now - KEPT_DAYS * DAY_SEC));
      this.cleanedDay = day;
      this.saidWhy = "";
    } catch (e) {
      const why = messageOf(e);
      if (why !== this.saidWhy) this.log(`buys| not counted: ${why}`);
      this.saidWhy = why;
    }
  }
}
