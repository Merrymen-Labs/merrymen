"use client";
/**
 * THE RANKING, WITHOUT THE TABLE.
 *
 * What the old Board knew above its `return`, moved word for word: the order,
 * whose row is yours, how many accounts were folded away, and the one clock
 * that says how old a valuation is. The words of a row live in board-rows.ts.
 */
import { useMemo, useState } from "react";
import type { LiveAgent, LiveMine } from "@/terminal/live";
import { boardOrder } from "@/terminal/board-order";
import { useNow } from "@/terminal/clock";

export type WindowId = "24H" | "7D" | "30D" | "ALL";

/** One curve point is one day, so a window is a point count. */
export const WINDOWS: { id: WindowId; points: number }[] = [
  { id: "ALL", points: Number.POSITIVE_INFINITY },
];

export function useBoard({
  agents,
  mine,
  retired = null,
  preview = false,
}: {
  agents: LiveAgent[];
  mine: LiveMine | null;
  /**
   * Accounts the leaderboard folded into a count instead of a row. Null when it
   * could not tell, and then nothing was folded and nothing is said.
   */
  retired?: number | null;
  /** The short list: five rows until "View all". */
  preview?: boolean;
}) {
  const [win, setWin] = useState<WindowId>("ALL");
  const [showAll, setShowAll] = useState(false);
  const rows = useMemo(() => boardOrder(agents), [agents]);

  const mineSlug = mine?.slug;
  const folded = typeof retired === "number" && Number.isFinite(retired) ? retired : 0;
  // A minute is fine enough for "how old is this valuation", and it is the
  // only clock on this page.
  const nowSec = Math.floor(useNow(60_000) / 1000);

  // From inside the drawing, with the same bodies.
  const toggleAll = ()=>setShowAll(value=>!value);
  const visibleRows = (preview && !showAll ? rows.slice(0,5) : rows);

  return { win, setWin, showAll, rows, mineSlug, folded, nowSec, toggleAll, visibleRows };
}
