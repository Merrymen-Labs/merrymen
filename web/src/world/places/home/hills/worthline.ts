/**
 * WHAT IT WAS ALL WORTH, AS A WAY TO WALK. Pure.
 *
 * The books write the worth down every few minutes. Here those rows are laid out at even steps of time, because that is how
 * the land is built. Every step is one real row with its own time: never an average, never a guess between two. Where the
 * books wrote nothing for a while there is a hole, because missing is not the same as flat. The highest and the lowest row
 * are always among the steps, so what the tags say is on the land.
 */
import { ledgerSeconds } from "@/terminal/live";
import { figure } from "./holding";

export interface Seen { t: number; v: number }
export interface Walk {
  /** Even steps of time. Null: nothing was written then. */
  line: (Seen | null)[];
  low: Seen; high: Seen;
  /** So little happened that the land would lie about it: it is drawn flat. */
  flat: boolean;
}

/** The rows that say when and how much, oldest first. */
export function seenIn(body: unknown): Seen[] {
  const rows = (body as { equity?: unknown } | null | undefined)?.equity; if (!Array.isArray(rows)) return [];
  const all = (rows as ({ at?: unknown; equity_usdg?: unknown } | null)[]).flatMap((r): Seen[] => { const v = figure(r?.equity_usdg), t = typeof r?.at === "string" ? ledgerSeconds(r.at) * 1000 : 0; return v !== null && t > 0 ? [{ t, v }] : []; }).sort((a, b) => a.t - b.t);
  return all.filter((p, i) => all[i + 1]?.t !== p.t);
}

/** Null: too little to walk along. `most`: how many steps there is room for. */
export function walkOf(seen: readonly Seen[], most: number): Walk | null {
  if (seen.length < 2) return null;
  const first = seen[0]!, last = seen.at(-1)!, span = last.t - first.t, apart = seen.slice(1).map((p, i) => p.t - seen[i]!.t).sort((a, b) => a - b), usual = apart[Math.floor(apart.length / 2)]!;
  const n = Math.max(2, Math.min(most, Math.round(span / usual) + 1)), step = span / (n - 1), hole = Math.max(3 * usual, 20 * 60_000, step * 1.01);
  const low = seen.reduce((a, b) => (b.v < a.v ? b : a)), high = seen.reduce((a, b) => (b.v > a.v ? b : a)), at = (p: Seen) => Math.round((p.t - first.t) / step);
  const line: (Seen | null)[] = []; let k = 0;
  for (let i = 0; i < n; i++) {
    const t = first.t + i * step; while (k + 1 < seen.length && Math.abs(seen[k + 1]!.t - t) <= Math.abs(seen[k]!.t - t)) k++;
    // Between two rows that follow each other closely the nearer one stands; in a real gap nobody does.
    const p = seen[k]!, next = p.t < t ? seen[k + 1] : seen[k - 1], gap = next ? Math.abs(next.t - p.t) : 0; line.push(Math.abs(p.t - t) <= step / 2 || gap <= hole ? p : null);
  }
  for (const p of [low, high]) line[at(p)] = p;
  // Both ends are what they are, even where the highest fell into the same step.
  line[0] = at(low) === 0 ? low : at(high) === 0 ? high : first; line[n - 1] = last;
  return { line, low, high, flat: high.v - low.v < Math.max(0.01, high.v * 0.01) };
}

/** The step nearest to `at` (0 to 1) that has something to say. */
export function stepAt(line: Walk["line"], at: number): number {
  const q = Math.max(0, Math.min(1, at)) * (line.length - 1); let best = -1; for (let i = 0; i < line.length; i++) if (line[i] && (best < 0 || Math.abs(i - q) < Math.abs(best - q))) best = i; return best;
}
/** The next one that has something to say, `by` steps on or back. */
export function stepBy(line: Walk["line"], from: number, by: number): number {
  const way = Math.sign(by); let i = Math.max(0, Math.min(line.length - 1, from + by)); while (i > 0 && i < line.length - 1 && !line[i]) i += way; return line[i] ? i : from;
}

/** Is there ground at that time? Not where the books wrote nothing: a flag in a hole would stand in the air. */
export function standsAt(line: Walk["line"], t: number): boolean {
  let hole = false; for (const p of line) { if (!p) { hole = true; continue; } if (p.t >= t) return !hole; hole = false; } return true;
}
