"use client";

/**
 * THE ROPE. The first touch is the stop, and it is sent once.
 *
 * Five seconds to take it back; untouched, hidden or left, it goes out. It
 * stops exactly the permission that was live at that touch: who is signed in and
 * what is live is asked while the count runs, and what goes out at its end is
 * one request that names the login, the account and the session, for the
 * service to refuse when one of them is another by then. So a page that closes
 * has nothing left to ask, and its one request outlives it (keepalive). Before
 * that, as the old Stop button did (useSpotGrant.ts stopOrRevoke): keep a
 * recovery copy, and mark the permission so this browser does not switch it on
 * again. The agent, its name and its memory stay: this never removes one.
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
 *
 * NOT WHILE THE PERMISSION PAGE IS AT WORK (renewal-on.ts): that ends in a new
 * permission, and a stop begun meanwhile would be about the old one. A touch
 * that comes then is kept as a question (`wanted`), and never becomes a stop by
 * itself.
 */
import { useEffect, useRef, useState } from "react";
import { markPermissionForReplacement } from "@/lib/permission-replacement";
import { saveRecoveryGrant } from "@/lib/saved-grant-binding";
import { loadGrant } from "@/lib/session";
import { stopAgentForReplacement } from "@/lib/stop-agent";
import { fetchAccountForSession } from "@/terminal/account-session";
import type { AccountState } from "@/terminal/account-state";
import { renewalOn, stopBegins, useRenewing } from "./renewal-on";
import { ANSWER_MS, clearMark, COUNT_MS, readMark, writeMark, type Asked } from "./stop-mark";

export { STOP_MARK } from "./stop-mark";
export type StopPhase = "idle" | "counting" | "sending" | "accepted" | "stopped" | "unknown" | "failed";
export type Stop = ReturnType<typeof useStop>;

const NOT_READ = "I couldn't check your account, so nothing was stopped. Try again.";
const SIGNED_OUT = "You're signed out here, so nothing was stopped. Connect, then stop me.";
const OTHER_LOGIN = "The sign-in here changed a moment ago, so nothing was stopped. Check the account, then try again.";
const CHANGED = "My permission changed a moment ago, so nothing was stopped. Try again.";
const NOT_KEPT = "Browser recovery details could not be saved. Keep this page open to manage this wallet after stopping.";

/** The last look at the account before a count ends is no older than this. */
const FRESH_MS = 1_500;

type Session = AccountState["session"];
type Permission = { smartAccount?: string; chainId?: number; sessionKeyAddress?: string };
interface Shown { phase: StopPhase; left: number; askedAt: number | null; acceptedAt: number | null; error: string | null; note: string | null }
const QUIET: Shown = { phase: "idle", left: 0, askedAt: null, acceptedAt: null, error: null, note: null };

/** Whose browser this is: the signed-in address, one name for an install of one's own, null for a visitor. */
const loginOf = (s: Session): string | null => (s.hosted ? s.address?.toLowerCase() ?? null : "self-hosted");
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** The same account on the same chain, and the same session key whenever both name one. */
const isIt = (p: Permission | null | undefined, asked: Asked): boolean =>
  !!p?.smartAccount && same(p.smartAccount, asked.account) && p.chainId === asked.chainId &&
  (!p.sessionKeyAddress || !asked.session || same(p.sessionKeyAddress, asked.session));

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
  const [wanted, setWanted] = useState(false);
  const phase = useRef<StopPhase>("idle");
  const asked = useRef<Asked | null>(null);
  /** Who was signed in at the touch. */
  const signedIn = useRef<Session | null>(null);
  /** What the looks of this stop have said: the newest answer, or that somebody else is signed in by now. A lost one says nothing. */
  const said = useRef<AccountState | Error | null>(null);
  const looking = useRef<Promise<void> | null>(null);
  /** The one request of this stop has left. */
  const gone = useRef(false);
  const heard = useRef<string | null | undefined>(undefined);
  /** Account reads since the service said yes. */
  const reads = useRef(0);
  /** A stop that was taken back, or belongs to somebody who left, must not finish. */
  const run = useRef(0);
  const timers = useRef<{ send?: ReturnType<typeof setTimeout>; look?: ReturnType<typeof setTimeout>; tick?: ReturnType<typeof setInterval> }>({});
  const latest = useRef({ account, refreshAccount });
  latest.current = { account, refreshAccount };
  const renewing = useRenewing();
  const underWay = shown.phase === "counting" || shown.phase === "sending";
  useEffect(() => (underWay ? stopBegins() : undefined), [underWay]);

  const show = (next: Partial<Shown> & { phase: StopPhase }) => { phase.current = next.phase; setShown({ ...QUIET, askedAt: asked.current?.at ?? null, ...next }); };
  /** The same stop, one step on: when it was accepted and what could not be kept stay said. */
  const turn = (next: "stopped" | "unknown") => { phase.current = next; setShown((s) => ({ ...s, phase: next, left: 0, askedAt: asked.current?.at ?? null, error: null })); };
  const stopCounting = () => { clearTimeout(timers.current.send); clearTimeout(timers.current.look); clearInterval(timers.current.tick); timers.current = {}; };
  const forget = () => { run.current++; stopCounting(); asked.current = null; signedIn.current = null; if (phase.current !== "idle") show(QUIET); };

  function ask(counting: boolean) {
    if (phase.current !== "idle" && phase.current !== "unknown" && phase.current !== "failed") return;
    if (renewalOn()) return setWanted(true);
    setWanted(false);
    const seen = latest.current.account;
    if (seen && !seen.status.exists) return;
    // What is live, as the server said it; before its first answer, what this browser holds.
    const p: Permission | null = seen ? seen.status.grant ?? null : loadGrant("spot");
    const login = seen ? loginOf(seen.session) : null;
    if (!p?.smartAccount || !p.chainId) { if (seen) show({ phase: "failed", error: NOT_READ }); return; }
    run.current++;
    asked.current = { account: p.smartAccount, session: p.sessionKeyAddress ?? null, chainId: p.chainId, at: Date.now(), ...(login ? { login } : {}) };
    signedIn.current = seen?.session ?? null;
    said.current = null;
    gone.current = false;
    writeMark(asked.current);
    void look();
    if (!counting) return void send();
    const ends = Date.now() + COUNT_MS;
    show({ phase: "counting", left: COUNT_MS / 1000 });
    timers.current = {
      send: setTimeout(() => void send(), COUNT_MS),
      look: setTimeout(() => void look(), COUNT_MS - FRESH_MS),
      tick: setInterval(() => setShown((s) => {
        const left = Math.max(1, Math.ceil((ends - Date.now()) / 1000));
        return s.phase === "counting" && s.left > left ? { ...s, left } : s;
      }), 200),
    };
  }

  /** Who is signed in, and what is live? Asking stops nobody and writes nothing. */
  function look(): Promise<void> {
    const mine = run.current;
    const keep = (answer: AccountState | Error) => { if (run.current === mine) said.current = answer; };
    const asking = accountFor(signedIn.current).then(keep, (e: Error) => { if (e.message !== NOT_READ) keep(e); })
      .finally(() => { if (looking.current === asking) looking.current = null; });
    return (looking.current = asking);
  }

  /** The count is over and the page is here: the newest answer decides, and it waits for one only while there is none. */
  async function send() {
    const mine = run.current;
    stopCounting();
    show({ phase: "sending" });
    if (!said.current) await (looking.current ?? look());
    if (run.current !== mine || gone.current) return;
    if (said.current) go(); else refuse(NOT_READ);
  }

  /** The page is hidden, left or closed: what is known by now has to do. The service holds it to the same names. */
  function leave() { if (phase.current === "counting" || phase.current === "sending") go(); }

  function refuse(error: string, note: string | null = null) { show({ phase: "failed", error, note }); latest.current.refreshAccount(); }

  /** The one request, once. Nothing in here waits before it has left. */
  function go() {
    const what = asked.current, now = said.current, mine = run.current;
    if (!what || gone.current) return;
    stopCounting();
    if (now instanceof Error) return refuse(now.message);
    if (now && loginOf(now.session) === null) return refuse(SIGNED_OUT);
    if (now && !now.status.exists && !signedIn.current) return hear(now);
    if (now?.status.exists && !isIt(now.status.grant, what)) return refuse(CHANGED);
    const session = now?.session ?? signedIn.current;
    // The order of the old Stop button. Neither of these two may hold up the stop, and nothing is written for a stranger.
    const kept = loadGrant("spot");
    const saved = isIt(kept, what) ? kept : null;
    let note: string | null = null;
    if (saved && session) {
      try { saveRecoveryGrant(saved); } catch { note = NOT_KEPT; }
      try { markPermissionForReplacement(saved); } catch { note = NOT_KEPT; }
    }
    gone.current = true;
    show({ phase: "sending", note });
    answered(stopAgentForReplacement("spot", session?.hosted ? session.address : undefined, what.account, what.session ?? saved?.sessionKeyAddress ?? undefined, { keepalive: true })).then(() => {
      if (run.current !== mine) return;
      reads.current = 0;
      show({ phase: "accepted", acceptedAt: Date.now(), note });
      latest.current.refreshAccount();
    }, (e: unknown) => {
      if (run.current !== mine) return;
      const words = e instanceof Error ? e.message : "";
      if (e instanceof Unanswered || !words || LOST.test(words)) { show({ phase: "unknown", note }); latest.current.refreshAccount(); }
      else refuse(words, note);
    });
  }

  /** What an account read that ANSWERED means for a stop. A failed one never comes here. */
  function hear(seen: AccountState) {
    const login = loginOf(seen.session);
    // Somebody else is not asked what the last one touched, and nobody about a permission that is not there. While one
    // is being made there is none for a while, and that is no answer.
    if ((heard.current !== undefined && login !== heard.current) || (!seen.status.exists && !renewalOn())) setWanted(false);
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
    /** The permission page is at work: `start` and `now` begin nothing until that is through (`STOP.renewing`). */
    renewing,
    /** One of the two was pressed meanwhile, and nobody has answered since: the hill says why nothing began, and asks once that is through. */
    wanted,
    /** The first touch on the rope: counts to nought, then sends. */
    start: () => ask(true),
    /** Stop now, and Try again: sends at once. */
    now: () => { if (phase.current === "counting") void send(); else ask(false); },
    /** The hill is put away without an answer: nothing is asked about that touch any more, and an earlier stop stays written down. */
    later: () => setWanted(false),
    /** Keep going, and Sell first: nothing is sent. */
    keepGoing: () => { setWanted(false); if (phase.current === "counting" || phase.current === "unknown" || phase.current === "failed") { clearMark(); forget(); } },
  };
}
