"use client";
/**
 * HOW IS MY MERRYMAN DOING, WITHOUT THE HERO — the old Home above its
 * `return`, moved word for word: his worth in its parts, the day's change, his
 * mood, his look and his name.
 *
 * `shows` is the choice the old drawing made, in the same order: "agent",
 * "stopped", "checking" (invite nobody yet), "waiting" (an owner whose numbers
 * have not landed is not a newcomer), "none".
 */
import { usdParts } from "@/lib/format";
import { moodOf, type MoodInput } from "@/merryman/mood";
import { DRAFT, useOutfit } from "@/merryman/wardrobe-store";
import { useGroupChatSupported } from "@/terminal/groupchat";
import type { LiveMine } from "@/terminal/live";
import type { StoppedOwner } from "@/terminal/owner-state";
import { pausedRecovery } from "@/terminal/recovery-view";

export function useHome({
  mine,
  stopped = null,
  hasAgent,
  phase,
  checking = false,
  onResign,
}: {
  mine: LiveMine | null;
  /** THIS OWNER'S AGENT, STOPPED: no live grant, but the session's own feed still names it (owner-state.ts). */
  stopped?: StoppedOwner | null;
  /** Has the SERVER said this owner has an agent? Not `!!mine`, which is null while the account loads. */
  hasAgent: boolean;
  /** What the shell knows before `mine` exists: still reading, failed, signed out. */
  phase?: Exclude<MoodInput["phase"], "agent">;
  /** A read that tells a stopped agent from none has not answered: invite nobody yet. */
  checking?: boolean;
  /** The renewal, when his bubble says the pass is running out. */
  onResign?: () => void;
}) {
  // The phone's way into the group chat. Hidden only on an install that said
  // it has no room (self-hosted answers 404), never merely while unknown.
  const room = useGroupChatSupported();
  const eq = mine?.equity ?? null;
  const recovery = pausedRecovery(mine?.recovery);
  const chg = recovery ? null : mine?.chg24 ?? null;
  // WAS `money(eq).replace("$", "").split(".")`, and both halves of that were
  // English-shaped. The symbol is a SUFFIX in Spanish, Vietnamese, Russian and
  // Indonesian so the replace missed it, and the decimal mark is a COMMA in
  // most of the shipped languages so the split returned the whole figure as
  // `whole` and nothing as `frac` — a balance with its cents silently dropped
  // and a stray symbol left in front of it.
  const { lead, fraction, trail } = usdParts(eq);
  const mood = moodOf(
    mine
      ? { phase: "agent", autonomy: mine.autonomy, recovery: recovery !== null }
      : stopped ? { phase: "stopped" }
      : { phase: checking ? "loading" : phase ?? (hasAgent ? "loading" : "no-agent") },
  );
  // HIS LOOK: the owner's own choice for their agent, or the one being dressed
  // before an agent exists. Seeded on the slug otherwise, like every other
  // merryman on the board.
  // A stopped agent keeps his own look: the slug is still his.
  const ownSlug = mine?.slug ?? stopped?.slug ?? null;
  const outfitId = ownSlug ?? DRAFT;
  const { outfit } = useOutfit(outfitId, ownSlug ?? mine?.name ?? DRAFT);
  const name = mine?.name ?? stopped?.name ?? "Your merryman";
  const renew = mine && (mine.autonomy.rule === "expired" || mine.autonomy.expiresSoon) && !recovery && onResign;
  const shows = mine ? ("agent" as const) : stopped ? ("stopped" as const) : checking ? ("checking" as const) : hasAgent ? ("waiting" as const) : ("none" as const);

  return { shows, room, eq, recovery, chg, lead, fraction, trail, mood, ownSlug, outfitId, outfit, name, renew };
}
