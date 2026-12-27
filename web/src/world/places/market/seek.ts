/**
 * FINDING SOMETHING BY WHAT A PERSON TYPES. Capitals, signs and gaps do not count. What has exactly this name comes
 * first, then what begins with it, then what has it somewhere inside; among equals the busier one. An address, whole or
 * only its ends, points at the one thing it belongs to. Pure.
 */
import { solanaAddress } from "../../logic/coins";
import { nameKey, plainName } from "../../logic/shared-name";

type Names = readonly (string | null | undefined)[];
export interface Thing<T> { it: T; /** Its address: in small letters, or on Solana with its capitals. */ id: string | null; names: Names; /** Something that only a machine gave it, which counts once most of it is written. */ whole?: string | null; /** Of two that fit as well, the heavier one comes first. */ weight: number }
export interface Hit<T> { it: T; fit: number }

/** Every whole address in a text, each once. The number of a trade is longer, and is none. `solana`: one of that chain counts too. */
export function addressesIn(text: string, solana = false): string[] {
  return [...new Set([...[...text.matchAll(/(?:^|[^0-9a-z])(0x[0-9a-f]{40})(?![0-9a-z])/gi)].map((m) => m[1]!.toLowerCase()), ...(solana ? text.match(/[0-9a-z]+/gi) ?? [] : []).flatMap((w) => solanaAddress(w) ?? [])])];
}
/** Somebody pasted the number of a trade, which is no address. */
export const tradeIn = (text: string) => /(?:^|[^0-9a-z])0x[0-9a-f]{64}(?![0-9a-z])/i.test(text);
/** The agent a pasted link of ours leads to. */
export const agentIn = (text: string): string | null => /\/a\/([0-9a-z]{8,40})(?![0-9a-z])/i.exec(text)?.[1]?.toLowerCase() ?? null;

/** 0 it is this name, 1 it begins with it, 2 one of its words does, 3 it has it inside, which a single letter is nearly everywhere and so does not count. Null: not at all. */
export function fit(names: Names, q: string): number | null {
  const k = nameKey(q); let best: number | null = null; if (!k) return null;
  for (const n of names) {
    const t = nameKey(n); if (!t) continue;
    const f = t === k ? 0 : t.startsWith(k) ? 1 : wordsOf(n).some((w) => w.startsWith(k)) ? 2 : k.length > 1 && t.includes(k) ? 3 : null;
    if (f !== null && (best === null || f < best)) best = f;
  }
  return best;
}
const wordsOf = (n: string | null | undefined) => (plainName(n) ?? "").toUpperCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** "0x12ab", "0x12ab…ef00" as it stands on a row, or only its last four. */
export function fitAddress(id: string, q: string): number | null {
  // On Solana a small letter and a capital are two, and no word is taken for the beginning of an address.
  if (!id.startsWith("0x")) { const [a, b] = q.trim().split(/\s*(?:…|\.{2,3})\s*/); return !a ? null : b === undefined ? (id === a ? 0 : a.length > 7 && id.startsWith(a) ? 1 : null) : b && id.startsWith(a) && id.endsWith(b) ? 0 : null; }
  const t = q.trim().toLowerCase(), ends = /^(0x[0-9a-f]*)\s*(?:…|\.{2,3})\s*([0-9a-f]+)$/.exec(t);
  if (ends) return id.startsWith(ends[1]!) && id.endsWith(ends[2]!) ? 0 : null;
  if (/^0x[0-9a-f]+$/.test(t)) return id === t ? 0 : id.startsWith(t) ? 1 : null;
  return /^[0-9a-f]{4,}$/.test(t) && (id.endsWith(t) || id.startsWith(`0x${t}`)) ? 3 : null;
}

export function seek<T>(things: readonly Thing<T>[], q: string): Hit<T>[] {
  const typed = q.trim().toLowerCase();
  return things.flatMap((t, i) => {
    const a = t.id ? fitAddress(t.id, q) : null, n = t.whole && typed.length > 7 && t.whole.startsWith(typed) ? 0 : fit(t.names, q), f = a === null ? n : n === null ? a : Math.min(a, n);
    return f === null ? [] : [{ it: t.it, fit: f, weight: t.weight, i }];
  }).sort((a, b) => a.fit - b.fit || b.weight - a.weight || a.i - b.i);
}

/** For a finger that slipped: spelled almost like it. One letter off, two in a long name; nothing shorter than four is guessed. */
export function near<T>(things: readonly Thing<T>[], q: string, most = 4): T[] {
  const k = nameKey(q); if (!k || k.length < 4 || /^0X/.test(k)) return []; const may = k.length > 6 ? 2 : 1;
  return things.flatMap((t, i) => {
    const d = Math.min(...t.names.flatMap((n) => [nameKey(n) ?? "", ...wordsOf(n)]).filter((w) => w.length > 2).map((w) => off(k, w, may)), 99);
    return d > may ? [] : [{ it: t.it, d, w: t.weight, i }];
  }).sort((a, b) => a.d - b.d || b.w - a.w || a.i - b.i).slice(0, most).map((x) => x.it);
}
/** How many letters are wrong, missing, too many or the wrong way round. Whatever is more than `may` is only "too many". */
function off(a: string, b: string, may: number): number {
  if (Math.abs(a.length - b.length) > may) return 99; let two: number[] = [], one = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const now = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1], turned = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
      now[j] = Math.min(one[j]! + 1, now[j - 1]! + 1, one[j - 1]! + (same ? 0 : 1), turned ? two[j - 2]! + 1 : 99);
    }
    if (Math.min(...now) > may) return 99; two = one; one = now;
  }
  return one[b.length]!;
}

/** How many of these go by one name: the most that share any. One is nobody's namesake. */
export function namesakes(names: Names): number {
  const by = new Map<string, number>(); for (const n of names) { const k = nameKey(n); if (k) by.set(k, (by.get(k) ?? 0) + 1); }
  return Math.max(0, ...by.values());
}

/** Where in `text` the typed letters stand, so that the eye finds them: before, them, after. At the beginning of a word if they are there too. Null: they are not in it as they were typed. */
export function lit(text: string, q: string): [string, string, string] | null {
  const k = q.trim().replace(/^\$/, "").toLowerCase(), t = text.toLowerCase(); if (!k || t.length !== text.length) return null;
  let i = -1; for (let at = t.indexOf(k); at >= 0; at = t.indexOf(k, at + 1)) if (i < 0 || !/[\p{L}\p{N}]/u.test(t[at - 1] ?? "")) { i = at; if (at === 0 || !/[\p{L}\p{N}]/u.test(t[at - 1]!)) break; }
  return i < 0 ? null : [text.slice(0, i), text.slice(i, i + k.length), text.slice(i + k.length)];
}
