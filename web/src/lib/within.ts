import { postgresAnswers } from "../../../worker/src/pg-heard";

/**
 * NOBODY WAITS LONGER THAN THIS.
 *
 * `work`, or what `late` says once `ms` have passed. The work itself goes on
 * and its end is heard by nobody; whoever starts it gives it a limit of its own
 * (the pool's, the request's), this one is only for the page that waits.
 *
 * `late` throwing is the way to say that the answer cannot be given without it.
 */
export async function within<T, L = T>(ms: number, work: Promise<T>, late: () => L): Promise<T | L> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const over = new Promise<typeof LATE>((done) => { timer = setTimeout(done, ms, LATE); });
  return firstOf(work, { over, stop: () => clearTimeout(timer) }, late);
}
const LATE = Symbol("late");

/** The work, or what `late` says when the limit is over before it. The limit's timer never outlives the wait. */
async function firstOf<T, L>(work: Promise<T>, limit: Limit, late: () => L): Promise<T | L> {
  try {
    const first = await Promise.race([work, limit.over]);
    if (first !== LATE) return first as T;
    work.catch(() => {}); // it may still fail, and that is no longer news
    return late();
  } finally {
    limit.stop();
  }
}
interface Limit { over: Promise<typeof LATE>; stop(): void }

/**
 * THE SAME FOR WHAT ONLY OUR OWN DATABASE KNOWS, where being late means being
 * told "could not be read". That is said of a database that says nothing, not
 * of one with a lot to do: when many owners open the app in the same moment
 * each of them waits a little longer, and nobody's book is gone. So this waits
 * on while answers come back to anybody here, up to BUSY_MS, and gives up once
 * nothing has come back for `ms`. An answer is what Postgres said (db.ts and
 * pg-kept.ts hear it); a read that ended by saying that it could not is none.
 */
export function whileItAnswers<T, L = T>(ms: number, work: Promise<T>, late: () => L, busyMs = BUSY_MS): Promise<T | L> {
  return firstOf(work, silence(ms, busyMs), late);
}
/** The longest that a busy database is waited for. The pages themselves give up after twenty seconds. */
export const BUSY_MS = 8_000;

/**
 * Over when Postgres has answered nobody for `ms`, or after `busyMs` in any case.
 * Counted in steps, and one that came late counts as one: a process that had no
 * time to look has not heard a silence.
 */
export function silence(ms: number, busyMs = BUSY_MS): Limit {
  const step = Math.max(1, Math.min(100, ms / 10)), end = performance.now() + busyMs;
  let timer: ReturnType<typeof setTimeout> | undefined, heard = postgresAnswers(), quiet = 0;
  const over = new Promise<typeof LATE>((done) => {
    const look = () => {
      const now = postgresAnswers();
      quiet = now === heard ? quiet + step : 0;
      heard = now;
      if (quiet >= ms || performance.now() >= end) done(LATE);
      else timer = setTimeout(look, step);
    };
    timer = setTimeout(look, step);
  });
  return { over, stop: () => clearTimeout(timer) };
}

/** `late` for what cannot be answered without it: the route's own `catch` says that it could not be read. */
export const tooLate = (): never => { throw new Error("too late"); };

/** What a page waits for one part of its answer, when that part is in our own database. */
export const PART_MS = 1_500;
/** And when it is asked of somebody else: a chain, a price list. */
export const OUTSIDE_MS = 1_900;

/**
 * A PAGE'S WHOLE WAIT, for one whose parts cannot all be asked at once: how
 * much of it is left for the next part. Never less than a moment, so that a
 * slow beginning does not make the rest unreadable.
 */
export function budget(totalMs = OUTSIDE_MS): (most?: number) => number {
  const end = Date.now() + totalMs;
  return (most = PART_MS) => Math.max(300, Math.min(most, end - Date.now()));
}
