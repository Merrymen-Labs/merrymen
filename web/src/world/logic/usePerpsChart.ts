"use client";
/**
 * THE PERPS MARKET'S PICTURE, MEASURED BUT NOT DRAWN — moved word for word out
 * of the old chart. Mark candles and execution prices have independent
 * coordinates; missing bars remain gaps.
 *
 * PHASES. "unreadable": no price or trade is inferred. "ready": the geometry;
 * `hasPrices` false means nothing was reported in this window.
 * The `frame` ref goes on the element whose width the chart fills.
 */
import { useEffect, useId, useRef, useState } from "react";
import { chartDayUtc, chartTimeUtc } from "@/lib/format";
import type { ChartResponse } from "@/lib/perps-chart-data";

export function usePerpsChart({ data }: { data: ChartResponse }) {
  const clipId = useId();
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(810);
  const readable = data.state !== "unreadable" && data.candles.state !== "unreadable";
  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const measure = () => { const next = Math.floor(node.getBoundingClientRect().width); if (next > 0) setWidth(Math.max(300, next)); };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [readable]);
  if (data.state === "unreadable" || data.candles.state === "unreadable") return { phase: "unreadable" as const, frame };
  const bars = data.candles.bars;
  const duration = data.window === "24h" ? 86_400_000 : data.window === "7d" ? 604_800_000 : 2_592_000_000;
  const start = data.generatedAtMs - duration;
  const prices = [...bars.flatMap(bar => [bar.low, bar.high]), ...data.entries.map(entry => entry.price)];
  const hasPrices = prices.length > 0;
  const low = hasPrices ? Math.min(...prices) : 0, high = hasPrices ? Math.max(...prices) : 1;
  const padding = (high - low || high * .02 || 1) * .1;
  const lower = Math.max(0, low - padding), upper = high + padding;
  const range = upper - lower;
  const plotRight = width - 94;
  const x = (time: number) => 18 + (time - start) / duration * (plotRight - 18);
  const y = (price: number) => 314 - (price - lower) / range * 282;
  const last = bars[bars.length - 1];
  const candleCount = data.window === "24h" ? 288 : data.window === "7d" ? 168 : 180;
  const candleWidth = Math.max(.6, (plotRight - 18) / candleCount * .7);
  const timeLabel = data.window === "24h" ? chartTimeUtc : chartDayUtc;
  const ticks = width < 500 ? [0, 2, 4] : [0, 1, 2, 3, 4];
  return {
    phase: "ready" as const, clipId, frame, width, bars, duration, start, hasPrices, lower, range, plotRight, x, y, last,
    candleWidth, timeLabel, ticks,
  };
}
