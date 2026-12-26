"use client";

import { useState } from "react";
import { ENERGY } from "@merrymen/core";
import { count } from "@/lib/format";
import { meterBar, type EnergyRemedies, type EnergyView } from "@/terminal/energy-view";

/**
 * THE AGENT'S ENERGY, ON THE DESK — drawn from the worker's own report.
 *
 * WHY IT IS NOT THE NOTICE SLOT. The worker also writes one dated warn event
 * the first time a day's allowance runs out, and that is what iOS and Android
 * show. But a standing condition cannot be carried by a log line: the event
 * ages out of the feed's forty-row window, and a newer warn covers it. So the
 * desk renders the CONDITION from AgentStatus.energy (the agents row), true on
 * first paint, and the screen drops the same sentence from the notice slot
 * while this says it (Agent.tsx, ENERGY_NOTICE_PREFIX).
 *
 * THREE VOLUMES, because they are three different amounts of news:
 *   - low and not yet spent: one quiet line. Most agents without $MERRYMEN
 *     sit here permanently; it must never hide anything more important.
 *   - unread: the same quiet line, saying it is OUR read that failed — never
 *     that they hold nothing.
 *   - spent: the full panel, with every remedy and "or change nothing".
 *
 * WHAT IT MUST NEVER SAY. Nothing about the token's price, where it is going,
 * or returns: $MERRYMEN here is capacity and nothing else (token.ts STANCE).
 * No fee or tax percentage either — the token's own tax is set by its owner
 * and can change without a line of our code changing.
 *
 * THE ADDRESS IS PRINTED IN FULL, next to a copy button — never shortened,
 * never retyped by the model. One wrong character and the tokens are gone.
 * And it is offered only when tokens sent there would count (energyRemedies).
 *
 * "ASK ME" ONLY FILLS THE COMPOSER. It puts a request in the owner's own box
 * and sends nothing: the agent then proposes `get-energy`, the owner reads the
 * card with the amount on it, and only their click places anything.
 *
 * Moved word for word out of terminal/EnergyNote.tsx, which now draws from this
 * hook. See README.md, "Money, permission, stop".
 */
export function useEnergyNote({ view, remedies, account }: {
  view: EnergyView;
  remedies: EnergyRemedies;
  /** The agent's account, in full — grant.smartAccount. */
  account: string | null;
}) {
  const [copy, setCopy] = useState<"idle" | "copied" | "error">("idle");
  const full = count(ENERGY.fullTokens);
  /** Today's order of checks: nothing true to say; our read failed; low; and spent, which outranks both. */
  const phase: "none" | "unread" | "low" | "spent" = view.kind === "none" ? "none" : view.spent ? "spent" : view.kind;
  const reviews = view.kind === "low" ? view.reviews : null;
  const entries = view.kind === "low" ? view.entries : null;
  const used = [
    reviews ? `${count(reviews.used)} of ${count(reviews.allowed)} AI reviews` : null,
    entries ? `${count(entries.used)} of ${count(entries.allowed)} new trades` : null,
  ].filter(Boolean);
  const bars = [
    { label: "AI reviews used today", bar: meterBar(reviews) },
    { label: "New trades used today", bar: meterBar(entries) },
  ].filter((b) => b.bar !== null);
  const copyAddress = async () => {
    if (!account) return;
    try {
      await navigator.clipboard.writeText(account);
      setCopy("copied");
    } catch {
      setCopy("error");
    }
  };

  /**
   * What helps. "send": $MERRYMEN sent to the account counts, so the address may
   * be shown, and `remedies.usdg` says what else there is. "not-mainnet": the
   * address must not be shown at all. "own-wallet": keep it in one's own wallet.
   */
  const route: "send" | "not-mainnet" | "own-wallet" =
    remedies.sendToAgent && account ? "send" : remedies.usdg === "not-mainnet" ? "not-mainnet" : "own-wallet";

  return { phase, full, used, bars, copy, copyAddress, route };
}
