/**
 * ONE PUBLIC ANSWER, WORKED OUT ONCE FOR EVERYBODY WHO ASKS.
 *
 * Every open page asks the same few questions all day: the feed every ten
 * seconds, the market every thirty, the board every minute. What they hold says
 * nothing about who asks, so one reading serves everybody, and ten thousand
 * open pages cost the database what one does.
 *
 *   fresh    read a moment ago: served as it is.
 *   stale    a little past that: served at once, while ONE new reading runs.
 *   (due)    older still: the caller waits for the new reading, but not for long.
 *   old      no new reading came: the last good one is served, and says how old
 *            it is, up to `keepMs`.
 *   unread   there is nothing good to serve: the answer that says so.
 *
 * ONLY FOR ANSWERS WITH NO CALLER IN THEM. Nothing here knows a login, a
 * cookie or a header, and nothing here may learn one: a reading that depended
 * on who asked would be handed to the next person.
 *
 * A READING THAT FAILED IS NEVER KEPT. A throw, or a value `ok` turns down (a
 * ledger that could not be opened answers `source: "none"`), leaves the last
 * good answer where it is, and an outage ends for everybody with the first
 * reading that works.
 *
 * ONE FAILURE IS ASKED AGAIN AT ONCE, AND FROM THE SECOND ON THERE IS A REST,
 * longer each time and never longer than fifteen seconds. Without it every
 * page would start a new reading of the very thing that keeps refusing, and
 * wait for it. While it lasts everybody is answered at once.
 *
 * A READING THAT NEVER ENDS HOLDS NOBODY. After `hangMs` it counts as failed
 * and another may start; if it ends later all the same, its answer is dropped.
 */
import { BUSY_MS, silence } from "./within";

export interface SharedRules<T> {
  /** One reading. It is told nothing about who asked. */
  read(): Promise<T>;
  /** Was it read? False is a failed reading. */
  ok(value: T): boolean;
  /** For this long the last answer is simply the answer. */
  freshMs: number;
  /** Up to this age it is still served at once, while one new reading runs. */
  staleMs: number;
  /** Up to this age it stands in when no new reading can be had. */
  keepMs: number;
  /** The longest anybody waits for a reading. */
  waitMs?: number;
  /**
   * Only our own database can make this reading late. Then whoever has nothing
   * else to look at waits on while it goes on answering others, and is not
   * told "could not be read" by a database that is only busy (within.ts).
   */
  ours?: boolean;
  /** After this long a reading counts as failed. */
  hangMs?: number;
  now?: () => number;
}

export interface Shared<T> {
  /**
   * The answer. For "unread" it is what the failed reading itself said (a
   * market with no prices is still a list of names), or null when it threw or
   * has not come back yet.
   */
  value: T | null;
  /** How long ago the reading behind it began. 0 for "unread". */
  ageMs: number;
  state: "fresh" | "stale" | "old" | "unread";
}

export interface SharedAnswer<T> {
  get(): Promise<Shared<T>>;
  /**
   * What is kept may no longer be said: drop it, and any reading already under
   * way. Whoever waits for that reading is given the next one instead.
   */
  forget(): void;
}

const WAIT_MS = 1_500;
const HANG_MS = 30_000;
const REST_MS = 1_000;
const REST_MAX_MS = 15_000;

/** Whichever comes first: the reading's end, or `ms`. The timer never outlives the wait. */
async function atMost(work: Promise<unknown>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((done) => { timer = setTimeout(done, ms); });
  try { await Promise.race([work, limit]); } finally { clearTimeout(timer); }
}

async function untilOver(work: Promise<unknown>, limit: ReturnType<typeof silence>): Promise<void> {
  try { await Promise.race([work, limit.over]); } finally { limit.stop(); }
}

export function sharedAnswer<T>(rules: SharedRules<T>): SharedAnswer<T> {
  const now = rules.now ?? (() => Date.now());
  const waitMs = rules.waitMs ?? WAIT_MS;
  const hangMs = rules.hangMs ?? HANG_MS;
  let last: { value: T; began: number; ended: number } | null = null;
  /** What the newest failed reading said, if it said anything. */
  let said: T | null = null;
  /** The reading under way. `end` lets go of whoever waits for it, however it ends. */
  let flight: { began: number; done: Promise<void>; end: () => void } | null = null;
  /** Goes up with every `forget`. */
  let era = 0;
  let failures = 0;
  let restUntil = 0;

  const failed = (value: T | null) => {
    said = value;
    failures += 1;
    if (failures === 1) return;
    // A quarter up or down, so that several servers do not all come back at once.
    restUntil = now() + Math.min(REST_MAX_MS, REST_MS * 2 ** (failures - 2)) * (0.75 + Math.random() * 0.5);
  };

  const start = (): Promise<void> => {
    if (flight && now() - flight.began >= hangMs) { flight.end(); flight = null; failed(null); }
    if (flight) return flight.done;
    if (now() < restUntil) return Promise.resolve();
    let end!: () => void;
    const mine = { began: now(), done: new Promise<void>((over) => { end = over; }), end };
    const run = async () => {
      let value: T | null = null;
      let good = false;
      try { value = await rules.read(); good = rules.ok(value); } catch { /* a reading that threw said nothing */ }
      if (flight !== mine) return; // forgotten, or given up, while it ran
      flight = null;
      if (!good) { failed(value); return; }
      last = { value: value as T, began: mine.began, ended: now() };
      said = null;
      failures = 0;
      restUntil = 0;
    };
    flight = mine;
    void run().finally(end);
    return mine.done;
  };

  /** The best that can be said right now, with nothing more to wait for. */
  const standing = (): Shared<T> => {
    const t = now();
    if (last && t - last.ended < rules.staleMs) {
      return { value: last.value, ageMs: t - last.began, state: t - last.ended < rules.freshMs ? "fresh" : "stale" };
    }
    if (last && t - last.ended < rules.keepMs) return { value: last.value, ageMs: t - last.began, state: "old" };
    return { value: said, ageMs: 0, state: "unread" };
  };

  return {
    async get() {
      const began = performance.now();
      for (;;) {
        const have = standing();
        if (have.state === "fresh") return have;
        const reading = start();
        if (have.state === "stale") return have;
        const asked = era, patient = rules.ours === true && have.state === "unread";
        const left = Math.max(0, (patient ? BUSY_MS : waitMs) - (performance.now() - began));
        if (patient) await untilOver(reading, silence(waitMs, left));
        else await atMost(reading, left);
        if (asked === era || performance.now() - began >= (patient ? BUSY_MS : waitMs)) return standing();
      }
    },
    forget() {
      era += 1;
      flight?.end();
      last = null;
      said = null;
      flight = null;
      failures = 0;
      restUntil = 0;
    },
  };
}

/**
 * The same for a question with a subject: one agent's page, one coin's page.
 *
 * `max` subjects are kept and the one asked for longest ago goes first, so
 * nobody can fill the memory by asking for names that do not exist.
 */
export function sharedAnswers<T>(rules: Omit<SharedRules<T>, "read"> & { read(key: string): Promise<T>; max: number }): {
  get(key: string): Promise<Shared<T>>;
  /** Is this subject among those that are kept? Then asking for it starts one reading at the most, whoever asks. */
  has(key: string): boolean;
  forget(): void;
  size(): number;
} {
  const kept = new Map<string, SharedAnswer<T>>();
  return {
    get(key) {
      let one = kept.get(key);
      if (one) kept.delete(key); // asked for again: it moves to the end of the line
      else one = sharedAnswer<T>({ ...rules, read: () => rules.read(key) });
      kept.set(key, one);
      if (kept.size > rules.max) kept.delete(kept.keys().next().value as string);
      return one.get();
    },
    has: (key) => kept.has(key),
    forget: () => { for (const one of kept.values()) one.forget(); kept.clear(); },
    size: () => kept.size,
  };
}
