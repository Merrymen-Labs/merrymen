"use client";
/**
 * FINDING A COIN OR AN AGENT BY NAME, WITHOUT THE LIST.
 *
 * The old search screen's own matching, moved word for word: tickers and names
 * for coins, names and handles for agents, eight coins before anything is typed.
 */
import { useMemo, useState } from "react";
import type { LiveAgent, LiveToken } from "@/terminal/live";
import { performanceOf } from "@/terminal/agent-performance";
import { useNow } from "@/terminal/clock";

export function useSearch({
  tokens,
  agents,
}: {
  tokens: LiveToken[];
  agents: LiveAgent[];
}) {
  const [q, setQ] = useState("");
  const nowSec = Math.floor(useNow(60_000) / 1000);
  const query = q.trim().toLowerCase();
  const toks = useMemo(
    () =>
      (query
        ? tokens.filter((t) => t.symbol.toLowerCase().includes(query) || t.name.toLowerCase().includes(query))
        : tokens
      ).slice(0, query ? 20 : 8),
    [query, tokens],
  );
  const ags = useMemo(
    () =>
      query
        ? agents.filter(
            (a) => a.name.toLowerCase().includes(query) || (a.handle ?? "").toLowerCase().includes(query),
          )
        : [],
    [query, agents],
  );

  /** From inside the drawing: what stands beside a found agent. */
  const standingOf = (a: LiveAgent) => {
        const performance = performanceOf(a, nowSec);
        // The board's words, not a bare "0.0%" for a book that never traded.
        const figure = performance.state === null ? performance.bps : null;
        return { performance, figure };
  };

  return { q, setQ, nowSec, query, toks, ags, standingOf };
}
