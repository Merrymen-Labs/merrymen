/** SUMS AND PRICES AS THE HUTS SAY THEM. What was not reported is null here, and never a nought. Pure. */
import { marketPrice, usdFixed } from "@/lib/format";
import { amount } from "../../../logic/amount";

const WHOLE = /^-?\d{1,40}$/;
/** The worker writes money in millionths, as text. Null for whatever is not such a number, and for more than a drawing can say exactly. */
export function dollarsOf(micro: string | null | undefined): number | null {
  if (typeof micro !== "string" || !WHOLE.test(micro)) return null;
  const n = Number(BigInt(micro));
  return Number.isSafeInteger(n) ? n / 1e6 : null;
}
/** A sum of which one part is missing is not a sum. */
export function sumOf(parts: readonly (string | null | undefined)[]): string | null {
  let all = 0n;
  for (const p of parts) { if (typeof p !== "string" || !WHOLE.test(p)) return null; all += BigInt(p); }
  return all.toString();
}
/** Money that came or went: "+$1.24", "-$0.43". */
export const moved = (n: number | null): string => (n !== null && n > 0 ? `+${amount(n)}` : amount(n));
/** What one of it costs: "$97,118", "$201.15", "$0.002314". No cents where a hundred of them would not be missed. */
export function price(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1000) return usdFixed(n, 0);
  return Math.abs(n) >= 1 ? usdFixed(n, 2) : inDollars(marketPrice(n));
}
/** Digits that must stay as they are, with the sign for dollars where the reader's language puts it. */
export function inDollars(digits: string): string { return usdFixed(0, 0).replace("0", digits); }
/** How far, in per cent: "20%", "4.9%", "<0.1%". */
export function per(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "—";
  const a = Math.abs(n);
  return a > 0 && a < 0.1 ? "<0.1%" : a >= 10 ? `${Math.round(a)}%` : `${String(Math.round(a * 10) / 10)}%`;
}
/** A price or a size exactly as it was recorded, only easier to read: "95240.0" is "95,240". No digit that says something is dropped. */
export function exact(text: string): string {
  const m = /^(\d+)(?:\.(\d*?)0*)?$/.exec(text); if (!m) return text;
  return m[1]!.replace(/\B(?=(\d{3})+$)/g, ",") + (m[2] ? `.${m[2]}` : "");
}
export function number(text: string | null | undefined): number | null {
  if (typeof text !== "string" || !text.trim()) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}
