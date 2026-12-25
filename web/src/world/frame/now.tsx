"use client";
/**
 * HOW HE IS, RIGHT NOW. Worked out once, high up, and read everywhere: Home says it as one sentence, the corners show it,
 * and he stands that way in every place. Nothing in here decides anything: it brings the reads together.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { WhyQuiet } from "@/lib/why-quiet";
import { pausedRecovery } from "@/terminal/recovery-view";
import { workerSilentSince } from "@/terminal/worker-stale";
import { readOwnerFeed, type OwnerFeed } from "../logic/owner-feed";
import { sentenceOf, type Sentence } from "../logic/sentence";
import type { useShell } from "../logic/useShell";
import { useStop, type Stop } from "../logic/useStop";
import { useWhyQuiet } from "../logic/useWhyQuiet";

export type Now = {
  s: Sentence; feed: OwnerFeed | null; why: WhyQuiet | null; stop: Stop; nowMs: number;
  /** A money check holds the books. */
  checked: boolean; simulated: boolean;
  /** Who the reads are about: the login on a server for many, one name on an own machine. Null for a visitor. */
  owner: string | null;
};
const Ctx = createContext<Now | null>(null);
export const NowIs = Ctx.Provider;
export function useNow(): Now { const n = useContext(Ctx); if (!n) throw new Error("useNow() outside the house"); return n; }

// ── a finger on the page: what is being read or reached for does not change under it ─────────────────
let down = 0; const lifts = new Set<() => void>(); let listening = false;
function listen() {
  if (listening) return; listening = true; const up = () => { if (!down) return; down = 0; for (const f of [...lifts]) f(); };
  document.addEventListener("pointerdown", () => { down = Date.now(); }, true); for (const e of ["pointerup", "pointercancel", "scroll", "blur"]) window.addEventListener(e, up, true);
}
/** The value as it was when the finger came down, until it is lifted. */
export function useStill<T>(value: T): T {
  const kept = useRef(value), [, again] = useState(0); if (!down || Date.now() - down > 8000) kept.current = value;
  useEffect(() => { listen(); const f = () => again((n) => n + 1); lifts.add(f); return () => { lifts.delete(f); }; }, []); return kept.current;
}

const sameAs = (a: Sentence, b: Sentence) => a.kind === b.kind && a.trade?.key === b.trade?.key && a.trade?.atMs === b.trade?.atMs && a.last?.key === b.last?.key && a.atMs === b.atMs && a.touch === b.touch && a.practice === b.practice && a.how.pose === b.how.pose && a.how.grey === b.how.grey;

export function useNowOf(shell: ReturnType<typeof useShell>, atHome: boolean): Now {
  const { account, accountFailed, autonomy, ownerFeedReady, portfolioRead, recovery, refreshAccount, sources } = shell, stop = useStop({ account, refreshAccount });
  const [nowMs, setNow] = useState(() => Date.now()); useEffect(() => { const id = setInterval(() => setNow(Date.now()), 20_000); return () => clearInterval(id); }, []);
  const session = account?.session ?? null, owner = !session ? null : session.hosted ? session.address?.toLowerCase() ?? null : "self-hosted", exists = account?.status.exists === true;
  // Only this login's own feed: another one's figures are nobody's here.
  const body = sources.feed.body, feed = useMemo(() => (ownerFeedReady && body ? readOwnerFeed(body) : null), [ownerFeedReady, body]);
  const why = useWhyQuiet(atHome && exists, exists ? owner : null), checked = pausedRecovery(recovery) !== null, at = Math.max(nowMs, feed?.trades[0]?.atMs ?? 0);
  const fresh = sentenceOf({ nowMs: at, account, accountFailed, owner: shell.owner.kind, autonomy, silentSince: workerSilentSince(account?.status), checked, stop, feed, books: portfolioRead, why });
  // The same sentence stays the same object, so nothing is drawn anew because a clock ticked.
  const last = useRef(fresh); if (!sameAs(last.current, fresh)) last.current = fresh; const s = useStill(last.current), simulated = autonomy.simulated === true;
  return useMemo(() => ({ s, feed, why, stop, nowMs: at, checked, simulated, owner }), [s, feed, why, stop, at, checked, simulated, owner]);
}
