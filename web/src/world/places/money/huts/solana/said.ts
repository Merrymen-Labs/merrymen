/**
 * SUMS AND TRADES OF THE SOLANA HUT, READY TO SAY. Every amount is text from beginning to end: it is cut for the eye, never
 * rounded, so that nothing here is ever more than what there is, and never a nought where something is. Pure.
 */
import { SOLANA_USDG_MINT } from "../../../../../../../packages/core/src/ids";
import { displaySolanaAmountOrNull } from "@/lib/solana-amounts";
import { WSOL, type SolanaDesk } from "../../../../logic/useSolanaDesk";

export const placesOf = (mint: string) => (mint === SOLANA_USDG_MINT ? 6 : 9);
const grouped = (whole: string) => whole.replace(/\B(?=(\d{3})+$)/g, ",");
/** Every digit there is, only easier to read. */
export function full(raw: unknown, decimals: number): string | null {
  const text = displaySolanaAmountOrNull(raw, decimals); if (text === null) return null;
  const [whole, rest] = text.split("."); return `${grouped(whole!)}${rest ? `.${rest}` : ""}`;
}
/** Short enough for a sentence: "812.40", "2.0439", "0.0493", "0.0000123". What is left out is always only the end. */
export function short(raw: unknown, decimals: number): string | null {
  const text = displaySolanaAmountOrNull(raw, decimals); if (text === null) return null;
  const [whole = "0", rest = ""] = text.split("."), cents = decimals === 6, lead = /^0*/.exec(rest)![0].length;
  const keep = whole !== "0" ? (cents ? 2 : 4) : Math.max(cents ? 2 : 4, lead + (cents ? 2 : 3)), cut = rest.slice(0, keep).replace(/0+$/, "");
  return `${grouped(whole)}${cut ? `.${cents ? cut.padEnd(2, "0") : cut}` : ""}`;
}
/** What somebody typed, as the sign on the bank says it. Null while it is no amount. */
export function typed(text: string): string | null { const t = text.trim(), m = /^(0|[1-9]\d*)(\.\d+)?$/.exec(t); return m ? `${grouped(m[1]!)}${m[2] ?? ""}` : null; }
const unitsOf = (text: string, decimals: number): bigint | null => {
  const m = /^(0|[1-9]\d*)(?:\.(\d+))?$/.exec(text.trim()), rest = m?.[2] ?? ""; return !m || rest.length > decimals ? null : BigInt(m[1]!) * 10n ** BigInt(decimals) + BigInt(rest.padEnd(decimals, "0") || "0");
};
/** Whether what was typed is exactly this much, however it was typed. */
export const same = (text: string, raw: bigint, decimals: number): boolean => unitsOf(text, decimals) === raw;
/** Whether it is more than this. Only said, never decided here: the server has the last word on what can be spent. */
export const above = (text: string, raw: bigint, decimals: number): boolean => { const n = unitsOf(text, decimals); return n !== null && n > raw; };
/** Money that came or went by closed trades, without its sign, and which way it went. Null for what is no such number. */
export function result(raw: unknown): { way: "up" | "down" | "even"; n: string } | null {
  if (typeof raw !== "string" || !/^-?\d{1,40}$/.test(raw)) return null; const minus = raw.startsWith("-"), n = short(minus ? raw.slice(1) : raw, 6);
  return n === null ? null : { way: /^-?0+$/.test(raw) ? "even" : minus ? "down" : "up", n };
}

export type Leg = { n: string | null; mint: string };
export type Told = { side: "buy" | "sell" | null; from: Leg | null; to: Leg | null; atMs: number | null };
type Recorded = { side?: unknown; createdAtMs?: unknown; inputAmountRaw?: unknown; outputAmountRaw?: unknown; intent?: { inputMint?: unknown; outputMint?: unknown } | null };
/** One recorded trade. An amount is there only where its places are known; whatever is malformed is left out, never guessed. */
export function toldOf(trade: Recorded, lots: readonly { mint: string; decimals: number }[]): Told {
  const leg = (mint: unknown, raw: unknown): Leg | null => {
    if (typeof mint !== "string" || !mint) return null; const at = mint === SOLANA_USDG_MINT ? 6 : mint === WSOL ? 9 : lots.find((lot) => lot.mint === mint)?.decimals;
    return { mint, n: typeof at === "number" && Number.isInteger(at) && at >= 0 && at <= 18 ? short(raw, at) : null };
  };
  const ms = trade.createdAtMs;
  return { side: trade.side === "buy" || trade.side === "sell" ? trade.side : null, from: leg(trade.intent?.inputMint, trade.inputAmountRaw), to: leg(trade.intent?.outputMint, trade.outputAmountRaw), atMs: typeof ms === "number" && Number.isFinite(new Date(ms).getTime()) ? ms : null };
}
/** The same day stays together, in the order it came. What has no time stands by itself. */
export function byDay<T extends { atMs: number | null }>(list: readonly T[], nowMs: number, nights: (from: number, to: number) => number): { ago: number; atMs: number | null; list: T[] }[] {
  const days: { ago: number; atMs: number | null; list: T[] }[] = [];
  for (const t of list) { const ago = t.atMs === null ? -1 : Math.max(0, nights(t.atMs, nowMs)), last = days[days.length - 1]; if (last && last.ago === ago) last.list.push(t); else days.push({ ago, atMs: t.atMs, list: [t] }); }
  return days;
}
/** A coin nobody gave a name is called by the two ends of its address. */
export const nameOfMint = (mint: string) => (mint === SOLANA_USDG_MINT ? "USDG" : mint === WSOL ? "SOL" : `${mint.slice(0, 4)}…${mint.slice(-4)}`);

/** Where a trade stands. The picture and the words both go by this, so that neither is ever ahead of the other. */
export type Stage = "form" | "offer" | "moved" | "ended" | "recorded" | "requested";
export function stageOf(d: { preview: SolanaDesk["preview"]; quoteFresh: boolean; receipt: SolanaDesk["receipt"] }): Stage {
  if (d.receipt) return d.receipt.mode === "paper" ? "recorded" : "requested";
  if (!d.preview) return "form";
  return !d.quoteFresh ? "ended" : d.preview.movedFrom ? "moved" : "offer";
}
/** What the server last knew of a trade with real money: from its own list, and until it stands there from the answer. */
export function lastWord(receipt: NonNullable<SolanaDesk["receipt"]>, live: SolanaDesk["live"]): string | null {
  const all = [...(live?.pending ?? []), ...(live?.history ?? [])], same = all.find((x) => (!!receipt.requestId && x.requestId === receipt.requestId) || (!!receipt.signature && x.signature === receipt.signature));
  return same?.status ?? receipt.status ?? null;
}
/** The sentence for each of its words. A word nobody foresaw is said as it is. */
export const REQUESTED: Readonly<Record<string, "reqPending" | "reqFinal" | "reqFailed" | "reqExpired">> = { pending: "reqPending", finalized: "reqFinal", failed: "reqFailed", expired: "reqExpired" };
/** Only this word means that the chain has settled it. Every other one is still on its way, or did not happen. */
export const settled = (status: string | null) => status === "finalized";

/** Days, and the hours left over: "168" is seven days, "123" is five days and three hours. Null for what is no such time. */
export function spanOf(hours: string): { days: number; hours: number } | null {
  const t = hours.trim(), n = Number(t); if (!t || !Number.isFinite(n) || n <= 0) return null;
  const whole = Math.floor(n / 24); return { days: whole, hours: Math.round((n - whole * 24) * 100) / 100 };
}
