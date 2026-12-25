"use client";
/**
 * ITS GROWTH, IN THE WINDOWS ITS HISTORY CAN BACK — moved word for word out of
 * the old profile. Ask `historyOf` (useAgentProfile) first: this only slices a
 * history that may be drawn.
 *
 * PHASES. "plain": a server from before the windows, so draw what it sent.
 * "windows": the periods, and which of them this history reaches.
 */
import { useState } from "react";
import { useNow } from "@/terminal/clock";
import { chartWindows, defaultWindow, growthWindow, type ChartWindow, type ProfileAgent } from "@/terminal/profile-view";

export function useGrowthChart({ agent }: { agent: ProfileAgent }) {
  const nowSec = Math.floor(useNow(60_000) / 1000);
  const [picked, setPicked] = useState<ChartWindow | null>(null);
  const points = agent.growthPoints;
  if (!points) {
    // A server from before the windows: draw what it sent, and say only what
    // is known about it.
    return {
      phase: "plain" as const,
      values: agent.curve,
      words: "Chart: time-weighted return over the displayed history, adjusted for deposits and withdrawals. Its period and calculation differ from the net return above.",
    };
  }
  const windows = chartWindows(points, agent.growthComplete, nowSec);
  const active = picked ?? defaultWindow(points, agent.growthComplete, nowSec);
  const slice = growthWindow(points, active, nowSec, agent.growthComplete);
  const words = windows.find((w) => w.id === active)!.words;
  /** Why a period cannot be chosen, or nothing when it can. */
  const whyNot = (w: (typeof windows)[number]) =>
    w.available ? undefined : w.id === "ALL" ? "Only the most recent part of this period was read." : `This agent's history does not reach back ${w.words.replace("the last ", "")}.`;
  const says = slice.state === "ok"
    ? `Chart: time-weighted return over ${words}, adjusted for deposits and withdrawals.${active === "ALL" ? " It covers the same period as the net return above; the two are calculated differently." : ""}`
    : slice.state === "empty" ? `No readings in ${words}.` : slice.state === "partial" ? "Only the most recent part of this period was read." : `This agent's history is shorter than ${words.replace("the last ", "")}.`;
  return { phase: "windows" as const, picked, setPicked, windows, active, slice, words, whyNot, says };
}
