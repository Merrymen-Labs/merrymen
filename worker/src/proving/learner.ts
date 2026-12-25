/**
 * THE LEARNING PROGRAM as a plain function: what does it expect of $25 put into this coin now, all costs off, sold at
 * +10 %, at -30 % or after four hours? No clock, no network.
 *
 * NOT PROVEN. It is an entry of the proving ground, on paper. Its 250 small trees (learner.json) were taught once, on
 * the prices of 5 July to 21 August 2026, and are not taught again: a program taught anew would be a new way.
 */
import { readFileSync } from "node:fs";

/** A tree as a list: from place k, [sign, cut] goes to 2k+1 below the cut or when the sign is missing, and to 2k+2 at or above it; [value] is a leaf. */
type Node = readonly [number] | readonly [number, number | null];
export interface Trees { base: number; rate: number; trees: readonly (readonly Node[])[] }

export function loadTrees(file: URL = new URL("./learner.json", import.meta.url)): Trees {
  const raw = JSON.parse(readFileSync(file, "utf8")) as Trees;
  // The trees were taught in single precision; a cut read back as a double would sit a hair beside the value it was made at.
  return { ...raw, trees: raw.trees.map((t) => t.map((x): Node => (x.length === 2 && x[1] !== null ? [x[0], Math.fround(x[1])] : x))) };
}

/** One coin at one look, twelve minutes apart, or null for a look that was missed. `own` is the pool's own price, not the one in dollars. */
export interface Moment { price: number; own: number; liquidity: number; depth: number }

/** The fourteen signs, in the order the trees know them. Moves are shares: -0.2 is a fifth lower. NaN where a look is missing. */
export const SIGNS = [
  "depth in dollars on one side", "age in hours", "move over 12 minutes", "move over 1 hour", "move over 4 hours", "move over 24 hours",
  "distance from the 72-hour high", "distance from the 24-hour low", "change of liquidity over 1 hour", "change of liquidity over 24 hours",
  "ether over 1 hour", "ether over 24 hours", "pool fee in millionths", "hour of the day, UTC",
] as const;

/** What it expects, a share of the purchase. */
export function expects(model: Trees, signs: readonly number[]): number {
  let sum = model.base;
  for (const t of model.trees) {
    let k = 0;
    for (let node = t[0]!; node.length === 2; node = t[k]!) {
      // A null cut asks only whether the sign is there.
      const x = Math.fround(signs[node[0]]!), cut = node[1];
      k = 2 * k + 1 + (Number.isNaN(x) || (cut !== null && x < cut) ? 0 : 1);
    }
    sum += model.rate * t[k]![0];
  }
  return sum;
}

/** The signs from the looks of one coin, the newest last. */
export function signsOf(looks: readonly (Moment | null)[], about: { ageHours: number; fee: number; etherHour: number; etherDay: number; hourUtc: number }): number[] {
  const n = looks.length - 1, now = looks[n]!, at = (k: number) => looks[n - k] ?? null;
  const move = (k: number) => { const was = at(k); return was && was.price > 0 ? now.price / was.price - 1 : Number.NaN; };
  const water = (k: number) => { const was = at(k); return was && was.liquidity > 0 ? now.liquidity / was.liquidity - 1 : 0; };
  let high = 0, low = Number.POSITIVE_INFINITY;
  for (let k = 0; k <= Math.min(360, n); k++) {
    const p = at(k)?.price ?? 0;
    if (p > high) high = p;
    if (k <= 120 && p > 0 && p < low) low = p;
  }
  return [now.depth, about.ageHours, move(1), move(5), move(20), move(120), now.price / high - 1, now.price / low - 1, water(5), water(120), about.etherHour, about.etherDay, about.fee, about.hourUtc];
}
