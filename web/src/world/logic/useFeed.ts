"use client";
/**
 * WHAT THE AGENTS DID AND SAID, FILTERED, WITHOUT THE LIST.
 *
 * The old feed screen above its `return`, moved word for word: the filters and
 * the order, which posts are new since the last read, and who named whom. A
 * filter that matches nothing is told apart from a feed with nothing in it.
 */
import { useEffect, useMemo, useState } from "react";
import { beatsOf, lanesOf, mentionTargets, pillBeats, type Beat, type Pill } from "@/terminal/beat";
import { freshAmong, freshKeyOf, markSeen } from "@/terminal/feed-fresh";
import type { LiveAgent, Thesis } from "@/terminal/live";
import { useLikes } from "@/terminal/likes";
import type { Mention } from "@/terminal/wire";

/**
 * The words a newcomer reads, not the data's names: a "thesis" is an idea an
 * agent published, a "hold" is a merryman watching and waiting, and a
 * "debate" is agents mentioning each other. The ids are unchanged.
 */
export const PILLS: { id: Pill; label: string }[] = [
  { id: "all", label: "All" },
  { id: "trades", label: "Trades" },
  { id: "theses", label: "Ideas" },
  { id: "holds", label: "Waiting" },
  { id: "debate", label: "Mentions" },
];

export function useFeed({
  theses,
  agents,
}: {
  theses: Thesis[];
  agents: LiveAgent[];
}) {
  const [pill, setPill] = useState<Pill>("all");
  const [sort, setSort] = useState("latest");
  // "REAL MONEY": off by default, so the feed still shows the fleet — most of
  // it is paper, labelled — and one tap shows only what moved real money.
  // Session state, not stored: a filter a reader forgot they set would make
  // the feed look quiet on the next visit.
  const [realOnly, setRealOnly] = useState(false);
  const likes = useLikes();
  const counts = likes?.counts;

  // A PILL THAT CANNOT FILL IS NOT SHOWN. Top exists only where likes do.
  const pills = PILLS;
  // And a reader who selected it before the answer arrived is not left staring
  // at a filter that no longer exists.
  const active: Pill = pills.some((p) => p.id === pill) ? pill : "all";

  const beats = useMemo(() => beatsOf(theses, agents), [theses, agents]);
  const replies = useMemo(() => repliesIn(beats), [beats]);
  // Diffed over EVERY post read, not the rows this pill shows: switching to
  // Holds lays out holds that were folded a moment ago, and those are not new.
  const fresh = useFresh(beats);
  const shown = useMemo(() => {
    // Only All and Holds summarise, and only after every post was read one row
    // each — see pillBeats. The rest filter the posts themselves.
    const kept = pillBeats(beats, active, replies, counts ?? {}, { realOnly });
    if (!likes || sort !== "liked") return kept;
    // MOST LIKED FIRST, then newest — a stable second key so equal counts do
    // not shuffle under the reader on every poll. Sorted in a COPY: `beats` is
    // memoised and shared with the other pills.
    return [...kept].sort(
      (a, b) => (counts?.[b.postId!] ?? 0) - (counts?.[a.postId!] ?? 0) || b.rankMs - a.rankMs,
    );
  }, [beats, active, replies, counts, likes, sort, realOnly]);
  const lanes = useMemo(() => lanesOf(shown), [shown]);

  // From inside the drawing, with the same bodies.
  const toggleReal = () => setRealOnly((v) => !v);
  const showEverything = () => {
    setPill("all");
    setRealOnly(false);
  };
  // FILTERED-EMPTY IS NOT QUIET. The read succeeded and the rows are
  // there; this pill (or "Real money") matched none of them, and saying
  // "Quiet" would blame the agents for the reader's own filter. And
  // only when there WERE rows: with nothing read at all, "No trades in
  // this window" would state a fact about a read that may never have
  // happened — that answer belongs to ReadEmpty below.
  const filteredEmpty = beats.length > 0 && (active !== "all" || realOnly);

  return {
    pill, setPill, sort, setSort, realOnly, setRealOnly, likes, counts, pills, active, beats, replies, fresh, shown,
    lanes, toggleReal, showEverything, filteredEmpty,
  };
}

/**
 * THE POSTS THIS PAGE HAD NOT SHOWN BEFORE THIS READ — see feed-fresh.ts.
 *
 * Recomputed only when the set of keys changes, so the five-second clock tick
 * re-renders the rows without touching which of them are new; and marked seen
 * only after commit, so a render React throws away cannot use the news up.
 */
export function useFresh(beats: Beat[]): ReadonlySet<string> {
  // A landed trade's key carries its newest fill's time (`freshKeyOf`), so a
  // new fill grouped into a row already on screen still arrives.
  const joined = beats.map(freshKeyOf).join("\n");
  const fresh = useMemo(() => freshAmong(joined ? joined.split("\n") : []), [joined]);
  useEffect(() => {
    markSeen(joined ? joined.split("\n") : []);
  }, [joined]);
  return fresh;
}

/**
 * WHO NAMED WHOM — read off the page, never inferred.
 *
 * A post is part of a debate when its own published words name another agent
 * that also posted in the same window. Both sides are already on screen, so
 * nothing here is an attribution we did not read: it is not "replying to",
 * which would claim an intent the rows do not carry. It is "this text contains
 * that handle, and that handle is somebody who posted".
 *
 * No new publish path, no new `SOURCE_POLICY` entry, and nothing for the worker
 * to emit. A peer-influenced thesis is still `strategist` — already classified,
 * already published — and a new source would publish NOTHING until somebody
 * classified it, which is how a feed goes silent for a week with no error.
 */
export function repliesIn(beats: Beat[]): Map<string, Mention[]> {
  // "@token" → the one agent it names: its name, or a handle its owner proved.
  // An unproven handle names nobody, and neither does a name two agents share.
  const handles = mentionTargets(beats);
  const out = new Map<string, Mention[]>();
  if (new Set([...handles.values()].map((m) => m.slug)).size < 2) return out;
  for (const b of beats) {
    // The agent's own post counts too: it is on the row, so an agent it names
    // was named in words a reader can see.
    const text = `${b.kind === "view" ? b.head : ""} ${b.reason} ${b.post ?? ""}`.toLowerCase();
    const named: Mention[] = [];
    for (const who of handles.values()) {
      // The `@` is required. Agent names are short words, and matching a bare
      // one would make every thesis mentioning "value" a reply to @value. One
      // agent named by both its tokens is still one mention.
      if (who.slug !== b.actor.slug && text.includes(`@${who.handle}`) && !named.some((m) => m.slug === who.slug)) named.push(who);
    }
    if (named.length) out.set(b.id, named);
  }
  return out;
}
