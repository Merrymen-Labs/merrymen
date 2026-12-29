/**
 * WHAT IS IN THE TWO POCKETS, AND WHAT MAY STILL BE SPENT. Read from the account's own answer and from its owner's book;
 * what was not read is null here and a dash on the page, never a nought. Pure: no clock, no request.
 */
import type { AccountState } from "@/terminal/account-state";
import { usdgOrNull } from "@/terminal/account-read";
import { decimalAmount } from "@/lib/format";

type Status = AccountState["status"];
const whole = (x: string | null | undefined): bigint | null => (typeof x === "string" && /^\d{1,40}$/.test(x) ? BigInt(x) : null);
const count = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);

export type Pockets = { /** Dollars lying in the account. */ dollars: number | null; /** ETH for network fees, in wei. */ wei: bigint | null };
export function pocketsOf(status: Pick<Status, "balances"> | null | undefined): Pockets { const b = status?.balances; return { dollars: b ? usdgOrNull(b.cashUsdg) : null, wei: whole(b?.ethWei) }; }

/** ETH as somebody reads it: "0.0012". Cut, never rounded up: nobody is told they have more than they have. */
export function ethText(wei: bigint | null): string {
  if (wei === null) return "–"; if (wei === 0n) return "0"; const text = wei.toString().padStart(19, "0"), units = text.slice(0, -18), rest = text.slice(-18);
  const first = rest.search(/[1-9]/), keep = units !== "0" ? 4 : Math.max(4, first + 2), small = rest.slice(0, Math.min(8, keep)).replace(/0+$/, ""), n = Number(`${units}${small ? `.${small}` : ""}`);
  return n > 0 ? decimalAmount(n) : `<${decimalAmount(1e-8)}`;
}

/** What the server says about the last 24 hours. An older one says none of it, and that is "not read". */
export type Day = { spentUsdg?: number | null; opsToday?: number | null; pendingUsdg?: number | null; dayEasesAt?: number | null };
export const dayOf = (status: Status | null | undefined): Day | null => (status ?? null) as Day | null;
/** What our software counted in the last 24 hours, beside what may be spent in them. */
export type Belt = {
  limit: number | null; used: number | null;
  /** The sum comes from a list that may be too short: say "at least". */
  atLeast: boolean;
  /** Sent and not landed. The day holds it too, but it has not happened. */
  coming: number;
  /** Nothing more can be bought now. */
  end: boolean; /** When the oldest of it stops counting. */ easesMs: number | null;
  /** 0 to 1 along the belt; null draws none. */ share: number | null;
};
export function beltOf(limit: number | null | undefined, day: Day | null | undefined, listed: { usdg: number; atLeast: boolean } | null): Belt {
  const most = count(limit), good = most !== null && most > 0 ? most : null, exact = count(day?.spentUsdg), used = exact ?? listed?.usdg ?? null, coming = exact === null ? 0 : count(day?.pendingUsdg) ?? 0, eases = count(day?.dayEasesAt);
  return { limit: good, used, atLeast: exact === null && !!listed?.atLeast, coming, end: good !== null && used !== null && used + coming >= good, easesMs: exact === null || eases === null ? null : eases * 1000, share: good === null || used === null ? null : Math.min(1, used / good) };
}

/** What the account itself refuses: more than this on one buy, and anything at all after this day. */
export type Wall = { each: number | null; untilMs: number | null; ended: boolean };
export function wallOf(status: Pick<Status, "grant"> | null | undefined, nowMs: number): Wall {
  const g = status?.grant, each = count(g?.caps?.perTradeUsdg), until = count(g?.expiresAt), ms = until ? until * 1000 : null;
  return { each: each !== null && each > 0 ? each : null, untilMs: ms, ended: ms !== null && ms <= nowMs };
}
