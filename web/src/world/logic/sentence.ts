/**
 * WHICH ONE SENTENCE HOME SAYS, AND HOW HE STANDS WHILE IT SAYS IT.
 *
 * Exactly one is true enough to stand there alone, and the order below decides
 * which: what we do not know yet, a money check, a stop, a permission that
 * ended or cannot be used, silence, what Merrymen holds back, nothing to trade
 * with, and only then the last trade. It adds no fact of its own: how the agent
 * is comes from core (`autonomyOf`), whose Home this is from `ownerStateOf`,
 * what it traded from the raw feed. The page puts the words to it (home/words.ts).
 *
 * Pure: no clock, no request, no React. Every time is in milliseconds.
 */
import type { Autonomy } from "@merrymen/core";
import type { WhyCode, WhyQuiet } from "@/lib/why-quiet";
import type { AccountState } from "@/terminal/account-state";
import type { ReadState } from "@/terminal/live";
import type { OwnerState } from "@/terminal/owner-state";
import type { How, Pose } from "../engine/api";
import type { OwnerFeed, OwnerTrade } from "./owner-feed";
import { poseAfter } from "./stoppers";
import type { StopPhase } from "./useStop";
import { msOf } from "./when";

export type Kind =
  /** Not read yet, or not yet known whose Home this is. Claims nothing. */
  | "reading"
  /** Nothing has ever answered. */
  | "unreached"
  /** Signed out, no agent made, or only a Perps one: the page that tells what this is. */
  | "visitor"
  | "check" | "stopping" | "stopped" | "ended"
  /** The permission was signed a moment ago, or still waits long after. */
  | "picked" | "picked-late"
  | "old" | "chain" | "wide"
  | "silent"
  | "held" | "not-open" | "no-executor" | "switched-off" | "no-money" | "no-fee"
  /** The account answered, the books did not. */
  | "unread"
  | "bought" | "sold" | "refused" | "failed" | "dropped"
  | "quiet" | "no-trades" | "never";

/** The one thing to touch. `bow` signs or spends (so it is drawn, not tapped); the rest are words. */
export type Touch = "again" | "ask" | "retry" | "renew" | "chain" | "smaller" | "start" | "turn-on" | "add-money" | "add-ether" | "where";

export interface Sentence {
  kind: Kind;
  /** The trade it is about. */
  trade: OwnerTrade | null;
  /** While something is in the way: the last trade that did happen, for one line under it. */
  last: OwnerTrade | null;
  /** The time in it: when the stop was accepted, the permission ended, the silence began, the last thing happened. Null: nobody knows. */
  atMs: number | null;
  touch: Touch | null;
  /** Everything it does is practice, and nobody has said so yet on this page. */
  practice: boolean;
  how: How;
}

export interface Facts {
  nowMs: number;
  /** The shell's account read: null until one answered. */
  account: Pick<AccountState, "session" | "status"> | null;
  accountFailed: boolean;
  owner: OwnerState["kind"];
  autonomy: Pick<Autonomy, "state" | "rule" | "simulated">;
  /** The worker's last word, in seconds, once the server calls it silent (terminal/worker-stale.ts). */
  silentSince: number | null;
  /** A money check holds the books (recovery-view.ts `pausedRecovery`). */
  checked: boolean;
  /** The rope (useStop.ts). */
  stop: { phase: StopPhase; acceptedAt: number | null; askedAt: number | null };
  feed: OwnerFeed | null;
  /** Where the read of the owner's own books stands (`portfolioRead`). */
  books: ReadState;
  why: WhyQuiet | null;
}

/** After this long without anything new, the last trade is history and the question is why. */
export const QUIET_MS = 6 * 3_600_000;
/** A worker looks every four minutes. Three looks later a new permission should have been seen. */
export const PICKED_MS = 12 * 60_000;

/** What happened, for the owner to read. Money parked in a vault, sent away or set aside for thinking is not a trade; an order still on its way has not happened. */
export const tradesOf = (feed: OwnerFeed | null): OwnerTrade[] => (feed?.trades ?? []).filter((t) => t.op === "trade");
const over = (t: OwnerTrade) => t.outcome !== "pending" && t.outcome !== "unknown";
/** The newest order still on its way, for the note. */
export const onItsWay = (feed: OwnerFeed | null): OwnerTrade | null => tradesOf(feed).find((t) => t.outcome === "pending") ?? null;
/** The last one that really bought or sold. Practice only where there is no real one, and then the page says so. */
export function lastDone(feed: OwnerFeed | null): OwnerTrade | null {
  const all = tradesOf(feed); return all.find((t) => t.outcome === "landed") ?? all.find((t) => t.outcome === "paper") ?? null;
}

/** How he waits, by why nothing happens. Whatever is not here: he looks at you. */
const WAITS: Partial<Record<WhyCode, Pose>> = {
  "own-breaker": "bow", "loss-stop": "bow", paused: "sit", "day-spent": "belt", "trades-spent": "belt", "savings-day": "belt", "savings-network": "sit", "savings-unread": "shrug", "savings-coins": "lantern", "energy-spent": "sit", "too-little-cash": "bag", "no-cash": "bag", "no-gas": "bag", "fetching-cash": "count", "first-money-checked": "count",
  "prices-unread": "shrug", "prices-stuck": "shrug", "coins-unread": "shrug", "some-coins-unread": "shrug", "coin-unread": "shrug", "records-late": "shrug", "thinking-failed": "shrug", "own-key-failing": "shrug", "prices-old": "wait", "market-shut": "sit",
  "no-coin-passed": "lantern", "looked-and-held": "fold", "checks-said-wait": "fold", undecided: "think", "nothing-to-do": "fold", "turned-back": "wall", "no-price": "empty", "did-not-land": "empty", "waiting-for-chain": "sky", "decided-not-sent": "think", "coins-locked": "wall", "stocks-only": "fold", "new-coins-off": "fold", "nothing-fits": "empty",
};

export function sentenceOf(f: Facts): Sentence {
  const practice = f.autonomy.simulated === true, done = lastDone(f.feed);
  const say = (kind: Kind, pose: Pose, more: Partial<Omit<Sentence, "how" | "kind">> & { grey?: boolean } = {}): Sentence => {
    const { grey, ...rest } = more; return { kind, trade: null, last: null, atMs: null, touch: null, practice, ...rest, how: grey ? { pose, grey } : { pose } };
  };
  const trouble = (kind: Kind, pose: Pose, touch: Touch | null = null, atMs: number | null = null) => say(kind, pose, { touch, atMs, last: done });

  // Who is this? Nothing is claimed before that is known, and an outage is not a newcomer.
  if (!f.account) return f.accountFailed ? say("unreached", "shade", { touch: "retry" }) : say("reading", "you");
  if (f.owner === "checking") return say("reading", "you");
  const live = f.account.status.exists;
  if (!live && f.owner !== "stopped-stored" && f.owner !== "stopped-removed") return say("visitor", "you");

  // A money check outranks everything that could be said about trading: the figures themselves are being counted.
  if (f.checked) return trouble("check", "count", "where");
  if (live && (f.stop.phase === "sending" || f.stop.phase === "accepted")) return trouble("stopping", "sit", null, f.stop.acceptedAt ?? f.stop.askedAt);
  if (!live) return say("stopped", "sit", { touch: "start", grey: true });

  const { rule, state } = f.autonomy, silent = msOf(f.silentSince), granted = msOf(f.account.status.grant?.grantedAt ?? null);
  if (rule === "expired") return trouble("ended", "dark", "renew", msOf(f.account.status.grant?.expiresAt ?? null));
  // Signed, and the worker has not said yet that it holds the new one. Signing again would only cost another fee.
  if (rule === "not-armed" || state === "checking") {
    if (silent !== null) return trouble("silent", "asleep", null, silent);
    const beat = msOf(f.account.status.workerAliveAt ?? null), late = granted !== null && f.nowMs - granted > PICKED_MS && beat !== null && f.nowMs - beat < PICKED_MS;
    return trouble(late ? "picked-late" : "picked", "wait", null, granted);
  }
  // Core has weighed both: a rule that still wants a signature says "blocked" itself. One that a silent worker merely left
  // behind is about the permission the owner has replaced since, and signing a third time starts nobody.
  if (state === "not-running") return trouble("silent", "asleep", null, silent);
  if (rule === "dead-policy") return trouble("old", "wall", "renew");
  if (rule === "wrong-chain") return trouble("chain", "wall", "chain");
  if (rule === "grant-too-wide") return trouble("wide", "wall", "smaller");
  if (silent !== null) return trouble("silent", "asleep", null, silent);
  if (rule === "rollout-hold") return trouble("held", "gate");
  if (rule === "real-trading-not-open") return trouble("not-open", "gate");
  if (rule === "no-executor") return trouble("no-executor", "gate");
  if (rule === "live-not-enabled") return trouble("switched-off", "bow", "turn-on");
  if (rule === "no-cash") return trouble("no-money", "bag", "add-money");
  // Core never names this one for an agent whose fees are paid; the second look costs nothing.
  if (rule === "no-gas" && f.account.status.gasSponsored !== true) return trouble("no-fee", "bag", "add-ether");

  if (!f.feed) return f.books === "unread" ? say("reading", "you") : say("unread", "shrug", { touch: "retry" });
  const sells = rule === "sells-only", newest = tradesOf(f.feed).find(over) ?? null;
  if (!newest) {
    if (f.feed.landed === 0 && !onItsWay(f.feed) && !sells) return say("never", "stone");
    return say("no-trades", sells ? "fold" : waiting(f.why), { touch: "ask" });
  }
  const at = newest.atMs, still = at !== null && f.nowMs - at > QUIET_MS;
  // For now it may only sell: the last trade stands whatever its age, and under it who has to open buying.
  if (still && !sells) return say("quiet", waiting(f.why), { touch: "ask", atMs: at, last: done });
  const about = { trade: newest, atMs: at };
  if (newest.outcome === "landed" || newest.outcome === "paper") return say(newest.side === "sell" ? "sold" : "bought", sells ? "fold" : "up", { ...about, touch: "again", practice: newest.outcome === "paper" });
  const real = { ...about, last: done };
  if (newest.outcome === "refused") return say("refused", sells ? "fold" : poseAfter(newest.rule), { ...real, touch: "again" });
  return say(newest.outcome === "dropped" ? "dropped" : "failed", "empty", { ...real, touch: "again" });
}

function waiting(why: WhyQuiet | null): Pose { return (why && WAITS[why.code]) || "you"; }

/** Nothing in the way and nothing unknown: a page may say what he does there. */
export const isWell = (s: Sentence): boolean => ["bought", "sold", "refused", "failed", "dropped", "quiet", "no-trades", "never"].includes(s.kind);

/**
 * How he stands on every other page: what is wrong with him goes with him, what
 * he traded stays at Home, and only Home's land loses its colour.
 */
export const howElsewhere = (s: Sentence): How => (isWell(s) || s.kind === "reading" || s.kind === "visitor" ? { pose: "you" } : { pose: s.how.pose });
