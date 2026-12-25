"use client";

/**
 * YOUR AGENT'S TELEGRAM AND ITS NEXT STEP, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old strip on Home: which step the owner is on,
 * and the reads that move it on by themselves.
 *
 * ── WHY IT FETCHES ITS OWN DATA ──────────────────────────────────────────
 *
 * `SetupChecklist` — the existing quiet status strip — does the same, and it
 * keeps `Home` a pure presentational component fed by the shell. Threading two
 * more request shapes through `App` to reach one card would spread knowledge
 * of Telegram across three files to save a request the screen makes once.
 *
 * NEITHER FETCH IS ALLOWED TO BREAK THE SCREEN. A failure leaves the row
 * unread, which renders as "checking…" and never as "not connected" — the
 * distinction the settings screen currently gets wrong, and the reason
 * `agent-status.ts` exists.
 *
 * ── AND WHY NEW VISITORS NEVER SEE IT ────────────────────────────────────
 *
 * `hasAgent` comes from the server's `exists`. Somebody who has not created an
 * agent has no bot to connect and no strategy to run, and a status card about
 * an agent that does not exist is noise on the one screen that should be
 * telling them to make one — which Home already does, in its own empty state.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { heldNotice, telegramRow, trencherRow, type AgentDown } from "@/terminal/agent-status";
import type { TelegramStatus } from "@/app/api/telegram/route";
import type { FleetRecoveryView } from "../../../../worker/src/fleet-recovery";
import { pausedRecovery, recoveryTelegram } from "@/terminal/recovery-view";

interface SettingsShape {
  /** Hosted: the signed-in tenant the values were read for. Null self-hosted. */
  owner?: string | null;
  values?: { strategy?: string | null; trencherLiveEnabled?: boolean | null; assetMode?: string | null };
}

/** How often Home re-reads Telegram while a step is waiting on the agent or on Telegram. */
const TG_POLL_MS = 4000;
/** And for how long, so a tab left open does not poll forever. */
const TG_POLL_FOR_MS = 15 * 60_000;

/**
 * The same username rule as Settings and TelegramCreateBot. A
 * linked chat only needs its bot URL, never another bearer code.
 */
export const openBotHref = (botUsername: string | null): string | null =>
  typeof botUsername === "string" && /^[A-Za-z0-9_]{2,29}bot$/i.test(botUsername) ? `https://t.me/${botUsername}` : null;

/**
 * Carries the code into the chat instead of asking somebody
 * to retype it, the way the mobile client already does. Only to a name that
 * can be a bot's, by the rule above: whoever gets this code controls the agent.
 */
export const linkHref = (botUsername: string | null, code: string): string | null => {
  const bot = openBotHref(botUsername);
  return bot ? `${bot}?start=${code}` : null;
};

/** Why a saved bot gets no code: the catalogue's sentence for each way an agent can be down. */
export const downWhy = (agentDown: AgentDown) =>
  agentDown === "expired" ? "strip.tg.expiredWhy" : agentDown === "stopped" ? "strip.tg.notRunningWhy" : agentDown === "recovery" ? "strip.tg.recoveryWhy" : "strip.tg.notStartedWhy";

export type TelegramSetup = ReturnType<typeof useTelegramSetup>;

export function useTelegramSetup({ hasAgent, recovery, agentDown = null }: {
  hasAgent: boolean;
  recovery?: FleetRecoveryView | null;
  /** Why nothing will mint a link code now, from /api/grants (App.tsx, agent-status.ts agentDownOf). */
  agentDown?: AgentDown | null;
}) {
  const [tg, setTg] = useState<TelegramStatus | null>(null);
  const [settings, setSettings] = useState<SettingsShape["values"] | null>(null);
  const [owner, setOwner] = useState<string | null>(null);
  /**
   * Has /api/settings answered, so `owner` is a reading and not a default?
   * Null before then means "not read"; after, it means self-hosted. The one
   * write here, Turn on Telegram, waits for it: sent without an owner, the
   * route would apply it to whichever wallet the session holds by then.
   */
  const [ownerRead, setOwnerRead] = useState(false);
  /** True while Home's one Telegram button is mid-setup (TelegramCreateBot's onActiveChange). */
  const [creating, setCreating] = useState(false);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);

  /**
   * RE-READ TELEGRAM. Resolves true only when a status landed, so the one
   * button's "bot connected" step can tell a refresh that worked from one
   * that didn't. A failure leaves the last reading in place.
   */
  const refreshTg = useCallback(async (): Promise<boolean> => {
    try {
      const r = await fetch("/api/telegram");
      if (!r.ok) return false;
      const s = (await r.json()) as TelegramStatus;
      if (live.current && s) setTg(s);
      return !!s;
    } catch { return false; }
  }, []);

  useEffect(() => {
    if (!hasAgent) return;
    // BEST EFFORT, BOTH OF THEM. A rejected promise or a non-ok response
    // leaves the state null, which reads as "unread" and prints "checking…".
    // Nothing here may throw into the home screen's render.
    void refreshTg();
    void fetch("/api/settings")
      .then((r) => (r.ok ? (r.json() as Promise<SettingsShape>) : null))
      .then((s) => {
        if (!live.current || !s) return;
        if (s.values) setSettings(s.values);
        setOwner(typeof s.owner === "string" && /^0x[0-9a-f]{40}$/i.test(s.owner) ? s.owner : null);
        setOwnerRead(true);
      })
      .catch(() => {});
  }, [hasAgent, refreshTg]);

  const row = telegramRow(tg);
  const recovering = pausedRecovery(recovery);

  /**
   * THE ONE BUTTON'S LATER STEPS WAIT ON SOMEBODY ELSE: the agent picking the
   * bot up and minting its link code, then the owner pressing Start in
   * Telegram. Re-read while either is pending, and when the owner comes back
   * to this tab from Telegram, so the button moves on without a reload.
   *
   * NOT WHILE THE AGENT IS DOWN WITH NO CODE: nothing will mint one, so there
   * is nothing to wait for. App re-reads /api/grants on its own clock, and
   * when the agent runs `agentDown` clears and this starts again. A recovery
   * hold is such a time whatever `agentDown` says: the held tenant runs no
   * worker, and the recovery listener links no new chat. Each re-read here is
   * a live getMe with the owner's token, for a code that would never come.
   */
  const waiting = hasAgent && row.kind === "unlinked" && !((agentDown !== null || recovering !== null) && row.linkCode === null);
  useEffect(() => {
    if (!waiting) return;
    const until = Date.now() + TG_POLL_FOR_MS;
    const timer = setInterval(() => { if (Date.now() > until) clearInterval(timer); else void refreshTg(); }, TG_POLL_MS);
    const back = () => { if (document.visibilityState === "visible") void refreshTg(); };
    document.addEventListener("visibilitychange", back);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", back); };
  }, [waiting, refreshTg]);

  const held = heldNotice(tg, row);
  const bot = recoveryTelegram(tg);
  // A bot saved while held that nobody has linked: it has no code, and none
  // comes until the agent resumes (see `waiting`). Said, not left at "Replies
  // are not confirmed", which reads as a fault to look into.
  const savedUnlinked = (row.kind === "unlinked" || (row.kind === "held" && !row.linked)) && row.linkCode === null
    ? (row.botUsername ? `@${row.botUsername}` : "Your bot") : null;

  /** The bot already saved, as the setup box asks it. */
  const hasBot = row.kind !== "no-token" && row.kind !== "unread";
  /**
   * The account a bot can be set up for right here, or null. Only while there
   * is no token, and until a setup already under way is done (`creating`): the
   * box has to stay mounted even after the token lands, so it can finish and
   * forget its stored setup.
   */
  const createFor = owner && (row.kind === "no-token" || creating) ? owner : null;
  const reread = async () => { if (!(await refreshTg())) throw new Error("Telegram status unavailable"); };

  /** No agent: draw nothing. A recovery hold comes before every other wording. */
  const phase = !hasAgent ? "nothing" as const : recovering ? "paused" as const : "usual" as const;
  const trencher = trencherRow(settings);

  return {
    phase, tg, row, recovering, held, bot, savedUnlinked, trencher, settings, owner, ownerRead, waiting,
    hasBot, createFor, creating, setCreating, refreshTg, reread,
  };
}
