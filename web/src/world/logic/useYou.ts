"use client";
/**
 * THE OWNER'S OWN PAGE, WITHOUT THE PAGE — the old Me screen above its
 * `return`, moved word for word.
 *
 * PHASES, asked in this order: "stopped" (this owner's agent, stopped),
 * "fetching" (there is an agent and its book has not landed), "checking" (the
 * read that tells a stopped agent from none has not answered: invite nobody
 * yet), "none" (no agent at all), "ready".
 */
import { wordOf } from "@/merryman/mood";
import { useOutfit } from "@/merryman/wardrobe-store";
import { dailyChange, spentToday } from "@/terminal/account";
import { useConnectAssistantOffered } from "@/terminal/assistant-connect";
import type { LiveMine } from "@/terminal/live";
import type { StoppedOwner } from "@/terminal/owner-state";
import { pausedRecovery } from "@/terminal/recovery-view";

export function useYou({
  mine,
  stoppedAgent = null,
  hasAgent = false,
  checking = false,
}: {
  mine: LiveMine | null;
  /** This owner's agent, stopped (owner-state.ts): said, with his own value and the way back. */
  stoppedAgent?: StoppedOwner | null;
  /** Has the server said an agent exists? `mine` is null while it loads too. */
  hasAgent?: boolean;
  /** A read that tells a stopped agent from none has not answered: invite nobody yet. */
  checking?: boolean;
}) {
  // Before the early return: a hook may not be skipped on some renders.
  const assistants = useConnectAssistantOffered();
  const { outfit } = useOutfit(mine?.slug ?? null, mine?.slug ?? mine?.name ?? "draft");
  // A STOPPED AGENT IS NOT "YOUR MERRYMAN LIVES HERE". His name, record and
  // profile are all still his; the page says he is stopped and how to start him.
  if (!mine && stoppedAgent) return { phase: "stopped" as const, assistants, outfit, stoppedAgent };
  // With no agent, the shell sends a "deposit" to /create (App openScreen),
  // so this button now leads somewhere instead of back to this same page.
  // An owner whose book has not loaded is not offered creation: the account
  // card above says what is loading or failed. Only with no agent at all does
  // this become the invitation — and it goes to /create, not to Add money.
  if (!mine) return { phase: hasAgent ? ("fetching" as const) : checking ? ("checking" as const) : ("none" as const), assistants, outfit };
  const word = wordOf(mine.autonomy?.state, { recovery: pausedRecovery(mine.recovery) !== null, expired: mine.autonomy?.rule === "expired", needsOwner: mine.autonomy?.needsOwnerAction });
  const owner = mine.owner ?? "You";
  const ownerLabel =
    owner.startsWith("0x") && owner.length > 16
      ? `${owner.slice(0, 6)}…${owner.slice(-4)}`
      : owner;
  const spent = spentToday(mine, Date.now());
  const change = dailyChange(mine);
  const recovery = pausedRecovery(mine.recovery);
  return { phase: "ready" as const, assistants, outfit, mine, word, owner, ownerLabel, spent, change, recovery };
}
