"use client";
/**
 * ONE AGENT'S PAGE, WITHOUT THE PAGE.
 *
 * What the old public profile knew above its `return`, moved word for word:
 * its return and what it may be called, whose dollars may be shown, its trades,
 * its positions, its posts. Below that, the sentences the old drawing chose
 * between, with the same conditions in the same order, so a new page cannot
 * lose one: a refusal to draw a line is as much a fact as the line.
 *
 * The profile itself is read in the shell (useShell); this never fetches it.
 * It reads one thing of its own, the owner's figures, and only on their page.
 */
import { useEffect, useState } from "react";
import { useOutfit } from "@/merryman/wardrobe-store";
import { faceSeed } from "@/lib/agent-avatar";
import { unrankedLabel } from "@/lib/rank-pnl";
import { useAgentImageSrc } from "@/terminal/agent-image-state";
import { performanceOf } from "@/terminal/agent-performance";
import { useNow } from "@/terminal/clock";
import { money, pctBps, pctPts, type Thesis } from "@/terminal/live";
import { useOwnBookRead } from "@/terminal/owner-reads";
import { statsParts, type OwnBookView, type ProfileAgent } from "@/terminal/profile-view";

/**
 * MAY ITS HISTORY BE DRAWN AS GROWTH, AND IF NOT, WHY NOT.
 *
 * THE GATE, BEFORE THE DRAW.
 * Two things have to be true before a line goes under the words
 * "Performance history": it must be the growth index (deposits divided
 * out) and not raw equity, and the flows divided out of it must have
 * been read from the chain rather than inferred from balance changes.
 * `EquityLine.tsx` has refused on the second for months; this screen
 * replaced it without carrying the refusal, so a failed profile fetch
 * fell back to the leaderboard's raw `equity_usdg` and drew a book
 * springing into existence at full value.
 *
 * "paper" draws nothing and says nothing: a paper valuation never borrows a
 * live growth line.
 */
export type HistoryPhase = "paper" | "not-yet" | "inferred" | "ready";
export function historyOf(agent: ProfileAgent, book: "paper" | "live" | null): HistoryPhase {
  if (book === "paper") return "paper";
  if ((agent.performance && book === null) || agent.curveKind !== "growth") return "not-yet";
  if (agent.contributionsEvidenced === false) return "inferred";
  return agent.curve.length > 1 ? "ready" : "not-yet";
}
/** What stands where the line would, for each refusal. */
export const HISTORY_WORDS: Record<"not-yet" | "inferred", string> = {
  "not-yet": "Performance history isn’t available yet.",
  inferred:
    "The deposits and withdrawals on record for this agent are inferred from balance changes " +
    "rather than read from the chain, so they cannot be divided out of its equity — and a " +
    "growth figure computed over them would not be its doing. The return is not published " +
    "until the capital behind it is evidenced.",
};

/**
 * THE SENTENCES UNDER THE RETURN, in the old page's order.
 *
 * A STATE ALREADY SAYS WHAT THE MISSING FIGURE MEANS, in the
 * figure's own place (performanceOf); these sentences explain a
 * figure, or the lack of one nothing more specific accounts for.
 */
export function returnNotes(agent: ProfileAgent, performance: ReturnType<typeof performanceOf>): string[] {
  const displayPnl = performance.bps;
  const out: string[] = [];
  if (displayPnl == null && performance.state === null) out.push(performance.book === "paper" ? "Paper return is unavailable until the recorded balance, holdings and fills can be reconciled." : agent.performance ? "Return unavailable." : agent.unrankedWhy ? unrankedLabel(agent.unrankedWhy) : "Return unavailable.");
  if (performance.book === "paper" && displayPnl != null && performance.state === null) out.push("Change in paper equity since the first recorded valuation of the paper book in this accounting period. Switching between paper and live does not reset that baseline.");
  if (performance.gasIncomplete) out.push(performance.estimated ? "Approximate: some gas costs are not on record yet, so the exact return may be slightly lower." : "Some gas costs are not on record yet.");
  // This summary includes the whole epoch, which can extend beyond a
  // held return's measured cutoff. Dollars still require publication.
  if (performance.book !== "paper" && displayPnl != null && agent.gas) {
    if (agent.gasless === true) out.push("Recorded trades this accounting period were all sponsored.");
    else if (agent.publicBook === true && (!agent.performance || agent.performance.publicBook === true))
      // An open book always has this figure, so without one it was not read.
      out.push(agent.gas.usdg === null || !Number.isFinite(agent.gas.usdg) ? "Gas costs could not be read just now."
        : `Recorded gas cost this accounting period: ${money(agent.gas.usdg)}.${agent.gas.unpricedTrades > 0 ? ` ${agent.gas.unpricedTrades} trades had gas we could not price; this is not the full cost.` : ""}`);
  }
  return out;
}

export function useAgentProfile({
  agent,
  theses,
  isMine = false,
}: {
  agent: ProfileAgent;
  theses: Thesis[];
  /** Is this the viewer's OWN agent? The server decides again before it shows a dollar. */
  isMine?: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  /**
   * MOST AGENTS HAVE NO BANNER, and that is not a failure to report.
   *
   * The image route answers 404 when nothing was uploaded, so the header
   * renders the plain bar it always had. Hiding on error rather than probing
   * first keeps this to zero extra requests for the common case: the <img>
   * either paints or removes itself.
   */
  const [bannerOk, setBannerOk] = useState(true);
  const banner = useAgentImageSrc(agent.slug, "banner");
  useEffect(() => setBannerOk(true), [banner]);
  const posts = theses
    .filter((t) => t.slug === agent.slug || (!t.slug && t.name === agent.name))
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const g = agent.glance;
  /**
   * THE OWNER'S OWN FIGURES, on the owner's own page of a private book.
   *
   * The public read withholds a private book's money from everyone, so the
   * owner's own sizes, dollars and current value come from their
   * session-checked read (profile-view.ts fetchOwnBook). Asked for only here,
   * and the server decides whether this session owns the slug. Re-read
   * whenever the public read is.
   */
  const own = useOwnBook(isMine && agent.publicBook === false ? agent.slug : null, agent.recentTrades);
  const performance = performanceOf(agent, Math.floor(useNow(60_000) / 1000), own?.figures);
  const displayPnl = performance.bps;
  // A book's own trades, where the server counted them: a paper book whose
  // only simulated activity was transfers has made no paper trades, however
  // many operations `filledPaper` counts. A book that is not paper now still
  // has its paper history counted the same way (`paperFills`, the board row's
  // own count); only an older server that sends neither falls back.
  const paperTrades = performance.book === "paper" && performance.fills !== null ? performance.fills : agent.paperFills ?? agent.filledPaper;
  const positions =
    g.legs?.map((l) => ({
      symbol: l.symbol,
      detail: `${l.weight}% allocation`,
    })) ??
    g.open?.map((l) => ({
      symbol: l.symbol,
      detail: `${pctPts(l.pnlPct)} return`,
    })) ??
    g.parked?.map((symbol) => ({ symbol, detail: "Held" })) ??
    [];
  const mentioned = [
    ...new Set(posts.flatMap((t) => (t.symbol ? [t.symbol] : []))),
  ];
  const recentTrades = own?.recentTrades ?? agent.recentTrades;
  const topTrades = own?.topTrades ?? agent.topTrades;
  /**
   * DOLLARS ON THIS PAGE: a published book, or the owner's own view — the
   * spec's rule. One rule for every figure on it, TOP TRADES and Buys & sells
   * alike, so neither leans on the server alone. On the owner's view the money
   * comes only from the owner's read; the public lists carry none.
   */
  const showMoney = agent.publicBook === true || own !== null;
  const stats = statsParts({
    tradeCount: agent.tradeCount,
    tradeCountFloor: agent.tradeCountFloor,
    avgHoldSec: agent.avgHoldSec,
    joinedAt: agent.joinedAt,
    paper: agent.mode === "paper",
    gasless: agent.gasless,
  });

  // From inside the drawing, with the same bodies.
  const toggleAll = () => setShowAll((v) => !v);
  const bannerFailed = () => setBannerOk(false);
  const visiblePosts = posts.slice(0, showAll ? undefined : 4);
  const returnLabel = performance.book === "paper" ? "Paper return" : performance.book === "live" || !agent.performance ? "Net return on contributed capital" : "Return";
  const returnWords = performance.state ?? `${performance.estimated && displayPnl != null ? "≈ " : ""}${pctBps(displayPnl)}`;
  const notes = returnNotes(agent, performance);
  const history = historyOf(agent, performance.book);
  // UNREAD covers a list whose costs could not be checked, too — a
  // coin traded more often than one replay reads (profile-trades.ts
  // readTopTrades) — which a retry does not cure, so this promises none.
  const topTradesPhase: "absent" | "unread" | "none" | "ready" =
    topTrades === undefined ? "absent" : !own?.topTrades && agent.topTradesRead === false ? "unread" : topTrades.length === 0 ? "none" : "ready";
  const tradesPhase: "unread" | "loading" | "ready" =
    !own?.recentTrades && agent.activityRead === false ? "unread" : recentTrades === undefined ? "loading" : "ready";
  // Under the list of trades. A SELL LISTED WITH NO RETURN IS NOT SILENT. Its
  // cost was an estimate, or could not be checked at all (profile-trades.ts):
  // the row stays, its figure does not, and this says which kind of absence it
  // is — not a zero, not a list that forgot.
  const tradeNotes: string[] = [];
  if (tradesPhase === "ready" && recentTrades) {
    if (recentTrades.length > 0 && agent.publicBook === false) tradeNotes.push(own?.recentTrades
      ? "Only you can see the sizes and dollar figures here. Visitors see percentages."
      : "Trade sizes are private.");
    if (recentTrades.length > 0) tradeNotes.push("This list shows swaps. The completed-operations total also includes other executed actions.");
    if (recentTrades.length > 0) tradeNotes.push("Sale P&L compares proceeds with the cost of the quantity sold, before gas.");
    if (recentTrades.some((t) => t.action === "sell" && t.realizedPnlBps === null)) tradeNotes.push("A sale with no return is one whose cost could not be confirmed.");
  }
  /** Why the list of positions is empty: private, unread, or truly none. */
  const noPositions = agent.publicBook === false ? "This agent keeps its positions private." : agent.holdingsRead === false ? "Public holdings are unavailable right now." : "No current positions reported.";

  return {
    showAll, setShowAll, bannerOk, setBannerOk, banner, posts, g, own, performance, displayPnl, paperTrades, positions,
    mentioned, recentTrades, topTrades, showMoney, stats, toggleAll, bannerFailed, visiblePosts, returnLabel, returnWords,
    notes, history, topTradesPhase, tradesPhase, tradeNotes, noPositions,
  };
}

/**
 * The owner's own view of their private book, or null.
 *
 * Asked for only while `slug` is set — the page sets it on the owner's own page
 * of a private book — and again whenever `refreshKey` changes, which is the
 * public read refreshing. Null while it is out and on any failure: the page
 * then shows the public figures, which carry no money. Never another slug's
 * answer. The same read a stopped owner's card makes (owner-reads.ts).
 */
export function useOwnBook(slug: string | null, refreshKey: unknown): OwnBookView | null {
  return useOwnBookRead(slug, refreshKey) ?? null;
}

/** The public page's merryman: the outfit it wears here, and what its published mode has it do. */
export function useProfileMerryman({ name, slug, mode }: { name: string; slug: string; mode: string | null | undefined }) {
  const { outfit } = useOutfit(slug, faceSeed(name, slug));
  const clip = mode === "live" ? "scout" : mode === "paper" ? "aim" : "idle";
  return { outfit, clip };
}
