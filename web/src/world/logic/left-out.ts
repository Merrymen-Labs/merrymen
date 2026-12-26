/**
 * A WITHDRAWAL ON ITS WAY, REMEMBERED OVER A RELOAD.
 *
 * It takes a minute, a phone throws a page away meanwhile, and the next one reads the account while everything still
 * lies in it. So where it was sent is written down as it goes out, and taken away by an answer that settles it: it went,
 * or nothing did. After ten minutes the account itself tells it. Nothing is ever sent again from here.
 */
const KEY = "merrymen.out.sent.", KEEP = 10 * 60_000;
const place = (account: string) => KEY + account.toLowerCase();

/** Written as it goes out. A browser that keeps nothing sends all the same. */
export function leaveOut(account: string | null | undefined, to: string, at = Date.now()): void {
  if (account) try { localStorage.setItem(place(account), JSON.stringify({ at, to })); } catch { /* the next page will not know of it */ }
}
export function forgetOut(account: string | null | undefined): void { if (account) try { localStorage.removeItem(place(account)); } catch { /* nothing was kept */ } }
/** The private way out keeps what was signed under this name until its owner has looked how it ended (lib/gloam-withdrawal-client.ts). */
const PRIVATE = "merrymen.gloam-withdrawal.v1.4663.";
export type Leaving = "all" | "private";
/** By which way money is leaving this account, when nobody said yet how that ended. A payment waits for it (usePlanPay.ts). */
export function leaving(account: string | null | undefined, now = Date.now()): Leaving | null {
  if (!account) return null; if (leftOut(account, now)) return "all";
  try { return (JSON.parse(localStorage.getItem(PRIVATE + account.toLowerCase()) ?? "null") as { state?: unknown } | null)?.state === "signed" ? "private" : null; } catch { return null; }
}
/** Where everything in this account was sent not long ago, when nobody said yet whether it went. */
export function leftOut(account: string | null | undefined, now = Date.now()): string | null {
  if (!account) return null;
  try {
    const l = JSON.parse(localStorage.getItem(place(account)) ?? "null") as { at?: unknown; to?: unknown } | null;
    if (typeof l?.at !== "number" || typeof l.to !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(l.to)) return null;
    // A clock that was set back is no reason to warn for longer.
    if (Math.abs(now - l.at) > KEEP) { forgetOut(account); return null; }
    return l.to;
  } catch { return null; }
}
