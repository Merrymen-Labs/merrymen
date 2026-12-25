/**
 * AN ACCOUNT'S NEWEST VALUATION, whichever run it belongs to.
 *
 * Valuations are the longest table there is: one line every few minutes for
 * every agent, for ever. Asked for an account alone and sorted by time, the
 * database reads every line that account ever had, tens of thousands, to find
 * the last. Its index goes by account, then run, then time. So this asks run
 * by run, the newest first. A run begins when the one before it has ended, so
 * the newest line of the first run that has one is the newest of all.
 */
import type { Db } from "../../../worker/src/db";

export async function newestMark<T extends object>(db: Db, account: string, columns: string, book: "live" | "paper" | null = null): Promise<T | null> {
  const who = account.toLowerCase();
  let before: number | null = null;
  for (;;) {
    const run = (await db
      .prepare(`SELECT MAX(epoch) AS epoch FROM equity WHERE LOWER(agent_id) = ?${before === null ? "" : " AND epoch < ?"}`)
      .get(who, ...(before === null ? [] : [before]))) as { epoch: number | null } | undefined;
    if (run?.epoch === null || run?.epoch === undefined) return null;
    before = Number(run.epoch);
    const row = (await db
      .prepare(`SELECT ${columns} FROM equity WHERE LOWER(agent_id) = ? AND epoch = ?${book ? " AND mode = ?" : ""} ORDER BY at DESC, id DESC LIMIT 1`)
      .get(who, before, ...(book ? [book] : []))) as T | undefined;
    if (row) return row;
  }
}
