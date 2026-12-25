/** MONEY INSIDE A SENTENCE: "$5", "$6.10", "$1,284", and "$0.0042" where two places would say nothing. The big number keeps its cents (`usd`). */
import { subCentUsd, usdFixed } from "@/lib/format";

export function amount(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return usdFixed(null, 0); const size = Math.abs(n);
  if (n !== 0 && size < 0.01) return subCentUsd(n);
  return usdFixed(n, size >= 1000 || Math.abs(size - Math.round(size)) < 0.005 ? 0 : 2);
}
