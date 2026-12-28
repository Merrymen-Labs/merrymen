"use client";
/**
 * A PART OF THE MONEY, FROM THE LOOK UNTIL THE CHAIN HAS TOLD HOW IT ENDED.
 *
 * What was sent is on a slip in this browser before it is sent. A page that is loaded anew, a second window and a phone
 * that slept all find it and ask the chain, and only its record says "arrived" or "it did not go". Until then nothing
 * more is signed here. The engine (lib/take-part.ts) sees to it that no two of them can both go.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { BrowserWallet } from "@/lib/recover-client";
import type { Became, Desk, Look, Slip, Why } from "@/lib/take-part";
import { keepSlip, keptSlip, leaving } from "./left-out";

export type Gone = Extract<Became, { kind: "arrived" }>;
export type PartAt =
  | { kind: "idle" } /** Asking the chain about one from before. */ | { kind: "asking" } | { kind: "busy" } | { kind: "way" } | { kind: "unheard" } | Gone
  /** "lost": nobody carried it. "turned": the chain turned it back. "other": something else of theirs went in its place. */
  | { kind: "none"; why: Why | "lost" | "turned" | "other"; free: bigint | null };
export interface PartEngine { desk(w: BrowserWallet, slips: Pick<Desk, "kept" | "keep" | "leaving">): Promise<Desk>; became(slip: Slip): Promise<Became> }
/** The same engine as for everything, fetched only when somebody is at this page. */
export const partEngine: PartEngine = { desk: async (...a) => (await import("@/lib/take-part")).partDesk(...a), became: async (slip) => (await import("@/lib/take-part")).partBecame(slip) };
const EVERY_MS = 3_000;

export function usePart({ account, wallet, onLeft, follows = false, engine = partEngine }: { account: string | null; /** Whoever can sign for this account in this browser. */ wallet: BrowserWallet | null; onLeft: (gone: Gone) => void; /** Only asks after it, from another page: that it did not go stays to be told where it was sent. */ follows?: boolean; engine?: PartEngine }) {
  const [at, setAt] = useState<PartAt>(() => (keptSlip(account) ? { kind: "asking" } : { kind: "idle" })), [seen, setSeen] = useState<Look | "unread" | null>(null), going = useRef(false), mine = useRef<Slip | null>(null), left = useRef(onLeft); left.current = onLeft;
  const hand = useRef(wallet); hand.current = wallet; const live = useRef(true); useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);

  /** Asks the chain what became of the slip. True: nothing of ours stands in line. */
  const hear = useCallback(async (): Promise<boolean> => {
    // Another window may have heard the end of it already and thrown the slip away: what this one waits for it still asks for.
    const slip = keptSlip(account) ?? mine.current; if (!account || !slip) return true; mine.current = slip;
    const b = await engine.became(slip).catch((): Became => ({ kind: "unheard" })), quiet = slip.sentMs === 0;
    // Another window has sent one more meanwhile: this answer is not about it.
    const now = keptSlip(account); if (now && now.tries.length !== slip.tries.length) return false;
    const drop = () => { mine.current = null; if (now) keepSlip(account, null); };
    if (b.kind === "arrived") { drop(); left.current(b); if (live.current) setAt(b); return false; }
    if (b.kind === "none") {
      if (follows) mine.current = null; else if (b.stays) { mine.current = null; if (!quiet) keepSlip(account, { ...slip, sentMs: 0 }); } else drop();
      if (!quiet && live.current) setAt({ kind: "none", why: b.stays ? "lost" : b.other ? "other" : "turned", free: null }); return quiet;
    }
    if (live.current) setAt(b); return false;
  }, [account, engine, follows]);

  const open = at.kind === "asking" || at.kind === "way" || at.kind === "unheard";
  useEffect(() => { mine.current = null; if (!going.current) setAt(keptSlip(account) ? { kind: "asking" } : { kind: "idle" }); setSeen(null); }, [account]);
  useEffect(() => {
    if (!open) return; let busy = false; const ask = async () => { if (busy || document.hidden) return; busy = true; try { if ((await hear()) && live.current) setAt((a) => (a.kind === "asking" ? { kind: "idle" } : a)); } finally { busy = false; } };
    void ask(); const id = setInterval(() => void ask(), EVERY_MS); return () => clearInterval(id);
  }, [open, account, hear]);

  const desk = useCallback(() => engine.desk(hand.current!, { kept: () => keptSlip(account), keep: (s) => keepSlip(account!, s), leaving: () => { const l = leaving(account); return l === "all" || l === "private"; } }), [account, engine]);
  /** What is free at this moment, and the place in line a press would take. */
  const look = useCallback(async () => { if (!account || !hand.current) return; let l: Look | "unread"; try { l = await (await desk()).look(); } catch { l = "unread"; } if (live.current) setSeen(l); }, [account, desk]);
  const still = at.kind === "idle" || at.kind === "none", signs = wallet !== null; useEffect(() => { if (signs && still) void look(); }, [signs, still, at, look]);

  const press = async (usd6: bigint, to: `0x${string}`, paid: boolean) => {
    if (going.current || !account || !hand.current || !seen || seen === "unread") return; going.current = true; setAt({ kind: "busy" });
    try {
      if (!(await hear())) { if (live.current) setAt((a) => (a.kind === "busy" ? { kind: "asking" } : a)); return; }
      const { takePart } = await import("@/lib/take-part"); let r: Awaited<ReturnType<typeof takePart>>;
      try { r = await takePart(await desk(), { usd6, to, at: seen.at, paid }); } catch { r = { kind: "none", why: "refused", free: null }; }
      if (r.kind === "way") { if (live.current) setAt({ kind: "way" }); return; }
      if (live.current) setAt(r);
    } finally { going.current = false; }
  };
  return { at, seen, look, press, /** It was read. */ done: () => setAt({ kind: "idle" }) };
}
export type Part = ReturnType<typeof usePart>;
