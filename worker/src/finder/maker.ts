/**
 * WHAT ELSE A COIN'S MAKER HAS MADE. A table of its own beside the four answers:
 * it is a number and no yes or no, and it is only ever "at least so many".
 */
import type { Db } from "../db";

export const MAKER_SCHEMA = `
create table if not exists coin_maker (
  coin_id bigint primary key references coin (id) on delete cascade, others int not null, grown int, since bigint, source text not null, checked_at bigint not null);
`;
export interface Maker {
  coinId: number;
  /** Coins the same maker made beside this one, and how many of all of them grew out of their launch. Null: not known. */
  others: number;
  grown: number | null;
  /** From when on it was counted. Null: from the beginning. */
  since: number | null;
  source: string;
  checkedAt: number;
}
type Q = Pick<Db, "prepare">;
export async function saveMakers(db: Q, list: readonly Maker[]): Promise<void> {
  if (list.length) await db.prepare(`INSERT INTO coin_maker (coin_id, others, grown, since, source, checked_at)
    SELECT "coinId", others, grown, since, source, "checkedAt" FROM jsonb_to_recordset(?::jsonb) AS x ("coinId" bigint, others int, grown int, since bigint, source text, "checkedAt" bigint)
    ON CONFLICT (coin_id) DO UPDATE SET others = excluded.others, grown = excluded.grown, since = excluded.since, source = excluded.source, checked_at = excluded.checked_at`).run(JSON.stringify(list));
}
/** Null: nobody counted. Never the same as none. */
export async function makerOf(db: Q, coinId: number): Promise<Maker | null> {
  return ((await db.prepare(`SELECT coin_id AS "coinId", others, grown, since, source, checked_at AS "checkedAt" FROM coin_maker WHERE coin_id = ?`).get(coinId)) as Maker | undefined) ?? null;
}
