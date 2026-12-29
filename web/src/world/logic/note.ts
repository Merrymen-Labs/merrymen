/**
 * THE ONE NOTE UNDER HOME'S SENTENCE, and what waits behind it.
 *
 * Everything that wants an owner's eye stands in one line, most important first;
 * only the first is read out, the rest is a number beside it. What costs money or
 * stops trading goes before what is merely new. Pure: the facts come in, a list
 * goes out, and the page has the words (home/words.ts).
 */
import type { ServiceNotice } from "@/lib/service-notice";
import type { Waiting } from "@/terminal/chat-controller";
import type { OwnerTrade } from "./owner-feed";
import type { PlanEnd, PlanNote } from "./plan";
import type { Kind } from "./sentence";

export type NoteKind = "unreached" | "held" | "left" | "notice" | "sent" | "answered" | "short" | "ending" | "old-rules" | "wanted" | "lock" | "price" | "energy" | "warning" | "missed" | "came" | "name" | "telegram" | "new";
export interface Note {
  kind: NoteKind;
  /** The same note has the same key, so one that was put away stays away. */
  key: string;
  /** A count or a number of days. */
  n?: number;
  /** Words that somebody else wrote. */
  text?: string;
  usd?: number;
  atMs?: number | null;
  trade?: OwnerTrade;
  /** Telegram's next step. */
  step?: "link" | "refused" | "setup";
  need?: number; have?: number;
  lack?: "ether" | "money";
  /** The flat price: it is over, and what it is that ends. */
  rests?: boolean; end?: PlanEnd;
  /** What could not be read: nothing answered at all, or the owner's own, or the market, or something of both. */
  what?: "all" | "mine" | "market" | "both";
  /** What came of what was asked in the talk. */
  about?: Waiting["what"];
  /** It can be put away. What stands in the way of trading cannot: it goes when it is no longer so. */
  away: boolean;
}

export interface NoteFacts {
  sentence: Kind;
  /** A read is failing now: when it is tried again, how old the oldest thing on the page is, which half fails, and whether anything answers at all. */
  outage: { nextAt: number; lastOkAt: number | null; unreachable: boolean; failed: { account: boolean; market: boolean } } | null;
  /** Trading is held because the records could not be put back after a server update. Whoever has no working bot hears it nowhere else. */
  held: boolean;
  notice: { it: ServiceNotice; revision: string } | null;
  sent: OwnerTrade | null;
  /** What was asked for in the talk and came while somebody looked elsewhere. */
  waiting: Waiting | null;
  /** What the account still lacks while the sentence is about a worker that has gone silent. */
  short: "ether" | "money" | null;
  /** Whole days until the permission ends, once core says it is soon. */
  endsIn: number | null;
  oldRules: boolean;
  /** Coins he asked for and nobody answered yet. */
  wanted: number | null;
  /** This way of trading needs more $MERRYMEN than was counted. Null also while the count is unread. */
  lock: { need: number; have: number } | null;
  /** Until when the thinking is paid for, once that is soon, or past. Absent where the house asks no price. */
  price?: PlanNote | null;
  /** Today's thinking is used up, until then. */
  energyBackAt: number | null;
  /** The worker's newest warning, as written. */
  warning: { text: string; atMs: number | null } | null;
  /** Trades since somebody last looked, beyond the one that was shown. */
  missed: number;
  moved: { usd: number; way: "in" | "out"; atMs: number } | null;
  telegram: "link" | "refused" | "setup" | null;
  /** The agent still bears the name everybody starts with, and nobody said that it stays: whose agent it is. */
  nameless: string | null;
  /** The name of what is new, for an owner who knew it as it was before. */
  fresh: string | null;
}

/** While one of these is the sentence itself, the permission is not mentioned a second time. Nor during a check: it says that there is nothing to sign, and there is not. */
const ABOUT_PERMISSION: ReadonlySet<Kind> = new Set(["ended", "old", "chain", "wide", "picked", "picked-late", "stopping", "stopped", "visitor", "reading", "unreached", "check"]);
/** Somebody who cannot trade now does not need to hear what else he could switch on. */
const TROUBLE: ReadonlySet<Kind> = new Set([...ABOUT_PERMISSION, "silent", "held", "not-open", "no-executor", "switched-off", "no-money", "no-fee", "unread"]);
/** Nobody is known yet, or nothing can be told about them. */
const NOBODY: ReadonlySet<Kind> = new Set(["visitor", "reading", "unreached"]);
/** A warning older than this is history. */
export const WARNING_MS = 24 * 3_600_000;

type Warned = { text: string; atMs: number | null };
const keyOf = (w: Warned) => `warning:${w.atMs}:${w.text.slice(0, 40)}`;
/** Written at every try while the account has no ETH at all, and never taken back once the fee is paid or some has come. */
const NO_ETHER = /^no ETH in the account/i;
/**
 * WHICH OF THE WORKER'S WARNINGS IS SAID: the newest that is still so and that nobody put away. They come newest first, one
 * for every start and every try and not one for each thing that is wrong. So the same sentence twenty times is one, and once
 * it is put away the next thing is heard that lay under it. Only the one about ETH can be known to be over: an owner whose
 * agent was trading well read for a day that every operation fails, and was asked for ETH that nobody needed.
 */
export function warningOf<W extends Warned>(all: readonly W[], feeIsThere: boolean, away: ReadonlySet<string> = new Set()): W | null {
  const read = new Set<string>();
  for (const w of all) { if (away.has(keyOf(w))) read.add(w.text); if (!read.has(w.text) && !(feeIsThere && NO_ETHER.test(w.text))) return w; }
  return null;
}

export function notesOf(f: NoteFacts, nowMs: number, away: ReadonlySet<string> = new Set()): Note[] {
  const out: Note[] = [], add = (n: Note | false | null | undefined | 0 | "") => { if (n && !away.has(n.key)) out.push(n); }, permission = !ABOUT_PERMISSION.has(f.sentence), well = !TROUBLE.has(f.sentence);
  // Where only the market could not be read, what the owner has is as it stands: that goes behind everything about their money.
  const unread = f.outage && f.sentence !== "unreached" ? (f.outage.unreachable ? "all" : f.outage.failed.account ? (f.outage.failed.market ? "both" : "mine") : "market") : null;
  add(unread && unread !== "market" && { kind: "unreached", key: "unreached", what: unread, atMs: f.outage!.lastOkAt, away: false });
  // A money check says it itself, and with its own words; somebody who stopped has nothing that could be held.
  add(f.held && !NOBODY.has(f.sentence) && f.sentence !== "check" && f.sentence !== "stopped" && f.sentence !== "stopping" && { kind: "held", key: "held", away: false });
  add(f.moved?.way === "out" && { kind: "left", key: `left:${f.moved.atMs}`, usd: f.moved.usd, atMs: f.moved.atMs, away: true });
  add(f.notice && { kind: "notice", key: `notice:${f.notice.revision}`, text: f.notice.it.title, atMs: Date.parse(f.notice.it.updatedAt), away: true });
  add(f.sent && f.sentence !== "stopped" && { kind: "sent", key: `sent:${f.sent.key ?? f.sent.atMs}`, trade: f.sent, atMs: f.sent.atMs, away: false });
  // Somebody waits for this, and it goes with one look: the notes under it stand for days.
  add(f.waiting && { kind: "answered", key: `answered:${f.waiting.at}`, about: f.waiting.what, atMs: f.waiting.at, away: true });
  // Silence is Merrymen's to mend and says nothing about ETH: whoever sends it now has it there when the worker is back.
  add(f.sentence === "silent" && f.short && { kind: "short", key: `short:${f.short}`, lack: f.short, away: false });
  add(permission && f.endsIn !== null && { kind: "ending", key: "ending", n: Math.max(0, f.endsIn), away: false });
  add(permission && f.endsIn === null && f.oldRules && { kind: "old-rules", key: "old-rules", away: false });
  // Said once: it buys nothing more, and whoever put that away knows it.
  add(well && f.price && { kind: "price", key: `price:${f.price.rests ? "rests" : "soon"}:${f.price.until}`, rests: f.price.rests, end: f.price.end, atMs: f.price.until * 1000, away: true });
  add(well && f.wanted && { kind: "wanted", key: "wanted", n: f.wanted, away: false });
  add(well && f.lock && { kind: "lock", key: "lock", need: f.lock.need, have: f.lock.have, away: false });
  // At rest nothing goes on at midnight either, so nobody is told that it would.
  add(well && f.energyBackAt !== null && !f.price?.rests && { kind: "energy", key: "energy", atMs: f.energyBackAt, away: false });
  add(f.warning && f.warning.text && (f.warning.atMs === null || nowMs - f.warning.atMs < WARNING_MS) && f.sentence !== "stopped" && { kind: "warning", key: keyOf(f.warning), text: f.warning.text, atMs: f.warning.atMs, away: true });
  add(unread === "market" && { kind: "unreached", key: "unreached", what: unread, away: false });
  // Somebody who comes back to an app that looks different is told whose it is, above all when it asks for a signature at once.
  add(f.fresh && !NOBODY.has(f.sentence) && { kind: "new", key: `new:${f.fresh}`, away: true });
  add(f.missed > 0 && { kind: "missed", key: `missed:${f.missed}`, n: f.missed, away: true });
  add(f.moved?.way === "in" && { kind: "came", key: `came:${f.moved.atMs}`, usd: f.moved.usd, atMs: f.moved.atMs, away: true });
  add(well && f.nameless && { kind: "name", key: `name:${f.nameless}`, away: true });
  add(well && f.telegram && { kind: "telegram", key: `telegram:${f.telegram}`, step: f.telegram, away: true });
  return out;
}

// ── money that moved ──────────────────────────────────────────────────────────────────────────────
/** What was put in, less what was taken out, as it stood at one look. */
export interface Put { net: number | null; known: boolean; landed: number | null; energy: string[]; atMs: number }
/** What moved between two looks. Only where both are sure of what was put in: a gap that closes is not a deposit. */
export function movedBetween(was: Put | null, now: Put): { usd: number; way: "in" | "out" | "energy"; first: boolean; atMs: number } | null {
  if (!was || !now.known || now.net === null) return null;
  // The first money ever: nothing was on record before, and nothing had been traded that could explain it.
  if (was.net === null) return was.landed === 0 && now.net > 0.005 ? { usd: now.net, way: "in", first: true, atMs: now.atMs } : null;
  if (!was.known) return null; const by = now.net - was.net; if (Math.abs(by) < 0.01) return null;
  if (by > 0) return { usd: by, way: "in", first: was.net <= 0.005 && was.landed === 0, atMs: now.atMs };
  return { usd: -by, way: now.energy.some((k) => !was.energy.includes(k)) ? "energy" : "out", first: false, atMs: now.atMs };
}
