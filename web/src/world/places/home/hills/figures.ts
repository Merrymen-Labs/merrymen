/** FIGURES ON THESE HILLS: a gain and a loss are written alike, and a list is joined the way the reader's own language joins one. */
import { Fragment, createElement, type ReactNode } from "react";
import { displayLocale, usd } from "@/lib/format";
import type { Way } from "./holding";

/** "+$0.60", "−$0.60", "$0.00". `size` has no sign of its own. */
export const signed = (size: number, way: Way): string => (way === "even" ? usd(0) : `${way === "more" ? "+" : "−"}${usd(size)}`);

/** "a, b and c", where each of them may be a word that can be touched. */
export function listed(parts: readonly ReactNode[]): ReactNode {
  const l = displayLocale(), f = new Intl.ListFormat(l === "en" ? "en-GB" : l, { style: "long", type: "conjunction" });
  return f.formatToParts(parts.map((_, i) => String(i))).map((p, i) => createElement(Fragment, { key: i }, p.type === "element" ? parts[Number(p.value)] : p.value));
}
/** "−15%" is said as "15%": the sentence has the direction. Hundredths of a per cent, as the settings have them. */
export const share = (bps: number): string => new Intl.NumberFormat(displayLocale(), { style: "percent", maximumFractionDigits: 2, numberingSystem: "latn" }).format(bps / 10_000);
