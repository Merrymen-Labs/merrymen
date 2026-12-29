/**
 * THE BIG NUMBER, and the one line under it that says what kind of number it is. Real money and practice are never one
 * figure; what nobody read is a dash, never a zero; what was counted earlier carries its date.
 */
import { realCashOf } from "@/terminal/account-read";
import type { MoreOrLess, OwnerFeed } from "../../logic/owner-feed";
import type { Kind } from "../../logic/sentence";

/** Without ETH nothing goes. Whoever has dollars there reads that too, or the one that is missing sounds like a denial of the other; where none were read, none are claimed. */
export const noFeeKey = (account: Parameters<typeof realCashOf>[0]): "noFee" | "noFeeBare" => ((realCashOf(account) ?? 0) > 0 ? "noFee" : "noFeeBare");

/** What a worker that has gone silent last said was missing, unless the chain has it by now. */
export function lackOf(account: Parameters<typeof realCashOf>[0], rule: string | null): "ether" | "money" | null {
  const status = account?.status; if (!status) return null;
  if (rule === "no-gas") return status.gasSponsored === true || /[1-9]/.test(status.balances?.ethWei ?? "") ? null : "ether";
  return rule === "no-cash" && !((realCashOf(account) ?? 0) > 0) ? "money" : null;
}
/** Nobody values what is held while the agent is silent, and nobody does after its permission has ended, its stop or during a check: what was counted last is not of now, and never stands there without its time. */
export const countedNoMore = (kind: Kind): boolean => kind === "silent" || kind === "ended" || kind === "stopped" || kind === "check";
/** Nobody answered, or somebody did and only this account could not be read: that is not the same thing to say. */
export const unreachedKey = (outage: { unreachable: boolean } | null): "unreached" | "unreadMine" => (outage && !outage.unreachable ? "unreadMine" : "unreached");

export interface WorthFacts {
  kind: Kind;
  /** The live worth: practice money when `simulated`. */
  equity: number | null;
  simulated: boolean;
  /** Dollars that left after that worth was counted. */
  sent?: number;
  /** Dollars that are really in the account, read from the chain. */
  realCash: number | null;
  /** Core's own words for the practice money. */
  paperLabel: string;
  feed: OwnerFeed | null;
  moved: MoreOrLess;
  /** A stopped agent's own book: what it was worth when it was last counted. */
  stopped: { equityUsdg: number | null; equityAt: number | null; book: "live" | "paper" | null; /** That count still waited to be checked against the chain. */ held?: boolean } | null;
}
export type Under =
  | { kind: "moved"; way: "more" | "less" | "even"; usd: number }
  | { kind: "hold" }
  /** Nothing was ever written down: the dollars the chain itself shows. */
  | { kind: "cash" }
  | { kind: "practice"; label: string; paper: number | null }
  | { kind: "recorded"; atMs: number | null; paper: boolean; /** Written down, but not checked yet: said beside it. */ held?: true };
export interface Worth { usd: number | null; under: Under | null }

/** The words for a number that was written down some time ago. */
export const recordedAs = (u: Extract<Under, { kind: "recorded" }>) => (u.paper ? (u.held ? "lastPracticeHeld" : "lastPractice") : u.held ? "lastRecordedHeld" : "lastRecorded");

export function worthOf(f: WorthFacts): Worth | null {
  if (f.kind === "visitor" || f.kind === "reading") return f.equity === null || f.kind === "visitor" ? null : { usd: f.equity, under: null };
  const last = f.feed?.measured ?? null, recorded = (): Worth => ({ usd: last?.equityUsdg ?? null, under: { kind: "recorded", atMs: last?.atMs ?? null, paper: f.simulated } });
  if (f.kind === "stopped") { const b = f.stopped; return b ? { usd: b.equityUsdg, under: { kind: "recorded", atMs: b.equityUsdg === null || b.equityAt === null ? null : b.equityAt * 1000, paper: b.book === "paper", ...(b.held && b.equityUsdg !== null ? { held: true as const } : {}) } } : null; }
  // While the books are counted no figure of today is shown: the last one that was written down, with its day, and as practice where it was that.
  if (f.kind === "check") return recorded();
  if (f.simulated) return { usd: f.realCash, under: { kind: "practice", label: f.paperLabel, paper: f.equity } };
  if (countedNoMore(f.kind) && last?.equityUsdg != null) return recorded();
  if (f.equity === null) return f.kind === "unreached" ? null : last?.equityUsdg == null && f.realCash !== null ? { usd: f.realCash, under: { kind: "cash" } } : recorded();
  return { usd: Math.max(0, f.equity - (f.sent ?? 0)), under: f.moved.usdg === null ? { kind: "hold" } : { kind: "moved", way: f.moved.way, usd: Math.abs(f.moved.usdg) } };
}
