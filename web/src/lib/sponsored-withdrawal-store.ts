/**
 * WHAT WAS PAID FOR MONEY GOING HOME TODAY, AND WHICH OPERATIONS IT WAS PROMISED TO.
 *
 * Two counts for one account, two for the login it belongs to (one login can make account after account) and two for
 * everybody: how many operations, and what they can cost at most. They are counted BEFORE the sponsor signs, at the most
 * they can cost, and given back only when nothing it signed left this server: a server that stops in between has counted
 * one too many, and none is ever promised uncounted. The days are kept a while, for whoever runs this to look at.
 *
 * And each operation the sponsor signed, by its hash. The hash holds the account, its nonce, every byte of what it does,
 * every gas number and the sponsor's own data, so one that is known here is that one and no other (the
 * relay carries nothing else that somebody else pays for). The operation itself is kept beside it, not signed by its
 * owner: whoever lost the answer on a bad line and asks for the same once more gets that same one, and it counts once.
 *
 * What cannot be read THROWS. It is never taken for "none today".
 */
import { isHostedMode } from "@merrymen/core";
import { smallTable } from "./small-table";

/** The policy at the sponsor that pays for withdrawals. Null: nobody does, and everything is as it was before this existed. */
export function withdrawalPolicy(): string | null {
  const id = process.env.MERRYMEN_WITHDRAW_SPONSOR_POLICY_ID?.trim();
  return id && isHostedMode() && process.env.MERRYMEN_BUNDLER_API_KEY ? id : null;
}

const BOOK = smallTable({
  file: "withdraw-fees.sqlite",
  schema: `CREATE TABLE IF NOT EXISTS withdraw_fee_days (
    day TEXT NOT NULL,
    who TEXT NOT NULL,
    ops INTEGER NOT NULL,
    gwei INTEGER NOT NULL,
    PRIMARY KEY (day, who)
  );
  CREATE TABLE IF NOT EXISTS withdraw_fee_ops (
    hash TEXT PRIMARY KEY,
    account TEXT NOT NULL,
    ask TEXT NOT NULL,
    op TEXT NOT NULL,
    until INTEGER NOT NULL,
    sent INTEGER NOT NULL
  );`,
  lock: 1_297_692_172,
});

/** The row for all accounts together. No account's address looks like this. */
const EVERYONE = "*";
/** At most so many operations in a day, that can cost at most so much: thousand millionths of an ETH. */
export interface FeeRoom { ops: number; gwei: number }
export interface FeeLimits { account: FeeRoom; everyone: FeeRoom }
export type FeeTurn = { ok: true; /** Of everybody's day, with this one. */ all: FeeRoom; /** Nothing that was signed left this server: as if it had never been counted. */ giveBack: () => Promise<void> } | { ok: false; full: "account" | "everyone" };

/** How long the days are kept. */
const KEEP_DAYS = 90;
const dayOf = (now: Date): string => now.toISOString().slice(0, 10);
/** Whose day it is: the account's and its login's have the same limits. A login is an address too, so it is marked. */
const whose = (account: string, login: string, limits: FeeLimits): [string, FeeRoom][] => [[account.toLowerCase(), limits.account], [`login ${login.toLowerCase()}`, limits.account], [EVERYONE, limits.everyone]];

/**
 * Count one operation against the day, or say whose day has no room for it. Counting and checking are one statement, so
 * two at once cannot both be the last one. Everybody comes last, and whoever finds a full day behind them is given back
 * what was counted before it.
 */
export async function takeFee(account: string, login: string, gwei: number, limits: FeeLimits, now: Date = new Date()): Promise<FeeTurn> {
  if (!Number.isSafeInteger(gwei) || gwei < 1) throw new Error("a fee is counted in whole gwei");
  const day = dayOf(now), all = whose(account, login, limits);
  const giveBack = (whom = all) => BOOK.use(async (db) => { for (const [who] of whom) await db.prepare("UPDATE withdraw_fee_days SET ops = ops - 1, gwei = gwei - ? WHERE day = ? AND who = ?").run(gwei, day, who); });
  return BOOK.use(async (db) => {
    for (const [i, [who, most]] of all.entries()) {
      const done = most.ops < 1 || gwei > most.gwei ? null : await db
        .prepare(
          `INSERT INTO withdraw_fee_days (day, who, ops, gwei) VALUES (?, ?, 1, ?)
           ON CONFLICT (day, who) DO UPDATE SET ops = withdraw_fee_days.ops + 1, gwei = withdraw_fee_days.gwei + excluded.gwei
             WHERE withdraw_fee_days.ops < ? AND withdraw_fee_days.gwei + excluded.gwei <= ?`,
        )
        .run(day, who, gwei, most.ops, most.gwei);
      if (Number(done?.changes) === 1) continue;
      await giveBack(all.slice(0, i));
      return { ok: false, full: who === EVERYONE ? "everyone" : "account" };
    }
    await db.prepare("DELETE FROM withdraw_fee_days WHERE day < ?").run(dayOf(new Date(now.getTime() - KEEP_DAYS * 86_400_000)));
    const sum = (await db.prepare("SELECT ops, gwei FROM withdraw_fee_days WHERE day = ? AND who = ?").get(day, EVERYONE)) as { ops: number; gwei: number };
    return { ok: true, all: { ops: Number(sum.ops), gwei: Number(sum.gwei) }, giveBack: () => giveBack() };
  });
}

/** Whether one more could be paid today. Only a look: `takeFee` decides. */
export async function feeRoomLeft(account: string, login: string, limits: FeeLimits, now: Date = new Date()): Promise<boolean> {
  return BOOK.use(async (db) => {
    const full = async (who: string, most: FeeRoom) => {
      const row = (await db.prepare("SELECT ops, gwei FROM withdraw_fee_days WHERE day = ? AND who = ?").get(dayOf(now), who)) as { ops: number; gwei: number } | undefined;
      return Number(row?.ops ?? 0) >= most.ops || Number(row?.gwei ?? 0) >= most.gwei;
    };
    for (const [who, most] of whose(account, login, limits)) if (await full(who, most)) return false;
    return true;
  });
}

/** The sponsor signed this one, for this account, which asked for `ask`. Until then (milliseconds) it may be sent. */
export async function rememberPaid(paid: { hash: string; account: string; ask: string; op: object; until: number }, now = Date.now()): Promise<void> {
  await BOOK.use(async (db) => {
    await db.prepare("DELETE FROM withdraw_fee_ops WHERE until < ?").run(now);
    await db.prepare("INSERT INTO withdraw_fee_ops (hash, account, ask, op, until, sent) VALUES (?, ?, ?, ?, ?, 0) ON CONFLICT (hash) DO NOTHING").run(paid.hash.toLowerCase(), paid.account.toLowerCase(), paid.ask, JSON.stringify(paid.op), paid.until);
  });
}

/** What the sponsor signed for this very ask already, good until `until` at least. Null: nothing. */
export async function paidFor(account: string, ask: string, until: number): Promise<object | null> {
  const row = (await BOOK.use((db) => db.prepare("SELECT op FROM withdraw_fee_ops WHERE account = ? AND ask = ? AND until >= ? ORDER BY until DESC LIMIT 1").get(account.toLowerCase(), ask, until))) as { op: string } | undefined;
  return row ? (JSON.parse(row.op) as object) : null;
}

/** Null: it was not promised to this account, or that is too long ago. */
export async function paidOp(hash: string, account: string, now = Date.now()): Promise<"new" | "sent" | null> {
  const row = await BOOK.use((db) => db.prepare("SELECT sent FROM withdraw_fee_ops WHERE hash = ? AND account = ? AND until >= ?").get(hash.toLowerCase(), account.toLowerCase(), now)) as { sent: number } | undefined;
  return row ? (Number(row.sent) ? "sent" : "new") : null;
}

/** The bundler has it. */
export async function markSent(hash: string): Promise<void> {
  await BOOK.use((db) => db.prepare("UPDATE withdraw_fee_ops SET sent = 1 WHERE hash = ?").run(hash.toLowerCase()));
}
