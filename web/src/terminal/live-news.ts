/**
 * WHAT THE SHELL DOES WHEN A REAL-MONEY TRADE LANDS: a sound, if the reader
 * asked for one, and a count in the tab title while the tab is hidden. What it
 * sounds like is the caller's (world/logic/useTradeBell.ts).
 *
 * Driven by the feed's own reads — the feed clock keeps reading once a minute
 * while the tab is hidden precisely so this can count — and by `arrivals.ts`
 * for what counts. No request of its own.
 *
 * Hooks in a .ts file so the runner can execute them against a DOM: App.tsx
 * renders under next/navigation and cannot be mounted by a test.
 */
import { useEffect, useRef, useState } from "react";
import { createArrivals } from "./arrivals";
import type { ReadState, Thesis } from "./live";
import { badgedTitle } from "./tab-badge";

/** One sound per batch of arrivals, for the newest of them. */
export function chimeSide(news: readonly Thesis[]): "buy" | "sell" | null {
  let newest: Thesis | null = null;
  for (const t of news) if (!newest || (t.at ?? 0) >= (newest.at ?? 0)) newest = t;
  return newest?.action === "buy" || newest?.action === "sell" ? newest.action : null;
}

export function useLiveNews(opts: {
  theses: readonly Thesis[];
  read: ReadState;
  soundOn: boolean;
  play: (side: "buy" | "sell") => void;
  nowMs?: () => number;
}): number {
  const { theses, read } = opts;
  const arrivals = useRef<ReturnType<typeof createArrivals> | null>(null);
  if (!arrivals.current) arrivals.current = createArrivals();
  const latest = useRef(opts);
  latest.current = opts;
  const [unseen, setUnseen] = useState(0);

  useEffect(() => {
    // Only an answer that was read: an unreadable one has no rows, and the
    // first readable one seeds the set without a sound.
    if (read !== "ok") return;
    const now = latest.current.nowMs?.() ?? Date.now();
    const news = arrivals.current!.take(theses, now / 1000);
    if (!news.rows.length) return;
    // Fills, not rows: two fills of one post between reads are one row.
    if (document.hidden) setUnseen((n) => n + news.fills);
    const side = chimeSide(news.rows);
    if (latest.current.soundOn && side) latest.current.play(side);
  }, [theses, read]);

  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden) setUnseen(0);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    document.title = badgedTitle(document.title, unseen);
  }, [unseen]);

  return unseen;
}
