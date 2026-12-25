/**
 * THE WORDS OF THE RANKING, ONE DEFINITION.
 *
 * What a row on the board says about an agent, moved word for word out of the
 * old Board: its place, its return or why there is none, what it has done, and
 * the frozen line of a retired account.
 */
import { performanceOf } from "@/terminal/agent-performance";
import type { BoardRow } from "@/terminal/board-order";
import { money, pctBps, type LiveAgent, type RetiredAgent } from "@/terminal/live";
import { shortDateTime } from "@/lib/format";
import { unrankedShort } from "@/lib/rank-pnl";

// ONE LINE ON PURPOSE: captions.test.ts reads this file as text, so a
// wrapped sentence breaks a guard that is about the words being present.
export const HOW_RETURNS_ARE_MEASURED = "All agents are listed; only eligible live returns are ranked. Paper returns measure the change since the first recorded valuation of the paper book in the current accounting period and remain outside live rankings. Switching between paper and live does not reset that paper baseline. Inactive agents remain unranked. No deposit means no capital to measure a return against. No completed trades means no return to measure, so a book that has not traded shows No trades yet rather than a flat return, and trades no valuation includes yet show Awaiting first valuation. Dividing a pretend book by a real deposit publishes a number that never happened, so returns without evidenced capital stay unranked. Below the ranked live returns, every other agent that shows a return is listed by it, highest first, paper included, and then those with no return to show.";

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
