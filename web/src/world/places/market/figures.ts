/**
 * FIGURES AS THEY STAND ON THE PAGE. Nothing was read is a dash, never a nought; a change always has its sign; a price
 * that is very small keeps the digits that say something.
 */
import { displayLocale, usd } from "@/lib/format";

export const DASH = "–";
const known = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);
// Dear to make, and sixty rows ask for the same few.
const made = new Map<string, Intl.NumberFormat>();
function nf(o: Intl.NumberFormatOptions): Intl.NumberFormat {
  const where = displayLocale(), key = where + JSON.stringify(o); let f = made.get(key); if (!f) made.set(key, (f = new Intl.NumberFormat(where, { numberingSystem: "latn", ...o }))); return f;
}

/** "$1.2M", "$146K", "$912", "$7.50": one place after the point below ten, none above; cents where it is a few dollars. Every sum here is in dollars and three of them stand side by side, so it is "$" in every language, never "US$". */
export function short(n: number | null | undefined): string {
  if (!known(n)) return DASH; const size = Math.abs(n), few = size > 0 && size < 9.995, lead = size < 1 ? size : size / 1000 ** Math.floor(Math.log10(size) / 3);
  return nf({ style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", notation: "compact", minimumFractionDigits: few ? 2 : 0, maximumFractionDigits: few ? 2 : lead < 9.95 && size >= 1000 ? 1 : 0 }).format(n);
}
/** "312", "12K". Addresses, trades: things that are counted. */
export const many = (n: number | null | undefined) => (known(n) ? nf({ notation: n >= 10_000 ? "compact" : "standard", maximumFractionDigits: n >= 10_000 ? 1 : 0 }).format(n) : DASH);

/** "+42%", "−3.4%", "0%", from per cent. Whole from ten on. */
export function change(n: number | null | undefined): string {
  if (!known(n)) return DASH; const size = Math.abs(n), huge = size >= 100_000;
  return nf({ style: "percent", notation: huge ? "compact" : "standard", minimumFractionDigits: 0, maximumFractionDigits: huge || size < 9.95 ? 1 : 0, signDisplay: "exceptZero" }).format(n / 100).replace("-", "−");
}
/** For the ear: "up 42%", "down 3.4%", "no change". The words are given, the figure has no sign. */
export function changeSaid(n: number | null | undefined, w: { up: string; down: string; same: string; unread: string }): string {
  if (!known(n)) return w.unread; const text = change(Math.abs(n)).replace("+", ""); return Math.abs(n) < 0.05 ? w.same : (n > 0 ? w.up : w.down).replace("{by}", text);
}
export const tone = (n: number | null | undefined): "more" | "less" | undefined => (!known(n) || Math.abs(n) < 0.05 ? undefined : n > 0 ? "more" : "less");

/** "$141.09", "$0.00001234": cents from a dollar on, four digits that say something below it, and never rounded to nothing. */
export function price(n: number | null | undefined): string {
  if (!known(n)) return DASH; if (n >= 1 || n <= 0) return usd(n);
  return nf({ style: "currency", currency: "USD", minimumFractionDigits: 2, maximumSignificantDigits: 4 }).format(n);
}

/** "0x12ab…ef00": both ends, because a coin's name can be anything. */
export const ends = (address: string) => (address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address);
/** The ends in letters a voice reads one by one. */
export const endsSaid = (address: string) => `${[...address.slice(2, 6)].join(" ")}, … ${[...address.slice(-4)].join(" ")}`;

/** Three heaps of one size, the biggest is 3. Not known is `none`. */
export function heaps(values: readonly (number | null)[], none: number): number[] {
  const sorted = values.filter(known).sort((a, b) => a - b); if (!sorted.length) return values.map(() => none);
  return values.map((v) => (known(v) ? 1 + Math.min(2, Math.floor((sorted.filter((x) => x < v).length / sorted.length) * 3)) : none));
}
