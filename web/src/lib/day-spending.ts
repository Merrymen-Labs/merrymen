/**
 * WHAT COUNTED TOWARDS THIS AGENT'S DAY, from its ledger, by the worker's own
 * rule (worker/src/budget-seed.ts). So "$15 of $50" names the very sum the
 * day's limit is judged by: every buy, and also money put into savings, sent
 * out or spent on energy. A sale into dollars spends nothing, and is still one
 * of the day's trades.
 *
 * LANDED AND SENT ARE TOLD APART. The worker holds both against the day, but
 * an order that was only sent has not happened yet. Practice is in neither.
 *
 * NULL IS "NOT READ", never "nothing spent": no ledger, one that does not
 * answer, or a trade that names no operation, which the worker cannot count
 * either.
 *
 * Server only: it opens the ledger.
 */
import { CASH } from "@merrymen/core";
import { readBudgetSeed } from "../../../worker/src/budget-seed";
import type { ReadDb } from "./agent-energy";
import { withReadDb } from "./ledger";

const DAY_SEC = 86_400;

export interface DaySpending {
  /** Dollars that landed in the last 24 hours. */
  spentUsdg: number | null;
  /** Trades that landed in the last 24 hours, sales included. */
  opsToday: number | null;
  /** Dollars of orders sent and not landed: they too are held against the day, however old they are. */
  pendingUsdg: number | null;
  /** When the oldest of `spentUsdg` stops counting, in seconds. Null as well when nothing was spent. */
  dayEasesAt: number | null;
}

/** Nobody could say. Never a zero: a day of no spending is `spentUsdg: 0`. */
export const DAY_UNREAD: DaySpending = { spentUsdg: null, opsToday: null, pendingUsdg: null, dayEasesAt: null };

export async function readDaySpending(account: string, nowSec: number, readDb: ReadDb = withReadDb): Promise<DaySpending> {
  try {
    const day = await readDb(async (db) => (db ? readBudgetSeed(db, account, CASH.USDG, nowSec) : null), "spot");
    if (!day) return DAY_UNREAD;
    const landed = day.filter((op) => !op.pending);
    const spent = landed.filter((op) => op.spendUsdg > 0);
    return {
      spentUsdg: dollars(spent),
      opsToday: landed.length,
      pendingUsdg: dollars(day.filter((op) => op.pending)),
      dayEasesAt: spent.length > 0 ? Math.min(...spent.map((op) => op.settledAt)) + DAY_SEC : null,
    };
  } catch {
    return DAY_UNREAD;
  }
}

/** To the coin's own smallest unit: three buys of $0.10 are $0.30, not $0.30000000000000004. */
function dollars(ops: ReadonlyArray<{ spendUsdg: number }>): number {
  return Math.round(ops.reduce((sum, op) => sum + op.spendUsdg, 0) * 1e6) / 1e6;
}
