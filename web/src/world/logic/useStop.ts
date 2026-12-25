"use client";

/**
 * THE ROPE. The first touch is the stop, and it is sent once.
 *
 * Five seconds to take it back; untouched, hidden or left, it goes out. It
 * stops exactly the permission that was live at that touch, in the order of the
 * old Stop button (useSpotGrant.ts stopOrRevoke): keep a recovery copy, mark the
 * permission so this browser does not switch it on again, ask who is signed in
 * and what is live, then stop that account and that session. The agent, its name
 * and its memory stay: this never removes one.
 *
 * ACCEPTED IS NOT STOPPED. A yes from the service is "accepted". Only an account
 * read that finds no active permission is "stopped"; one that failed says
 * nothing at all.
 *
 * THE MARK outlives the page. A browser closed during the count can lose the
 * request, so what was asked is written down at the first touch, and the next
 * opening says so for as long as that very permission is live.
 *
 * Mounted once, by the shell, so no hill or place that closes can end a count.
 */
import { useEffect, useRef, useState } from "react";
import { markPermissionForReplacement } from "@/lib/permission-replacement";
import { saveRecoveryGrant } from "@/lib/saved-grant-binding";
import { loadGrant } from "@/lib/session";
import { stopAgentForReplacement } from "@/lib/stop-agent";
import { fetchAccountForSession } from "@/terminal/account-session";
import type { AccountState } from "@/terminal/account-state";

export type StopPhase = "idle" | "counting" | "sending" | "accepted" | "stopped" | "unknown" | "failed";
export type Stop = ReturnType<typeof useStop>;

export const STOP_MARK = "merrymen.stop.asked";
const COUNT_MS = 5_000;
/** After this long without an answer nobody can say whether it arrived. */
const ANSWER_MS = 30_000;

const NOT_READ = "I couldn't check your account, so nothing was stopped. Try again.";
const SIGNED_OUT = "You're signed out here, so nothing was stopped. Connect, then stop me.";
const OTHER_LOGIN = "The sign-in here changed a moment ago, so nothing was stopped. Check the account, then try again.";
const CHANGED = "My permission changed a moment ago, so nothing was stopped. Try again.";
const NOT_KEPT = "Browser recovery details could not be saved. Keep this page open to manage this wallet after stopping.";

type Session = AccountState["session"];
type Permission = { smartAccount?: string; chainId?: number; sessionKeyAddress?: string };
/** The one permission a stop is about. `login` is missing until a read has said who is signed in. */
interface Asked { account: string; session: string | null; chainId: number; at: number; login?: string }
interface Shown { phase: StopPhase; left: number; askedAt: number | null; acceptedAt: number | null; error: string | null; note: string | null }
const QUIET: Shown = { phase: "idle", left: 0, askedAt: null, acceptedAt: null, error: null, note: null };

/** Whose browser this is: the signed-in address, one name for an install of one's own, null for a visitor. */
const loginOf = (s: Session): string | null => (s.hosted ? s.address?.toLowerCase() ?? null : "self-hosted");
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** The same account on the same chain, and the same session key whenever both name one. */
const isIt = (p: Permission | null | undefined, asked: Asked): boolean =>
  !!p?.smartAccount && same(p.smartAccount, asked.account) && p.chainId === asked.chainId &&
  (!p.sessionKeyAddress || !asked.session || same(p.sessionKeyAddress, asked.session));

function readMark(): Asked | null {
  try {
    const m = JSON.parse(localStorage.getItem(STOP_MARK) ?? "null") as Partial<Asked> | null;
    if (typeof m?.account !== "string" || typeof m.chainId !== "number" || typeof m.at !== "number") return null;
    return { account: m.account, session: typeof m.session === "string" ? m.session : null, chainId: m.chainId, at: m.at, ...(typeof m.login === "string" ? { login: m.login } : {}) };
  } catch { return null; }
}
// A browser that keeps nothing still stops: the mark only serves the next opening.
function writeMark(asked: Asked) { try { localStorage.setItem(STOP_MARK, JSON.stringify(asked)); } catch { /* said nowhere, stops nothing */ } }
function clearMark() { try { localStorage.removeItem(STOP_MARK); } catch { /* nothing was kept */ } }

/** The request went out and may have arrived: no answer came, or the service itself could not tell. A refusal says something else. */
class Unanswered extends Error {}
const LOST = /^The service did not confirm the stop request(?:\.| \(5\d\d\)\.)|^The service could not confirm the replacement stop\./;
const answered = (request: Promise<void>) => new Promise<void>((yes, no) => {
  const late = setTimeout(() => no(new Unanswered()), ANSWER_MS);
  request.then(yes, no).finally(() => clearTimeout(late));
});

async function accountFor(previous: Session | null): Promise<AccountState> {
  const read = await fetchAccountForSession(previous);
  if (read.kind === "ready") return read.account;
  throw new Error(read.kind === "changed" ? OTHER_LOGIN : NOT_READ);
}

export function useStop({ account, refreshAccount }: {
  /** The shell's last account read; null until one answered. */
  account: AccountState | null;
  /** Ask for the account again, now (useShell). */
  refreshAccount: () => void;
}) {
  const [shown, setShown] = useState<Shown>(QUIET);
  /** A permission is kept in this browser: there is something to stop before the first read has answered. */
  const [savedHere, setSavedHere] = useState(false);
  const phase = useRef<StopPhase>("idle");
  const asked = useRef<Asked | null>(null);
  /** Who was signed in at the touch. */
  const signedIn = useRef<Session | null>(null);
  const heard = useRef<string | null | undefined>(undefined);
  /** Account reads since the service said yes. */
  const reads = useRef(0);
  /** A stop that was taken back, or belongs to somebody who left, must not finish. */
  const run = useRef(0);
  const timers = useRef<{ send?: ReturnType<typeof setTimeout>; tick?: ReturnType<typeof setInterval> }>({});
  const latest = useRef({ account, refreshAccount });
  latest.current = { account, refreshAccount };

  const show = (next: Partial<Shown> & { phase: StopPhase }) => { phase.current = next.phase; setShown({ ...QUIET, askedAt: asked.current?.at ?? null, ...next }); };
  /** The same stop, one step on: when it was accepted and what could not be kept stay said. */
  const turn = (next: "stopped" | "unknown") => { phase.current = next; setShown((s) => ({ ...s, phase: next, left: 0, askedAt: asked.current?.at ?? null, error: null })); };
  const stopCounting = () => { clearTimeout(timers.current.send); clearInterval(timers.current.tick); timers.current = {}; };
  const forget = () => { run.current++; stopCounting(); asked.current = null; signedIn.current = null; if (phase.current !== "idle") show(QUIET); };

  function ask(counting: boolean) {
    if (phase.current !== "idle" && phase.current !== "unknown" && phase.current !== "failed") return;
    const seen = latest.current.account;
    if (seen && !seen.status.exists) return;
    // What is live, as the server said it; before its first answer, what this browser holds.
    const p: Permission | null = seen ? seen.status.grant ?? null : loadGrant("spot");
    const login = seen ? loginOf(seen.session) : null;
    if (!p?.smartAccount || !p.chainId) { if (seen) show({ phase: "failed", error: NOT_READ }); return; }
    asked.current = { account: p.smartAccount, session: p.sessionKeyAddress ?? null, chainId: p.chainId, at: Date.now(), ...(login ? { login } : {}) };
    signedIn.current = seen?.session ?? null;
    writeMark(asked.current);
    if (!counting) return void send();
    const ends = Date.now() + COUNT_MS;
    show({ phase: "counting", left: COUNT_MS / 1000 });
    timers.current = {
      send: setTimeout(leave, COUNT_MS),
      tick: setInterval(() => setShown((s) => {
        const left = Math.max(1, Math.ceil((ends - Date.now()) / 1000));
        return s.phase === "counting" && s.left > left ? { ...s, left } : s;
      }), 200),
    };
  }

  /** The count is over, however it ended: this sends, once. */
  function leave() { if (phase.current === "counting") void send(); }

  async function send() {
    const what = asked.current;
    if (!what) return;
    const mine = ++run.current;
    const over = () => run.current !== mine;
    stopCounting();
    show({ phase: "sending" });
    let note: string | null = null;
    let sent = false;
    try {
      let session = signedIn.current;
      if (!session) {
        // Touched before anybody had said who is signed in: that comes first, and nothing is written for a stranger.
        const first = await accountFor(null);
        if (over()) return;
        if (loginOf(first.session) === null) throw new Error(SIGNED_OUT);
        if (!first.status.exists) return hear(first);
        if (!isIt(first.status.grant, what)) throw new Error(CHANGED);
        session = first.session;
      }
      // The order of the old Stop button. Neither of the first two may hold up the stop.
      const kept = loadGrant("spot");
      const saved = isIt(kept, what) ? kept : null;
      if (saved) {
        try { saveRecoveryGrant(saved); } catch { note = NOT_KEPT; }
        try { markPermissionForReplacement(saved); } catch { note = NOT_KEPT; }
      }
      const now = await accountFor(session);
      if (over()) return;
      if (now.status.exists && !isIt(now.status.grant, what)) throw new Error(CHANGED);
      sent = true;
      await answered(stopAgentForReplacement("spot", now.session.hosted ? now.session.address : undefined, what.account, what.session ?? saved?.sessionKeyAddress ?? undefined));
      if (over()) return;
      reads.current = 0;
      show({ phase: "accepted", acceptedAt: Date.now(), note });
    } catch (e) {
      if (over()) return;
      const said = e instanceof Error ? e.message : "";
      if (sent && (e instanceof Unanswered || !said || LOST.test(said))) show({ phase: "unknown", note });
      else show({ phase: "failed", error: said || NOT_READ, note });
    }
    latest.current.refreshAccount();
  }

  /** What an account read that ANSWERED means for a stop. A failed one never comes here. */
  function hear(seen: AccountState) {
    const login = loginOf(seen.session);
    if (login !== heard.current) { heard.current = login; asked.current ??= readMark(); }
    const what = asked.current;
    const going = phase.current === "counting" || phase.current === "sending";
    if (!what || (login === null && going)) return;
    // Somebody else's stop, or a visitor's page: say nothing. The mark waits for the one who asked.
    if (login === null || (what.login !== undefined && what.login !== login)) return forget();
    if (what.login === undefined) { what.login = login; signedIn.current = seen.session; if (going) writeMark(what); }
    const { exists, grant } = seen.status;
    if (!exists) {
      if (phase.current === "stopped") return;
      clearMark();
      run.current++;
      stopCounting();
      return turn("stopped");
    }
    if (phase.current === "stopped") return forget();
    if (!grant) return;
    if (!isIt(grant, what)) {
      // A newer permission stands, so what was asked is over. A stop on its way is refused and says so itself.
      clearMark();
      if (!going && phase.current !== "failed") forget();
      return;
    }
    // Asked for on an earlier visit and still live. Or accepted, and live in the SECOND read since: the first may have
    // set out before the yes, the second cannot have, so something switched it on again and nobody can call it stopped.
    if (phase.current === "idle" || (phase.current === "accepted" && ++reads.current > 1)) turn("unknown");
  }

  useEffect(() => { if (account) hear(account); }, [account]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setSavedHere(!!loadGrant("spot"));
    const hidden = () => { if (document.visibilityState === "hidden") leave(); };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    ...shown,
    /** There is something to stop here. */
    offered: account ? account.status.exists : savedHere,
    /** The first touch on the rope: counts to nought, then sends. */
    start: () => ask(true),
    /** Stop now, and Try again: sends at once. */
    now: () => { if (phase.current === "counting") leave(); else ask(false); },
    /** Keep going, and Sell first: nothing is sent. */
    keepGoing: () => { if (phase.current === "counting" || phase.current === "unknown" || phase.current === "failed") { clearMark(); forget(); } },
  };
}
