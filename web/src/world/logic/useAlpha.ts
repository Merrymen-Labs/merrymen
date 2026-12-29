"use client";
/**
 * WHAT THE SCOUT LOOKED AT, WITHOUT THE PAGE.
 *
 * The one read of the old Alpha screen and what it can answer, moved word for
 * word: still asking, our failure said as ours, or the wire itself, which is
 * either locked (counts and a reason, never the research) or open.
 */
import { useEffect, useState } from "react";
import type { AlphaExtras, DiscoveryRow } from "@/lib/read-discoveries";

/** One row as this screen receives it: the public shape, plus the research. */
export type Research = NonNullable<AlphaExtras["research"]>[string];
export type Item = DiscoveryRow & { research: Research | null };

export type Wire =
  | {
      locked: true;
      why: "sign-in" | "balance" | "unreachable";
      picks: number;
      passed: number;
      need: { tokens: number; name: string; emoji: string; perks: string[] };
      token: { symbol: string; address: string };
    }
  | {
      locked: false;
      tier: { id: string; name: string; emoji: string } | null;
      fetchedAt: number;
      picks: Item[];
      passed: Item[];
      verdictsWhy: "no-model" | "model-failed" | null;
      researched: boolean;
      truncated: boolean;
      degraded: boolean;
      indexUnreachable: boolean;
    };

export type State = { kind: "loading" } | { kind: "failed"; why: string } | { kind: "ok"; wire: Wire };

export function useAlpha() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let mounted = true;
    setState({ kind: "loading" });
    fetch("/api/alpha", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(`the alpha desk answered ${r.status}`);
        return (await r.json()) as Wire;
      })
      .then((wire) => mounted && setState({ kind: "ok", wire }))
      // OUR failure, said as ours. A fetch that did not land says nothing at
      // all about what the scout thinks, and "nothing vetted" here would be us
      // publishing an outage as an opinion.
      .catch((e: unknown) =>
        mounted && setState({ kind: "failed", why: e instanceof Error ? e.message : String(e) }),
      );
    return () => {
      mounted = false;
    };
  }, [revision]);

  // From inside the drawing, with the same body: both Try again and Verify wallet holdings.
  const refresh = ()=>setRevision(value=>value+1);

  return { state, revision, refresh };
}

/**
 * The site read, as facts rather than prose.
 *
 * Never the launcher's own words — those are an instruction channel, which is
 * why the scout is fed counts and booleans and never the page text. Nulls are
 * skipped rather than rendered as a dash: "we did not visit" is already said
 * once for the page, and repeating it per coin turns an absence into an
 * accusation.
 */
export function researchParts(f: Research): string[] {
  const parts: string[] = [];
  if (f.publishedNothing === true) parts.push("published nothing");
  if (f.siteReachable === false) parts.push("site down");
  if (f.siteReachable === true) {
    parts.push("site up");
    if (f.siteNamesContract === true) parts.push("names the contract");
    if (f.siteNamesContract === false) parts.push("never names the contract");
    if (f.siteHypeWords !== null) parts.push(`${f.siteHypeWords} hype words`);
    if (f.siteOutboundDomains !== null) parts.push(`${f.siteOutboundDomains} outbound`);
  }
  return parts;
}
