"use client";
/**
 * HOW MANY COINS THE AGENT ASKS FOR, as one number for one note.
 *
 * As many as `left` in useProposals has when its list is first read, without the
 * list. Asked at most once a minute, only for somebody who is signed in, only
 * while `on`, and never for a tab nobody looks at.
 *
 * NULL IS NOT NONE. It means not read yet, refused, about another login, or not
 * to be read just now.
 */
import { useEffect, useRef, useState } from "react";
import type { ProposalsResponse } from "@/app/api/proposals/route";
import { ownerMismatch } from "@/lib/order-owner";
import { startRefreshLoop } from "@/terminal/refresh-loop";
import { requestJson } from "@/terminal/request-json";
import { useOneOwner } from "./settings-save";

const EVERY_MS = 60_000;
/** The answers that know how many there are. Every other one says that nobody could look. */
const COUNTED: ReadonlySet<unknown> = new Set<ProposalsResponse["why"]>(["ok", "no-grant", "nothing-vetted", "all-covered"]);

async function read(owner: string): Promise<number | null> {
  try {
    const { tenant, why, proposals } = await requestJson<ProposalsResponse>("/api/proposals");
    return !ownerMismatch(tenant, owner) && COUNTED.has(why) && Array.isArray(proposals) ? proposals.length : null;
  } catch {
    return null;
  }
}

export function useOwnerNews({ owner, on }: {
  /** Who is signed in here (session.address). Null asks nothing: on somebody's own machine no coins are proposed. */
  owner: string | null;
  /** Whether anybody could see the number now. */
  on: boolean;
}): { wanted: number | null } {
  const [wanted, setWanted] = useState<number | null>(null);
  /** When it was last asked, so that off and on again asks no sooner. */
  const askedAt = useRef<number | null>(null);
  const stillHere = useOneOwner(owner, () => { setWanted(null); askedAt.current = null; });

  useEffect(() => {
    if (!owner || !on) return;
    let loop: ReturnType<typeof startRefreshLoop> | null = null;
    const begin = () => {
      loop = startRefreshLoop({ everyMs: EVERY_MS, paused: () => document.hidden, report() {}, pass: async () => {
        askedAt.current = Date.now();
        const n = await read(owner);
        if (stillHere(owner)) setWanted(n);
        return true; // Also when it could not be read: a note is not worth asking for again any sooner.
      } });
    };
    const first = setTimeout(begin, askedAt.current === null ? 0 : Math.max(0, askedAt.current + EVERY_MS - Date.now()));
    const looked = () => { if (!document.hidden) loop?.wake(); };
    document.addEventListener("visibilitychange", looked);
    return () => { clearTimeout(first); loop?.stop(); document.removeEventListener("visibilitychange", looked); };
  }, [owner, on, stillHere]);

  return { wanted };
}
