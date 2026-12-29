/**
 * NOT THERE YET, OR NOT READ?
 *
 * The web can run beside a ledger that an older worker wrote, or one made a
 * second ago: a table or a column it asks for may not exist. That is an
 * answer, "nothing of this was ever recorded", and a page may go on with it.
 *
 * A database that is away, that refuses or that takes too long has answered
 * nothing. A page that treats the two alike tells somebody with money and a
 * history that they have neither.
 */

/** Postgres says undefined_table or undefined_column, sqlite says it in words. */
export function notThereYet(error: unknown): boolean {
  const e = error as { code?: unknown; message?: unknown } | null;
  return e?.code === "42P01" || e?.code === "42703" || (typeof e?.message === "string" && /^no such (?:table|column): /i.test(e.message));
}

/** What `read` gives, or `none` where the ledger has no such table or column yet. Any other failure goes on to the caller. */
export async function orNotYet<T, N>(read: Promise<T>, none: N): Promise<T | N> {
  try {
    return await read;
  } catch (error) {
    if (notThereYet(error)) return none;
    throw error;
  }
}
