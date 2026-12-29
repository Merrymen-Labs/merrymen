"use client";
/** WHAT THE COIN FINDER SEES, asked every ten seconds while somebody looks, and not at all where there is no finder. */
import { useEffect, useMemo, useState } from "react";
import type { SeenOne } from "@/lib/coins";
import { useFrame, useOwner } from "../../frame/frame";
import { CHAIN_OLD_S, rowOfSeen, rowsOfSeen, type CoinChain, type FoundRow, type SeenMarket } from "../../logic/coins";

const LONGEST_MS = 8_000;
/** The whole list is a few dozen kilobytes each time: for a page left open an hour, asked twice as often, it was more than many phones have for a day. */
export const EVERY_MS = 10_000;
/** `readAgoS`: the server could not read anew, and this is what it knew so long ago (lib/shared-json.ts). */
type Body = { at: number; readAgoS?: number; readTo: SeenMarket["readTo"] };
type Got<T> = { body: T; gotMs: number };
/** The last answer to each question, so that whoever comes back sees it at once. Only the newest few. */
const kept = new Map<string, Got<Body>>();
/** For a test: as in a browser that was just opened. */
export const forgetSeen = () => kept.clear();

/** `none`: there is no such thing. `unread`: it was asked and did not come. Null `url`: nothing is asked. */
function useAsked<T extends Body>(url: string | null): { got: Got<T> | null; why: "none" | "unread" | null; /** The server's time now. */ nowMs: number } {
  const [s, set] = useState<{ url: string | null; got: Got<T> | null; why: "none" | "unread" | null; at: number }>({ url: null, got: null, why: null, at: 0 });
  useEffect(() => {
    if (!url) return; let over = false, timer: ReturnType<typeof setTimeout> | undefined, asking = false; const cut = new AbortController();
    const ask = async () => {
      if (over || asking || document.hidden) return; asking = true; clearTimeout(timer); let why: "none" | "unread" | null = "unread";
      const late = new AbortController(), t = setTimeout(() => late.abort(), LONGEST_MS), end = () => late.abort(); cut.signal.addEventListener("abort", end);
      try {
        const r = await fetch(url, { signal: late.signal });
        if (r.ok) { const body = (await r.json()) as T; kept.delete(url); kept.set(url, { body, gotMs: Date.now() }); if (kept.size > 8) kept.delete(kept.keys().next().value!); why = null; } else if (r.status === 404) { kept.delete(url); why = "none"; }
      } catch { /* asked again in ten seconds */ }
      clearTimeout(t); cut.signal.removeEventListener("abort", end); asking = false; if (over) return;
      set({ url, got: (kept.get(url) as Got<T> | undefined) ?? null, why, at: Date.now() }); timer = setTimeout(ask, EVERY_MS);
    };
    void ask(); document.addEventListener("visibilitychange", ask);
    return () => { over = true; cut.abort(); clearTimeout(timer); document.removeEventListener("visibilitychange", ask); };
  }, [url]);
  const got = s.url === url ? s.got : url ? (kept.get(url) as Got<T> | undefined) ?? null : null;
  return { got, why: s.url === url ? s.why : null, nowMs: got ? (got.body.at + (got.body.readAgoS ?? 0)) * 1000 + Math.max(0, (s.url === url ? s.at : got.gotMs) - got.gotMs) : Date.now() };
}
/** Which chains nobody has read lately, with the time until which they were. */
const oldOf = (got: Got<Body> | null, nowMs: number): { chain: CoinChain; atMs: number }[] => (got ? (["robinhood", "solana"] as const).flatMap((chain) => { const to = got.body.readTo[chain]; return to !== undefined && nowMs - to * 1000 > CHAIN_OLD_S * 1000 ? [{ chain, atMs: to * 1000 }] : []; }) : []);

/** With no chain read for this long, or with no hour counted yet, its list says less than the lists there were before it. */
const LOST_MS = 10 * 60_000;
const tells = (m: SeenMarket, nowMs: number): boolean => Object.values(m.readTo).some((to) => nowMs - to * 1000 < LOST_MS) && m.coins.some((c) => c.usd1h !== null);

/** Null: there is no finder here, or it does not answer, or it has nothing to say. Then the Market is the one it always was. */
export function useSeen(): { rows: FoundRow[] | null; nowMs: number; old: ReturnType<typeof oldOf>; counted: boolean } | null {
  const { offered } = useFrame(), { mine } = useOwner(), { got, why, nowMs } = useAsked<SeenMarket>(offered.finder ? "/api/coins" : null), held = mine?.positions;
  const rows = useMemo(() => (got ? rowsOfSeen(got.body, (held ?? []).map((p) => ({ token: p.token, names: [p.symbol, p.displaySymbol] }))) : null), [got, held]), old = oldOf(got, nowMs);
  return !offered.finder || (got ? !tells(got.body, nowMs) : why) ? null : { rows, nowMs, old, counted: got?.body.counted === true };
}

/** One coin. `off`: nothing was asked. */
export function useSeenCoin(id: string | null): { state: "off" | "reading" | "none" | "unread" | "ok"; one: SeenOne | null; row: FoundRow | null; nowMs: number; old: ReturnType<typeof oldOf> } {
  const { offered } = useFrame(), url = offered.finder && id ? `/api/coins/${encodeURIComponent(id)}` : null, { got, why, nowMs } = useAsked<SeenOne>(url), row = useMemo(() => (got?.body.coin ? rowOfSeen(got.body.coin, got.body.at) : null), [got]);
  return { state: !url ? "off" : got ? "ok" : why ?? "reading", one: got?.body ?? null, row, nowMs, old: oldOf(got, nowMs) };
}
