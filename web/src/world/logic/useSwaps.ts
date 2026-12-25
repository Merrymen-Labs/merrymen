"use client";
/**
 * ONE LIST OF TRADES, WITHOUT THE TABLE — the old swaps table above its
 * `return`, moved word for word: which kind is shown, how many, and the one
 * picture of a profit an owner may make. Every rule it applies (which dollars
 * may show, where a profit goes, how refusals fold into one line) is in
 * terminal/swaps.ts, where a test runs it.
 */
import { useEffect, useState } from "react";
import { dayLabel, fullDateTime } from "@/lib/format";
import { elapsed, useNow } from "@/terminal/clock";
import type { LiveToken } from "@/terminal/live";
import { canOfferPnlCard, OP_WORDS, pnlCardName, pnlChip, sizeText, swapItems, triedLine, type SwapRow, type SwapTab } from "@/terminal/swaps";

export const TABS: { id: SwapTab; label: string; empty: string }[] = [
  { id: "all", label: "All", empty: "" },
  { id: "buys", label: "Buys", empty: "No buys in this list." },
  { id: "sells", label: "Sells", empty: "No sells in this list." },
];

export function useSwaps({
  rows,
  showMoney,
  emptyTitle,
  tapeFull = false,
  limit = 8,
  allowPnlCards = false,
}: {
  rows: SwapRow[];
  /** The owner's own view, or a book its owner published. Never otherwise. */
  showMoney: boolean;
  emptyTitle: string;
  /** The rows came from a read that hit its limit; see swapItems. */
  tapeFull?: boolean;
  limit?: number;
  /** Authenticated owner's desk only; public dollars do not grant export access. */
  allowPnlCards?: boolean;
}) {
  const [tab, setTab] = useState<SwapTab>("all");
  const [expanded, setExpanded] = useState(false);
  const [card, setCard] = useState<{ tradeId: number; symbol: string } | null>(null);
  const cardAvailable = !!card && allowPnlCards && showMoney
    && rows.some((row) => row.tradeId === card.tradeId && canOfferPnlCard(row));
  useEffect(() => {
    if (!cardAvailable) setCard(null);
  }, [cardAvailable]);
  // Ages print seconds under a minute ("55s"), so the clock steps at the pace
  // the feed's rows do (wire.tsx), not once in thirty seconds of a stale "55s".
  const nowMs = useNow(5_000);
  const items = swapItems(rows, tab, { tapeFull });
  const shown = expanded ? items : items.slice(0, limit);
  const empty = TABS.find((t) => t.id === tab)!.empty || emptyTitle;

  // From inside the drawing, with the same bodies.
  const pickTab = (id: SwapTab) => { setTab(id); setExpanded(false); };
  const toggleExpanded = () => setExpanded((v) => !v);
  const closeCard = () => setCard(null);
  const onPnlCard = allowPnlCards && showMoney ? setCard : undefined;
  /** The one line several refusals fold into. */
  const triedWords = (item: Extract<(typeof items)[number], { kind: "tried" }>) => triedLine(item, nowMs, (ms) => dayLabel(ms));

  return { tab, setTab, expanded, setExpanded, card, setCard, cardAvailable, nowMs, items, shown, empty, pickTab, toggleExpanded, closeCard, onPnlCard, triedWords };
}

/** One line of the list. "move" is cash that moved and is not a trade; "swap" is a trade, with its coin when the lists know it. */
export function swapLineOf({ row, tokens, showMoney }: { row: SwapRow; tokens: LiveToken[]; showMoney: boolean }) {
  const size = sizeText(row, showMoney);
  if (row.op !== "trade") {
    // A MOVE OF CASH, NOT A SWAP: a vault deposit or withdrawal, or USDG sent
    // out. It has no coin and no side, and read "Swap · Token label
    // unavailable" when it was drawn as one. It says what it did instead.
    const words = OP_WORDS[row.op];
    return { phase: "move" as const, size, words };
  }
  const token = row.symbol ? tokens.find((t) => t.symbol.toUpperCase() === row.symbol!.toUpperCase()) : undefined;
  const name = row.displayName ?? token?.name ?? null;
  const chip = pnlChip(row, showMoney);
  /** What to hand `onPnlCard`, or null when this row has no picture to offer. */
  const card = canOfferPnlCard(row) ? { tradeId: row.tradeId!, symbol: pnlCardName(row)! } : null;
  return { phase: "swap" as const, size, token, name, chip, card };
}

/** "12s", "4m", "3h", "2d" — the full moment on hover. Nothing when unread. */
export function swapAge(at: number | null, nowMs: number) {
  if (at === null || !Number.isFinite(at)) return null;
  const ms = at * 1000;
  return { iso: new Date(ms).toISOString(), title: fullDateTime(ms), text: elapsed(ms, nowMs).text };
}
