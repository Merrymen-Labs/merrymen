/**
 * AN ACCOUNT'S NEWEST VALUATION, whichever run it belongs to.
 *
 * Valuations are the longest table there is: one line every few minutes for
 * every agent, for ever. Asked for an account alone and sorted by time, the
 * database reads every line that account ever had, tens of thousands, to find
 * the last. Its index goes by account, then run, then time. So this asks run
 * by run, the newest first. A run begins when the one before it has ended, so
 * the newest line of the first run that has one is the newest of all.
 *
 * ONE BOOK is looked for in stretches of a few days. A run can hold both books
 * and no index says which line is of which, so for somebody who only practises
 * "there is no live one" is known when every line is read. Between two stretches
 * the connection serves whoever else is waiting, and a page that listens whether
 * the database still answers (within.ts) hears that it does.
 */
import type { Db } from "../../../worker/src/db";

/** One stretch, in seconds: some thousand lines of an agent that is valued every minute. */
export const STRETCH_SEC = 3 * 86_400;

export async function newestMark<T extends object>(db: Db, account: string, columns: string, book: "live" | "paper" | null = null): Promise<T | null> {
  const who = account.toLowerCase();
  let before: number | null = null;
  for (;;) {
    const run = (await db
      .prepare(`SELECT MAX(epoch) AS epoch FROM equity WHERE LOWER(agent_id) = ?${before === null ? "" : " AND epoch < ?"}`)
      .get(who, ...(before === null ? [] : [before]))) as { epoch: number | null } | undefined;
    if (run?.epoch === null || run?.epoch === undefined) return null;
    before = Number(run.epoch);
    const row = book ? await newestOfBook<T>(db, who, before, columns, book) : (await db
      .prepare(`SELECT ${columns} FROM equity WHERE LOWER(agent_id) = ? AND epoch = ? ORDER BY at DESC, id DESC LIMIT 1`)
      .get(who, before)) as T | undefined;
    if (row) return row;
  }
}

async function newestOfBook<T extends object>(db: Db, who: string, epoch: number, columns: string, book: "live" | "paper"): Promise<T | null> {
  for (let upTo: number | null = null; ;) {
    // From the newest line that is left, so a time in which nothing was written costs nothing.
    const left = (await db
      .prepare(`SELECT MAX(at) AS at FROM equity WHERE LOWER(agent_id) = ? AND epoch = ?${upTo === null ? "" : " AND at <= ?"}`)
      .get(who, epoch, ...(upTo === null ? [] : [upTo]))) as { at: number | null } | undefined;
    if (left?.at === null || left?.at === undefined) return null;
    const top = Number(left.at);
    const row = (await db
      .prepare(`SELECT ${columns} FROM equity WHERE LOWER(agent_id) = ? AND epoch = ? AND mode = ? AND at > ? AND at <= ? ORDER BY at DESC, id DESC LIMIT 1`)
      .get(who, epoch, book, top - STRETCH_SEC, top)) as T | undefined;
    if (row) return row;
    upTo = top - STRETCH_SEC;
  }
}
