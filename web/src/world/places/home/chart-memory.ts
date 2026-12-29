/** THE CHART THAT WAS THERE LAST, for "and where would you go short?": which one, for whom and since when. Only in this page's own memory. */
import type { ChartWish } from "../../logic/chart-wish";

/** After so long nobody means it any more. */
const KEPT_MS = 4 * 3_600_000;
let last: { owner: string | null; chart: ChartWish; atMs: number } | null = null, /** Nothing was said since it was shown. */ direct = false, /** The last words asked for a market we do not have. */ strange = false;

export function rememberChart(owner: string | null, chart: ChartWish) { last = { owner, chart, atMs: Date.now() }; direct = true; strange = false; }
/** There was no such chart. The very next question may be about it, and is not answered with Bitcoin. */
export function noSuchChart(market?: string) { if (last?.chart.market === market) last = null; direct = false; strange = true; }
/** What a sentence said now can mean. What only holds for the very next one is over with it. */
export function takeChart(owner: string | null) {
  const age = last ? Date.now() - last.atMs : 0, is = { last: last && last.owner === owner && age >= 0 && age < KEPT_MS ? last.chart : null, direct, strange }; direct = strange = false; return is;
}
export function forgetChart() { last = null; direct = strange = false; }
