/**
 * WHAT WAS ASKED, WRITTEN DOWN at the first touch of the rope (useStop.ts). It
 * outlives the page, so the next opening knows of a stop that may have been
 * lost, and every other tab can see one. It goes with Keep going, or when an
 * account read finds no active permission.
 */
export const STOP_MARK = "merrymen.stop.asked";
/** Five seconds to take it back. */
export const COUNT_MS = 5_000;
/** After this long without an answer nobody can say whether it arrived. */
export const ANSWER_MS = 30_000;
/** Nobody has answered for that long. */
export class Unanswered extends Error {}
/** The answer to a stop, or `Unanswered` once it has taken too long. The request itself is left alone: one that is slow may still arrive, and it should. */
export const answered = <T>(request: Promise<T>) => new Promise<T>((yes, no) => {
  const late = setTimeout(() => no(new Unanswered()), ANSWER_MS);
  request.then(yes, no).finally(() => clearTimeout(late));
});

/** The one permission a stop is about. `login` is missing until a read has said who is signed in. */
export interface Asked { account: string; session: string | null; chainId: number; at: number; login?: string }

export function readMark(): Asked | null {
  try {
    const m = JSON.parse(localStorage.getItem(STOP_MARK) ?? "null") as Partial<Asked> | null;
    if (typeof m?.account !== "string" || typeof m.chainId !== "number" || typeof m.at !== "number") return null;
    return { account: m.account, session: typeof m.session === "string" ? m.session : null, chainId: m.chainId, at: m.at, ...(typeof m.login === "string" ? { login: m.login } : {}) };
  } catch { return null; }
}
// A browser that keeps nothing still stops: the mark only serves the next opening, and other tabs.
export function writeMark(asked: Asked) { try { localStorage.setItem(STOP_MARK, JSON.stringify(asked)); } catch { /* said nowhere, stops nothing */ } }
export function clearMark() { try { localStorage.removeItem(STOP_MARK); } catch { /* nothing was kept */ } }

/** A stop was asked for at that moment or later, in this browser, and nobody took it back. */
export const stopAskedSince = (when: number) => (readMark()?.at ?? -Infinity) >= when;
/** So lately that it may still count, or wait for its answer, in some tab. */
export const stopAskedLately = () => stopAskedSince(Date.now() - COUNT_MS - ANSWER_MS);
