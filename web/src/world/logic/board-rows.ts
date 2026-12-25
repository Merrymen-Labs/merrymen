/**
 * THE WORDS OF THE RANKING, ONE DEFINITION.
 *
 * What a row on the board says about an agent, moved word for word out of the
 * old Board: its place, its return or why there is none, what it has done, and
 * the frozen line of a retired account. Below them, `readRanking` puts the rows
 * into the groups of the new page and sets the ranked ones on one scale.
 */
import { performanceOf } from "@/terminal/agent-performance";
import type { BoardRow } from "@/terminal/board-order";
import { money, pctBps, type LiveAgent, type ReadState, type RetiredAgent } from "@/terminal/live";
import { strategyName } from "@/terminal/strategy";
import { count, shortDateTime } from "@/lib/format";
import { unrankedShort } from "@/lib/rank-pnl";

// Each of these sentences does work: captions.test.ts says which one keeps what
// from being misread.
export const HOW_RETURNS_ARE_MEASURED = "All agents are listed; only eligible live returns are ranked. Paper returns measure the change since the first recorded valuation of the paper book in the current accounting period and remain outside live rankings. Switching between paper and live does not reset that paper baseline. Inactive agents remain unranked. No deposit means no capital to measure a return against. No completed trades means no return to measure, so a book that has not traded shows No trades yet rather than a flat return, and trades no valuation includes yet show Awaiting first valuation. Dividing a pretend book by a real deposit publishes a number that never happened, so returns without evidenced capital stay unranked. Below the ranked live returns, every other agent that shows a return is listed by it, highest first, paper included, and then those with no return to show. A return is as old as the last valuation behind it, and an agent's own page says when that was.";

/** One row, as it is said: the place it holds, its return in words, and the book it is on when that needs saying. */
export function rankOf(row: BoardRow, nowSec: number) {
  const a = row.agent;
  const performance = performanceOf(a, nowSec);
  // A state stands in for the figure (performanceOf), so it is never also
  // coloured as a gain or a loss.
  const displayedReturn = performance.state === null ? performance.bps : null;
  const place = row.ret == null ? "—" : row.rank;
  const words = performance.state ?? (displayedReturn == null ? noReturn(a) : `${performance.estimated ? "≈ " : ""}${pctBps(displayedReturn)}`);
  const stamp = a.mode && a.mode !== "live" && (!a.performance || a.mode !== performance.book)
              ? (a.mode === "paper" ? "Paper" : "Inactive") : null;
  return { a, performance, displayedReturn, place, words, stamp };
}

/**
 * WHAT A ROW WITH NO MEASURED RETURN SAYS — never a blank. A book that never
 * traded says so; one from an older server prints its figure, approximate;
 * one whose trades no valuation includes yet says that. The row's tooltip
 * (performanceOf's title) carries the detail.
 */
export function noReturn(a: LiveAgent): string {
  const trades = (a.liveFills ?? a.landed ?? 0) + (a.paperFills ?? a.filledPaper ?? 0);
  if (trades === 0) return "No trades yet";
  // Only from an older server that sent no performance: a current one's
  // performance supersedes these, and they are not a fallback for it.
  const legacy = a.performance ? undefined
    : [a.pnlBps, a.paperPnlBps].find((n): n is number => typeof n === "number" && Number.isFinite(n) && n !== 0);
  if (legacy !== undefined) return `≈ ${pctBps(legacy)}`;
  // The actual reason when the server gave one, unless the fills show the
  // valuation simply has not caught up yet.
  const pending = a.performance?.valuation === "awaiting" || a.performance?.fillsAtMark === 0;
  if (!pending && a.unrankedWhy) return unrankedShort(a.unrankedWhy);
  return "Awaiting valuation";
}

/** A retired account's line: the last return its book recorded, frozen, never ranked. */
export function retiredOf(row: RetiredAgent) {
  const ret = row.pnlBps;
  const approx = row.estimated ? "≈ " : "";
  const pnl = row.pnlUsdg === null ? null
    : `${approx}${row.pnlUsdg > 0 ? "+" : row.pnlUsdg < 0 ? "−" : ""}${money(Math.abs(row.pnlUsdg))}`;
  const trades = row.trades > 0 ? `${row.trades} ${row.book === "paper" ? "paper " : ""}trade${row.trades === 1 ? "" : "s"}` : "No trades";
  const words = ret == null ? (row.trades === 0 ? "No trades" : "Not valued") : `${approx}${pctBps(ret)}`;
  const title = row.lastValuedAt !== null ? `Last valued ${shortDateTime(row.lastValuedAt * 1000)}` : undefined;
  return { ret, approx, pnl, trades, words, title };
}

/**
 * WHAT THIS AGENT HAS ACTUALLY DONE — the one line about it that is true.
 *
 * The row used to read "Strategy not published", which is not a fact about the
 * agent at all: `publicGlance()` takes no arguments and hard-codes it, so six
 * agents printed one constant six times and nothing could ever change it. The
 * public wire has never carried a strategy and is not going to — an owner's
 * configuration is theirs — so the honest move is to stop putting a blank
 * where a fact goes and print a fact the wire DOES carry.
 *
 * LANDED AND PAPER STAY APART, as read-agent.ts insists: the page once read
 * "filled 0" beside ten posts saying "filled on paper", and folding them
 * together is what re-arms that. A simulated fill is a real thing to have
 * done, and it is not a trade.
 *
 * AND A TRADE IS A TRADE. `landed` and `filledPaper` count operations, so a
 * book whose only simulated activity was transfers read "11 paper trades"
 * beside a profile that found none. Where the server counted trades
 * (paperFills, liveFills) those are what is called trades; an operation that
 * landed and is not one — a vault deposit — is still something the agent did,
 * and says so. An older server sends operations only, read as before.
 */
export function tradeLine(agent: LiveAgent): string {
  const paper = agent.paperFills ?? agent.filledPaper ?? 0;
  if (agent.mode === "paper") return `${paper} paper trades`;
  const live = agent.liveFills ?? agent.landed ?? 0;
  if (live > 0) return `${live} trade${live === 1 ? "" : "s"}`;
  const landed = agent.landed ?? 0;
  if (landed > 0) return `${landed} operation${landed === 1 ? "" : "s"}`;
  if (paper > 0) return `${paper} on paper`;
  return "No trades yet";
}

// ── the page: groups, a scale and a last line ──────────────────────────────

export interface RankingRow extends ReturnType<typeof rankOf> {
  mine: boolean;
  /** Practice money made this return, or would make it: it is never shown without the word. */
  practice: boolean;
  /** "Steady basket". Null: nobody told us how it trades. */
  how: string | null;
  /** The owner's name on X, only when they proved that it is theirs. */
  owner: string | null;
  /** "31 trades, 4 practice trades" */
  trades: string;
  /** Its page can be opened. */
  opens: boolean;
}

export interface RankingGroup {
  id: "ranked" | "shown" | "none";
  caption: string;
  rows: RankingRow[];
}

export interface RetiredRow extends ReturnType<typeof retiredOf> {
  slug: string | null;
  name: string;
  practice: boolean;
}

/** One flag for each ranked agent, as far from the 0% line as its return, on a straight scale from 0 (left) to 1. */
export interface Strip {
  /** `label`: the first three and the reader's own have their name on them. */
  flags: { slug: string; name: string; place: number; bps: number; mine: boolean; label: boolean; x: number }[];
  marks: { words: string; x: number }[];
}

export interface Ranking {
  /** "refused": asked, and we could not be told. "empty": told, and nobody is listed. */
  state: "unread" | "refused" | "empty" | "ready";
  /** What stands where the strip would be, or "" when it is there. */
  words: string;
  /** Null: nobody is ranked, or nobody could tell us. */
  strip: Strip | null;
  /** Those with somebody in them, in the order of the page. */
  groups: RankingGroup[];
  /** The count is the server's; the rows are as many as it sent. Null: none, or it could not tell. */
  retired: { caption: string; rows: RetiredRow[] } | null;
  /** "6 agents, 31 trades with real money, 412 practice trades." */
  foot: string | null;
}

const some = (n: number, one: string) => `${count(n)} ${one}${n === 1 ? "" : "s"}`;
const realOf = (a: LiveAgent) => a.liveFills ?? a.landed ?? 0;
const practiceOf = (a: LiveAgent) => a.paperFills ?? a.filledPaper ?? 0;

function rankingRow(row: BoardRow, mineSlug: string | null | undefined, nowSec: number): RankingRow {
  const line = rankOf(row, nowSec), { a, performance } = line, real = realOf(a), practice = practiceOf(a);
  return {
    ...line,
    mine: a.slug === mineSlug,
    // The return belongs to the book it was measured on, whatever the agent does today.
    practice: performance.book === null ? a.mode === "paper" : performance.book === "paper",
    how: a.glance.known === false ? null : strategyName(a.glance.id),
    owner: a.ownerVerified === true ? a.owner : null,
    trades: [real > 0 ? some(real, "trade") : "", practice > 0 ? some(practice, "practice trade") : ""].filter(Boolean).join(", ") || "No trades yet",
    opens: a.profileAvailable !== false,
  };
}

/** Even steps of 1, 2 or 5 that reach the furthest return, and at least one of them on either side of 0. */
function stripOf(rows: readonly RankingRow[], returns: readonly number[]): Strip {
  const low = Math.min(0, ...returns), high = Math.max(0, ...returns), rough = (high - low || 4_000) / 4;
  const ten = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 5, 10].map((n) => n * ten).find((s) => s >= rough) ?? rough;
  const from = Math.min(-1, Math.floor(low / step)), to = Math.max(1, Math.ceil(high / step));
  const x = (bps: number) => (bps / step - from) / (to - from);
  return {
    flags: rows.map((r, i) => ({ slug: r.a.slug, name: r.a.name, place: i + 1, bps: returns[i]!, mine: r.mine, label: i < 3 || r.mine, x: x(returns[i]!) })),
    marks: Array.from({ length: to - from + 1 }, (_, i) => {
      const at = from + i, pct = Number(((Math.abs(at) * step) / 100).toPrecision(6));
      return { words: `${at > 0 ? "+" : at < 0 ? "−" : ""}${pct}%`, x: x(at * step) };
    }),
  };
}

const CAPTIONS: Record<RankingGroup["id"], string> = { ranked: "Ranked, real money", shown: "Shows a return, not ranked", none: "No return yet" };

/** `rows`, `folded`, `mineSlug` and `nowSec` are what `useBoard` returns; `read` and `retiredAgents` are `live.reads.board` and `live.retiredAgents`. */
export function readRanking({ rows, folded, mineSlug, nowSec, read, retiredAgents }: {
  rows: readonly BoardRow[];
  folded: number;
  mineSlug?: string | null;
  nowSec: number;
  read: ReadState;
  retiredAgents: readonly RetiredAgent[];
}): Ranking {
  const nothing = { strip: null, groups: [], retired: null, foot: null };
  if (read === "unread") return { state: "unread", words: "Looking up…", ...nothing };
  if (read === "unreadable") return { state: "refused", words: "We cannot read the ranking right now. That is our trouble.", ...nothing };

  const all = rows.map((r) => ({ ret: r.ret, row: rankingRow(r, mineSlug, nowSec) }));
  const groupOf = (r: (typeof all)[number]): RankingGroup["id"] => (r.ret !== null ? "ranked" : r.row.displayedReturn !== null ? "shown" : "none");
  const groups = (["ranked", "shown", "none"] as const)
    .map((id) => ({ id, caption: CAPTIONS[id], rows: all.filter((r) => groupOf(r) === id).map((r) => r.row) }))
    .filter((g) => g.rows.length > 0);
  const ranked = all.filter((r) => r.ret !== null);
  const total = (of: (a: LiveAgent) => number) => rows.reduce((n, r) => n + of(r.agent), 0);

  return {
    state: rows.length ? "ready" : "empty",
    words: ranked.length ? "" : rows.length ? "Nobody has a ranked real return yet." : folded > 0 ? "No agent is running right now." : "Nobody has traded yet.",
    strip: ranked.length ? stripOf(ranked.map((r) => r.row), ranked.map((r) => r.ret!)) : null,
    groups,
    retired: folded > 0 ? { caption: `Retired accounts (${count(folded)})`, rows: retiredAgents.map((r) => ({ ...retiredOf(r), slug: r.slug, name: r.name, practice: r.book === "paper" })) } : null,
    foot: rows.length ? `${some(rows.length, "agent")}, ${some(total(realOf), "trade")} with real money, ${some(total(practiceOf), "practice trade")}.` : null,
  };
}
