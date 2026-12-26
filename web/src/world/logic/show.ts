/**
 * WHAT HE ACTS OUT, AND WHEN.
 *
 * The page says everything the moment it is read; this only decides which of it he also performs, one thing at a time.
 * Nothing in here knows a clock, a page or a request: it is handed what was read and answers what is new.
 *
 * NEWS IS TOLD ONCE. The key of a trade is its row and how it ended, never its time, so an order that was on its way and
 * then landed is news twice and a page that is loaded again is no news at all. What was told is written down on this
 * device for this login. The first look ever is silent: whatever happened before anybody looked is history.
 *
 * A FAILED READ IS NOT NEWS. Null says that nobody knows, and nothing is concluded from it, in either direction.
 */
import type { Act, ActKind } from "../engine/api";
import { nights } from "./at";
import { movedBetween, type Put } from "./note";
import type { OwnerTrade } from "./owner-feed";
import type { Kind } from "./sentence";
import { stopperOf } from "./stoppers";
import { onPaper, type Answer, type RoomNews } from "./useRoomNews";
import type { Look as Face } from "../look";

/** Ordinary life between two acts. */
export const GAP_MS = 20_000;
/** While somebody is in another place he looks in at most this often, for this long. */
export const PEEK_GAP_MS = 120_000, PEEK_MS = 5_000;
/** Somebody who was away this long comes back to one act, not to all of them. */
export const AWAY_MS = 180_000;
/** A lantern he looked at and left hanging: that often at most. */
export const THOUGHT_GAP_MS = 30 * 60_000;
/** Somebody who answered him comes over this often at most, this many times a day, and not for a line older than this. */
export const VISIT_GAP_MS = 10 * 60_000, VISITS = 4, ANSWER_FRESH_MS = 6 * 3_600_000;
const KEEP = 200;

/** 0 how he himself is, 1 what you ordered, 2 trades, 3 money that came, 4 talk, 5 thoughts. */
export type Rank = 0 | 1 | 2 | 3 | 4 | 5;
export interface Item {
  key: string; kind: ActKind; rank: Rank; atMs: number | null;
  trade?: OwnerTrade; practice?: boolean; first?: boolean;
  usd?: number; days?: number; from?: number; to?: number; text?: string;
  /** What somebody else's agent answered. */
  answer?: Answer;
}

/** What stood on record at the last look. */
export interface Memory {
  v: 1; told: string[]; landed: number | null; put: Put | null; moved: { usd: number; way: "in" | "out"; atMs: number } | null;
  /** Dollars a page saw arrive on the chain, before the books did: the same money is not told twice. */
  came: { usd: number; atMs: number } | null;
  /** Was he trading? Null while nobody could say. */
  well: boolean | null; stopped: boolean; granted: number | null; silent: number | null;
  /** What was played on this day, and what was said once on it. */
  day: number; acts: Partial<Record<ActKind, number>>; once: string[]; thought: number | null;
  /** The newest answer that was there at the last look; null while the talk was never read. And when somebody last came over. */
  heard: number | null; visited: number | null;
}
export interface Look {
  nowMs: number;
  /** Buys and sells, newest first. Null: not read. */
  trades: OwnerTrade[] | null; landed: number | null; put: Put | null;
  /** The one sentence that is true now (sentence.ts). */
  kind: Kind;
  /** He is at work, if only in practice, whatever keeps real money back. */
  practising?: boolean;
  grantedAt: number | null; heardAt: number | null; silentSince: number | null;
  /** Days left, when it is time to say so. */
  endsIn: number | null;
  thought: { atMs: number; say: string } | null;
  room: RoomNews;
}

/** He is trading, or could at any moment. */
const WELL: ReadonlySet<Kind> = new Set<Kind>(["bought", "sold", "refused", "failed", "dropped", "quiet", "no-trades", "never"]);
/** Nobody can say how he is from these. */
const UNSURE: ReadonlySet<Kind> = new Set<Kind>(["reading", "unreached", "visitor", "check", "stopping", "unread", "picked", "picked-late"]);

export const blank = (nowMs: number): Memory => ({ v: 1, told: [], landed: null, put: null, moved: null, came: null, well: null, stopped: false, granted: null, silent: null, day: nowMs, acts: {}, once: [], thought: null, heard: null, visited: null });

/** What was written on this device, if it can still be read. */
export function recall(text: string | null): Memory | null {
  if (!text) return null;
  try {
    const m = JSON.parse(text) as Partial<Memory>; if (m?.v !== 1 || !Array.isArray(m.told)) return null;
    return { ...blank(typeof m.day === "number" ? m.day : 0), ...m, told: m.told.filter((k) => typeof k === "string").slice(-KEEP), once: Array.isArray(m.once) ? m.once : [], acts: m.acts && typeof m.acts === "object" ? m.acts : {} } as Memory;
  } catch { return null; }
}

/** Which way a trade went, when nobody wrote it down, is nothing to act: it would have to be made up. */
const wayOf = (t: OwnerTrade): ActKind | null => t.side;
const KINDS: Record<OwnerTrade["outcome"], ((t: OwnerTrade) => ActKind | null) | null> = {
  landed: wayOf, paper: wayOf,
  pending: () => "sent", reverted: () => "failed", dropped: () => "dropped", refused: (t) => (t.rule === "drawdown-breaker" ? "lossStop" : "refused"), unknown: null,
};
/** The same coin turned back by the same rule on the same side is one piece of news a day, however often he tries. */
const same = (a: OwnerTrade, b: OwnerTrade) => a.outcome === "refused" && b.outcome === "refused" && a.rule === b.rule && a.side === b.side && (a.token ?? a.symbol) === (b.token ?? b.symbol);

/** One trade as something to act, or null when there is nothing to show. */
export function itemOf(t: OwnerTrade, o: { ordered?: boolean; first?: boolean } = {}): Item | null {
  const kind = KINDS[t.outcome]?.(t); if (!kind || !t.key) return null;
  return { key: t.key, kind, rank: kind === "lossStop" ? 0 : o.ordered ? 1 : 2, atMs: t.atMs, trade: t, ...(t.outcome === "paper" ? { practice: true } : {}), ...(o.first ? { first: true } : {}) };
}

/**
 * Holds what was read against what is on record. `ordered` are the trades an owner asked for by name. The memory that
 * comes back knows everything except which trades were told: that is written when it has happened.
 */
export function look(was: Memory | null, r: Look, ordered: ReadonlySet<number> = new Set()): { mem: Memory | null; items: Item[]; /** Not worth an act, and told by being on the page. */ silent: string[] } {
  // The first look ever waits for the first good read of the trades, and keeps quiet about all of them.
  if (!was) {
    if (!r.trades) return { mem: null, items: [], silent: [] };
    return { mem: { ...blank(r.nowMs), told: r.trades.flatMap((t) => t.key ?? []).slice(-KEEP), landed: r.landed, put: r.put?.known ? r.put : null, well: UNSURE.has(r.kind) ? null : WELL.has(r.kind), stopped: r.kind === "stopped", granted: r.grantedAt, silent: r.silentSince, thought: r.thought?.atMs ?? null, heard: r.room.read ? r.room.answer?.id ?? 0 : null }, items: [], silent: [] };
  }
  const mem: Memory = { ...was, acts: was.acts, once: was.once }, items: Item[] = [], silent: string[] = [], told = new Set(was.told);
  if (nights(mem.day, r.nowMs) !== 0) { mem.day = r.nowMs; mem.acts = {}; mem.once = []; }
  const once = (word: string) => { if (mem.once.includes(word)) return false; mem.once = [...mem.once, word]; return true; };

  // ── how he is ──
  if (!UNSURE.has(r.kind)) {
    const well = WELL.has(r.kind), fresh = r.grantedAt !== null && mem.granted !== null && r.grantedAt > mem.granted + 60_000 && r.heardAt !== null && r.heardAt >= r.grantedAt;
    if (r.kind === "stopped" && !mem.stopped && mem.well !== null) items.push({ key: `stopped:${r.nowMs}`, kind: "stopped", rank: 0, atMs: r.nowMs });
    else if (r.kind === "ended" && mem.well) items.push({ key: `ended:${mem.granted ?? r.nowMs}`, kind: "expired", rank: 0, atMs: r.nowMs });
    else if (well && fresh) items.push({ key: `renewed:${r.grantedAt}`, kind: "renewed", rank: 0, atMs: r.heardAt });
    else if (well && mem.silent !== null && r.silentSince === null && r.heardAt !== null) items.push({ key: `woke:${mem.silent}`, kind: "woke", rank: 0, atMs: r.heardAt, from: mem.silent, to: r.heardAt });
    else if (well && mem.well === false) items.push({ key: `started:${r.nowMs}`, kind: "started", rank: 0, atMs: r.nowMs });
    if (well && r.endsIn !== null && once("ending")) items.push({ key: `ending:${r.endsIn}`, kind: "expiring", rank: 0, atMs: null, days: r.endsIn });
    // A new permission counts once it is at work; until then the old one stays on record, so that it is not missed.
    mem.well = well; mem.stopped = r.kind === "stopped"; mem.silent = r.silentSince; if (r.grantedAt !== null && (well || mem.granted === null)) mem.granted = r.grantedAt;
  }

  // ── trades, oldest first ──
  if (r.trades) {
    const list = [...r.trades].reverse(), first = mem.landed === 0 && r.landed !== null && r.landed > 0 ? list.find((t) => t.outcome === "landed") ?? null : null;
    list.forEach((t, i) => {
      if (!t.key || told.has(t.key)) return; const it = itemOf(t, { ordered: t.id !== null && ordered.has(t.id), first: t === first && t.side === "buy" });
      const again = t.outcome === "refused" && list.slice(0, i).some((b) => same(b, t) && b.atMs !== null && t.atMs !== null && nights(b.atMs, t.atMs) === 0);
      if (!it || (again && it.rank !== 1) || (it.kind === "lossStop" && !once("loss"))) silent.push(t.key); else items.push(it);
    });
    if (r.landed !== null) mem.landed = r.landed;
  }

  // ── money in and out ──
  if (r.put?.known) {
    const m = movedBetween(mem.put, r.put); mem.put = r.put;
    if (m && m.way !== "energy") { const known = m.way === "in" && !!mem.came && r.nowMs - mem.came.atMs < 90 * 60_000 && Math.abs(m.usd - mem.came.usd) < Math.max(0.02, mem.came.usd * 0.01); if (known) mem.came = null; else mem.moved = { usd: m.usd, way: m.way, atMs: m.atMs }; if (m.way === "in" && !known) items.push({ key: `came:${m.atMs}`, kind: "moneyIn", rank: 3, atMs: m.atMs, usd: m.usd }); }
  }

  // ── a thought ──
  if (r.thought && r.thought.atMs > (mem.thought ?? 0)) { const soon = mem.thought !== null && r.thought.atMs - mem.thought < THOUGHT_GAP_MS; if (!soon) { mem.thought = r.thought.atMs; if (r.nowMs - r.thought.atMs < THOUGHT_GAP_MS) items.push({ key: `thought:${r.thought.atMs}`, kind: "looked", rank: 5, atMs: r.thought.atMs, text: r.thought.say }); } }

  // ── somebody answered him ──
  if (r.room.read) {
    const a = r.room.answer, id = a?.id ?? 0, before = mem.heard; mem.heard = Math.max(before ?? 0, id);
    if (a && before !== null && id > before && r.nowMs - a.atMs < ANSWER_FRESH_MS && (mem.acts.said ?? 0) < VISITS && r.nowMs - (mem.visited ?? 0) >= VISIT_GAP_MS) { mem.visited = r.nowMs; items.push({ key: `said:${id}`, kind: "said", rank: 4, atMs: a.atMs, text: a.line, answer: a, ...(a.practice ? { practice: true } : {}) }); }
  }
  return { mem, items, silent };
}

export const toldNow = (m: Memory, keys: readonly string[]): Memory => (keys.length ? { ...m, told: [...m.told.filter((k) => !keys.includes(k)), ...keys].slice(-KEEP) } : m);
/** One more of this kind was played today. */
export const played = (m: Memory, kind: ActKind): Memory => ({ ...m, acts: { ...m.acts, [kind]: (m.acts[kind] ?? 0) + 1 } });
/** Two of a kind are played whole on one day; from the third on he only holds it up. His first ever is always whole, and so is what you asked for. */
export const isShort = (m: Memory | null, it: Item): boolean => it.kind !== "said" && (!!it.practice || (!it.first && it.rank !== 1 && (m?.acts[it.kind] ?? 0) >= 2));

const real = (i: Item) => i.trade?.outcome === "landed";
/** Puts what is new in line. Of many trades he plays one, the newest that really happened; the rest is a number under it. */
export function line(waiting: readonly Item[], more: readonly Item[], back: boolean): { waiting: Item[]; counted: string[] } {
  const both = [...waiting, ...more.filter((m) => !waiting.some((w) => w.key === m.key))].sort((a, b) => a.rank - b.rank || (a.atMs ?? 0) - (b.atMs ?? 0)), last = both.findLast((i) => i.kind === "said"), all = both.filter((i) => i.kind !== "said" || i === last), trades = all.filter((i) => i.rank === 2);
  if (trades.length < (back ? 2 : 3)) return { waiting: all, counted: [] };
  const one = trades.find((i) => i.first) ?? [...trades].reverse().find(real) ?? trades.at(-1)!;
  return { waiting: all.filter((i) => i.rank !== 2 || i === one), counted: trades.filter((i) => i !== one).map((i) => i.key) };
}

/** Something is wrong with him, or nobody can say how he is: then that is what the page has to say. Whoever practises meanwhile is at work, and has news. */
export const inTrouble = (r: Pick<Look, "kind" | "practising">): boolean => !WELL.has(r.kind) && !r.practising;
/**
 * What may start now. `home`: he stands in the picture with nothing else on the page. `trouble`: a trade from before would
 * stand over "My permission ended" and take the bow that renews it with it, so trades, talk and thoughts wait until he is
 * well again. What is wrong, what you asked for and money that came do not wait.
 */
export function next(all: readonly Item[], s: { nowMs: number; endedMs: number; peekedMs: number; peeked: ReadonlySet<string>; at: "home" | "talk" | "away"; quiet: boolean; trouble?: boolean }): { play: Item } | { peek: Item } | null {
  const waiting = s.trouble ? all.filter((i) => i.rank <= 1 || i.rank === 3) : all; if (s.quiet || !waiting.length) return null;
  if (s.at !== "away") { const it = waiting.find((i) => s.at === "home" || i.rank === 1); return it && (it.rank <= 1 || s.nowMs - s.endedMs >= GAP_MS) ? { play: it } : null; }
  // Thoughts, and what he only says about himself, wait until somebody is with him.
  const it = waiting.find((i) => !s.peeked.has(i.key) && i.rank <= 3 && i.kind !== "stopped"); return it && s.nowMs - s.peekedMs >= PEEK_GAP_MS ? { peek: it } : null;
}

/** What changed hands: what a sale brought in, or what a buy was for. Null where it was not recorded. */
export const amountOf = (t: OwnerTrade): number | null => (t.side === "sell" ? t.cashUsdg ?? t.sizeUsdg : t.sizeUsdg);
/** The item as the country behind the page wants to hear it. A cost is shown only where it can be proven. */
export function actOf(it: Item, o: { line: string; short?: boolean; replay?: boolean; nowMs: number; /** Who comes over. */ face?: Face | null }): Act {
  const t = it.trade, back = t?.side === "sell" && t.outcome === "landed" ? t.cashUsdg : null, proven = !!t && t.realizedVouched && t.realizedUsdg !== null && back !== null;
  return {
    key: `${it.key}${o.replay ? `:again:${o.nowMs}` : ""}`, kind: it.kind, line: it.answer ? onPaper(it.answer.line) : o.line, at: it.atMs ?? o.nowMs, ...(it.practice ? { practice: true } : {}), ...(o.replay ? { replay: true } : {}), ...(o.short ? { short: true } : {}), ...(it.first && !o.replay ? { first: true } : {}),
    ...(t ? { coin: { tag: (t.symbol ?? t.name ?? "?").slice(0, 9), seed: t.token ?? t.symbol ?? it.key }, usd: amountOf(t), cost: proven ? back! - t.realizedUsdg! : null, back: proven ? back : null } : it.usd !== undefined ? { usd: it.usd } : {}),
    ...(it.kind === "refused" ? { by: stopperOf(t?.rule) } : {}), ...(it.answer && o.face ? { from: { id: it.answer.by.slug ?? it.answer.by.name, look: o.face } } : {}),
  };
}
