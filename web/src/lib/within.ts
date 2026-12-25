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
  const limit = new Promise<typeof LATE>((done) => { timer = setTimeout(done, ms, LATE); });
  try {
    const first = await Promise.race([work, limit]);
    if (first !== LATE) return first as T;
    work.catch(() => {}); // it may still fail, and that is no longer news
    return late();
  } finally {
    clearTimeout(timer);
  }
}
const LATE = Symbol("late");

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
