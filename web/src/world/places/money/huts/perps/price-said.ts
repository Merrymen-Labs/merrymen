/** WHAT MAY BE SAID ABOUT A PRICE, and about which markets one is asked first. Pure. */
import type { PerpsReport } from "@merrymen/core";
import type { ChartResponse } from "@/lib/perps-chart-data";
import type { PerpsDeskState } from "../../../../logic/usePerpsDesk";
import { per } from "../figures";
import { covers, STEP } from "./ridge";

export type Said = { key: "up" | "down" | "same" | "upFrom" | "downFrom" | "sameFrom"; by: string; fromMs: number; toMs: number };
/** "In 24 hours" only when the prices reach from one end of it to the other; else from when to when. Null when nothing is known. */
export function saidOf(chart: ChartResponse, summary: PerpsDeskState["summary"]): Said | null {
  const { bars } = chart.candles, first = bars[0], last = bars[bars.length - 1]; if (!summary || !first || !last) return null;
  const way = Math.abs(summary.changePct) < 0.05 ? "same" : summary.changePct > 0 ? "up" : "down";
  return { key: covers(chart) ? way : `${way}From`, by: per(summary.changePct), fromMs: first.timeMs, toMs: last.timeMs + STEP[chart.window] };
}

const FIRST = ["BTC-PERP", "ETH-PERP", "SOL-PERP", "HYPE-PERP", "XRP-PERP", "NVDA-PERP", "TSLA-PERP", "SPY-PERP", "XAU-PERP"];
/** Where a trade is open, then the ones most people ask about; the one that is looked at is always among them. */
export function askable(report: Pick<PerpsReport, "positions"> | null, looked: string): string[] {
  const near = [...new Set([...(report?.positions ?? []).map((p) => p.market), ...FIRST])];
  return near.includes(looked) ? near : [looked, ...near];
}
