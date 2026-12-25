"use client";
/**
 * THE SETTINGS FORM, WITHOUT ITS DRAWING.
 *
 * Everything the old Settings screen knew above its `return`, moved word for
 * word: whose settings these are, every change that waits to be kept, the one
 * save and its read-back, the Telegram link, the model list. The handlers that
 * sat inside the drawing are named at the end with the same bodies.
 *
 * TWO PHASES. Until the settings are read there is nothing to show and nothing
 * to save: `ready` is false, with what failed and Try again. After that every
 * name is there, flat. Mount it once, above anything that comes and goes: a
 * change that waits lives here and nowhere else.
 */
import { useEffect, useRef, useState } from "react";
import { requestJson } from "@/terminal/request-json";
import { basketAfterAdd, basketNow } from "@/terminal/basket";
import type { TierView } from "@/app/api/tier/route";
import { loadTier } from "@/terminal/tier";
import { isEnergyReserveToken, isValidCustomToken, uncoveredBasketSymbols, type CustomToken, type StoredGrant, type TelegramGroupsChattiness } from "@merrymen/core";
import type { SettingsView } from "@/app/api/settings/route";
import type { TelegramStatus } from "@/app/api/telegram/route";
import type { AgentDown, TelegramRow } from "@/terminal/agent-status";
import { shortDateTime } from "@/lib/format";
import type { useT } from "@/lib/i18n";
import { liveHoldOf, liveTradingWords } from "@/lib/live-trading-words";
import { unreadableSetting } from "@/lib/parse-amount";
import { providerChange, providerModelChange, providerModelValue } from "@/lib/settings-llm-model";
import { leftOutKeys, leftOutOf } from "./settings-save";

type Draft = Record<string, string>;

/** What a setting is called when the server left it out, where the catalog has no name for it. */
const NAMES: Readonly<Record<string, string>> = {
  agentBrief: "research and conversation brief", discoveryFocus: "discovery focus",
  llmProvider: "AI provider", llmProviderModel: "AI model", groqModel: "AI model", llmModel: "Claude / vision model",
  xVoice: "X writing style", xPublicWalletIntro: "public wallet in the X introduction",
  xTokenAddresses: "token contract in X posts", xTradeResults: "X posts about completed sales",
  breakerAddress: "breaker contract", ponsAdapterAddress: "Pons curve adapter contract", ponsClassVaultFactory: "class vault factory contract",
};

/** What each Telegram groups level is called on the page, in core's order. */
export const CHATTINESS_LABEL = {
  quiet: "settings.text.chattinessQuiet",
  normal: "settings.text.chattinessNormal",
  chatty: "settings.text.chattinessChatty",
} as const satisfies Record<TelegramGroupsChattiness, string>;

/**
 * WHAT THE PROCESS POLLING THE BOT MEASURED, beside the code it is about.
 *
 * The code is what an owner sends into the bot, so this is where they must
 * learn that nothing is reading it. In the incident behind these states the
 * page said "the bot is listening" and showed a code for days in which
 * nothing polled the bot; the owner sent that code five times and was locked
 * out. Nothing is rendered for a bot being heard, or one we cannot tell about.
 */
export function telegramListening(row: TelegramRow, t: ReturnType<typeof useT>) {
  let text: string | null = null;
  if (row.kind === "held") text = t("settings.tg.held", { reason: row.reason ?? "restore error" });
  else if (row.kind === "not-listening") {
    text =
      row.why === "revoked"
        ? t("settings.tg.revoked")
        : row.why === "conflict"
          ? t("settings.tg.conflict")
          : row.lastOkAt !== null
            ? t("settings.tg.notListeningSince", { when: shortDateTime(row.lastOkAt * 1000) })
            : t("settings.tg.notListeningNever");
  }
  if (!text) return null;
  // The code stays on screen below, and says when it will work.
  const codeShown = (row.kind === "held" || row.kind === "not-listening") && row.linkCode !== null;
  return { text, codeShown };
}

export type SettingsForm = ReturnType<typeof useSettingsForm>;

/** `onSaved`: after a save the server accepted — App hands it the chat's re-read, so the chips already on screen offer the ceiling just set. */
export function useSettingsForm({slug, onSaved, agentDown = null, liveBlocker = null}:{slug: string | null; onSaved?: () => void;
  /** Why nothing will mint a Telegram link code now, from /api/grants (App.tsx, agent-status.ts agentDownOf). */
  agentDown?: AgentDown | null;
  /** The worker's reason for not trading for real, from the same answer: the Live trading switch says what it can and cannot do now. */
  liveBlocker?: string | null}) {
  const [view, setView] = useState<SettingsView | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [draft, setDraft] = useState<Draft>({});
  const [symbols, setSymbols] = useState<string[] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const saveInFlight = useRef(false);
  const telegramCreateActive = useRef(false);
  const [telegramCreating, setTelegramCreating] = useState(false);
  /** Null until the create endpoint has answered; false opens "Connect an existing bot". */
  const [telegramCreateAvailable, setTelegramCreateAvailable] = useState<boolean | null>(null);
  const settingsOwner = useRef(view?.owner);
  settingsOwner.current = view?.owner;
  const [trencherPrepared, setTrencherPrepared] = useState(false);
  const [settingsVerified, setSettingsVerified] = useState(false);
  /** What the server did not take of the last save, once the rest was read back. Then that save is not `settingsVerified`. */
  const [leftOut, setLeftOut] = useState<string[]>([]);
  // The "saved" note clears itself after a few seconds; the timer is dropped
  // when the screen goes away, so it never fires into an unmounted form.
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (statusTimer.current) clearTimeout(statusTimer.current); }, []);
  const [errors, setErrors] = useState<string[]>([]);
  /**
   * THE BOT IS CLAIMED BY ANOTHER AGENT: what the server said, while the owner
   * decides whether to move it here. Null when there is nothing to decide.
   * The draft is kept as it was, so "Move it here" re-sends the same save.
   */
  const [botClaimed, setBotClaimed] = useState<string | null>(null);
  /** The last save moved the bot here: nobody is linked to it here yet, so say so until the next save. */
  const [botMoved, setBotMoved] = useState(false);
  // Telegram: booleans/allowlist can't ride the string `draft`, so track separately.
  /**
   * Is this the hosted service?
   *
   * Load-bearing, not cosmetic. In hosted mode the settings API DELETES 26
   * fields from every PUT and still answers ok -- the whole AI provider block,
   * every key, the bundler, the RPC overrides. Showing those controls invites
   * the owner to fill in things that cannot take effect and then tells them it
   * saved. The house runs them; the page should say so instead of pretending
   * they are yours to set.
   */
  const [hosted, setHosted] = useState<boolean | null>(null);
  // Whether this deployment runs Fomo research at all (hosted Fomo is opt-in):
  // the Fomo section is shown only once the answer is yes.
  const [fomoOn, setFomoOn] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setHosted(!!d?.hosted);
        setFomoOn(d?.fomo === true);
      })
      .catch(() => {
        setHosted(false);
        setFomoOn(false);
      });
  }, []);
  const [tg, setTg] = useState<TelegramStatus | null>(null);
  const [tgEnabled, setTgEnabled] = useState<boolean | null>(null);
  const [tgControl, setTgControl] = useState<boolean | null>(null);
  const [tgTransfer, setTgTransfer] = useState<boolean | null>(null);
  const [tgNotify, setTgNotify] = useState<boolean | null>(null);
  // Telegram groups (docs/tg-groups.md "Settings"): two switches that default
  // ON and a level. Dashboard-only — the chat refuses all three — so this form
  // is where an owner changes them. Null = untouched this session.
  const [tgGroups, setTgGroups] = useState<boolean | null>(null);
  const [tgGroupCoins, setTgGroupCoins] = useState<boolean | null>(null);
  const [tgChattiness, setTgChattiness] = useState<TelegramGroupsChattiness | null>(null);
  const [virtualsEnabled, setVirtualsEnabled] = useState<boolean | null>(null);
  // Scout mode is a boolean, so it can't ride the string `draft`.
  const [deskEnabled, setDeskEnabled] = useState<boolean | null>(null);
  const [xPublicWalletIntro, setXPublicWalletIntro] = useState<boolean | null>(null);
  const [xTokenAddresses, setXTokenAddresses] = useState<boolean | null>(null);
  const [xTradeResults, setXTradeResults] = useState<boolean | null>(null);
  const [scoutEnabled, setScoutEnabled] = useState<boolean | null>(null);
  const [classSnipe, setClassSnipe] = useState<boolean | null>(null);
  /** The owner's consent to spend real money. Null = untouched this session. */
  const [liveTrading, setLiveTrading] = useState<boolean | null>(null);
  /** Which kinds of thing the agent may BUY. Null = untouched this session. */
  const [assetMode, setAssetMode] = useState<"all" | "stocks" | "crypto" | null>(null);
  const [discoveryEnabled, setDiscoveryEnabled] = useState<boolean | null>(null);
  /** Fomo research: three separate permissions (docs/fomo.md). Null = untouched. */
  const [fomoData, setFomoData] = useState<boolean | null>(null);
  const [fomoMonitoring, setFomoMonitoring] = useState<boolean | null>(null);
  const [fomoFollow, setFomoFollow] = useState<boolean | null>(null);
  const [trencherLive, setTrencherLive] = useState<boolean | null>(null);
  const [trencherFast, setTrencherFast] = useState<boolean | null>(null);
  const [officialCoins, setOfficialCoins] = useState<boolean | null>(null);
  const [allowlist, setAllowlist] = useState<number[] | null>(null);
  const [tgTest, setTgTest] = useState<string | null>(null);
  const [telegramLaunch, setTelegramLaunch] = useState<{ owner: string; botUsername: string } | null>(null);
  const [telegramLaunchNote, setTelegramLaunchNote] = useState<{ owner: string; text: string } | null>(null);
  // PC control: master + capability set + string allowlists (also can't ride `draft`).
  const [pcEnabled, setPcEnabled] = useState<boolean | null>(null);
  const [caps, setCaps] = useState<string[] | null>(null);
  const [shellList, setShellList] = useState<string[] | null>(null);
  const [appList, setAppList] = useState<string[] | null>(null);
  // Agent mode (/agent): master + free-form shell toggle (also booleans).
  const [agentEnabled, setAgentEnabled] = useState<boolean | null>(null);
  const [agentAutoShell, setAgentAutoShell] = useState<boolean | null>(null);
  // Owner-added tokens (memecoins). A list of objects, so it can't ride `draft`
  // either. null = untouched this session; the server value stands.
  const [tokens, setTokens] = useState<CustomToken[] | null>(null);
  const [newToken, setNewToken] = useState({ symbol: "", address: "", decimals: "18" });
  /**
   * SHOULD THE AGENT TRADE THIS ONE, as well as know about it?
   *
   * Defaulted ON, and shown right beside the address box rather than assumed.
   * Adding a token and trading it are two different writes — `customTokens` says
   * "know about this", `basketSymbols` says "trade it" — and the second was
   * offered nowhere an owner would find it: the chip renders unselected at the
   * end of twenty-five identical stock chips, and the rule itself lived only in
   * a JSX comment. An owner pasted an address, saved, re-signed, and asked the
   * group why his agent still traded only stocks. He had done nothing wrong.
   *
   * NOT made automatic, because `strategies/registry.ts` is deliberate about it:
   * "a token added to be tracked must not start being bought on its own." That
   * rule protects an owner from the PLATFORM widening what gets bought. A person
   * typing forty-two hex characters and pressing a button is not the platform —
   * so the choice is theirs, made visible, made here, and reversible.
   */
  const [tradeNewToken, setTradeNewToken] = useState(true);
  const [tokenError, setTokenError] = useState<string | null>(null);
  // The grant the browser holds, so the basket can say which symbols this
  // signature can actually get back out of. null = none stored yet.
  const [storedGrant, setStoredGrant] = useState<StoredGrant | null>(null);
  // AI provider model listing — fetched from the provider's models API.
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  // Model-list failure, in words a non-developer can act on. Built here (not
  // in the render) so the render below stays one literal line — see the pin
  // in house-key-and-basket.test.ts. `missing_key` never reaches this: it
  // renders as the neutral hint, not an error.
  const modelsErrorMessage = (
    code: string,
    source: string | null,
    provider: { label: string; keyUrl: string },
  ): string => {
    if (code === "key_rejected") {
      const whose =
        source === "typed" ? "the one just typed" : source === "house" ? "the shared key" : "the saved key";
      const where = provider.keyUrl ? ` — check it at ${provider.keyUrl.replace(/^https?:\/\//, "")}` : "";
      return `the ${provider.label} key was refused (${whose}${where})`;
    }
    return `couldn't reach ${provider.label} — check connection`;
  };
  /**
   * This account standing against the Circle rule.
   *
   * The CREATE flow warns; this one never did — and this is the flow a beta
   * tester with an existing agent actually uses. A bare dropdown of raw ids let
   * somebody switch to a strategy their tier will not run and answered ok.
   */
  const [tier, setTier] = useState<TierView | null>(null);
  useEffect(() => {
    void loadTier().then(setTier);
  }, []);

  const loadTelegram = () =>
    fetch("/api/telegram")
      .then((r) => (r.ok ? (r.json() as Promise<TelegramStatus>) : null))
      .then((s) => s && setTg(s))
      .catch(() => {});

  async function refreshTelegramCreation(owner: string, signal: AbortSignal, botUsername: string | null, requireConnected: boolean) {
    const sameOwner = () => settingsOwner.current?.toLowerCase() === owner;
    if (!sameOwner() || signal.aborted) throw new Error("Settings owner changed");
    const [freshSettings, freshTelegram] = await Promise.all([
      requestJson<SettingsView>("/api/settings", { signal }),
      requestJson<TelegramStatus>(`/api/telegram?owner=${encodeURIComponent(owner)}`, { signal }),
    ]);
    if (signal.aborted || !sameOwner() || freshSettings.owner?.toLowerCase() !== owner) throw new Error("Settings owner changed");
    if (requireConnected && (!freshSettings.telegramBotToken.set || freshSettings.values.telegramEnabled !== true)) throw new Error("Telegram settings not confirmed");
    if (freshSettings.telegramBotToken.set && botUsername && freshTelegram.botUsername && freshTelegram.botUsername !== botUsername) throw new Error("Telegram bot changed");
    const verifiedBot = freshSettings.telegramBotToken.set ? botUsername ?? (/^[A-Za-z0-9_]{2,29}bot$/i.test(freshTelegram.botUsername ?? "") ? freshTelegram.botUsername : null) : null;
    setView(freshSettings);
    setTg(verifiedBot && freshTelegram.botUsername === verifiedBot && !freshTelegram.botElsewhere ? freshTelegram : { ...freshTelegram, linkCode: null });
    setTelegramLaunch(verifiedBot && freshSettings.values.telegramEnabled === true ? { owner, botUsername: verifiedBot } : null);
    setTelegramLaunchNote(null);
    if (freshSettings.telegramBotToken.set) {
      // Preserve every unrelated edit, including the newer research controls.
      // A committed bot must not be overwritten by an older manual token draft.
      setDraft(({ telegramBotToken: _oldToken, ...rest }) => rest);
      setTgEnabled(null); setTgTest(null);
      setBotClaimed(null); setBotMoved(false);
    }
    if (requireConnected) onSaved?.();
  }

  useEffect(() => {
    if (!telegramLaunch) return;
    const { owner, botUsername } = telegramLaunch;
    const scopeMatches = () => settingsOwner.current?.toLowerCase() === owner;
    if (!scopeMatches()) { setTelegramLaunch(null); setTelegramLaunchNote(null); return; }
    const ready = (status: TelegramStatus) => !status.botElsewhere && status.botUsername === botUsername && /^[A-Za-z0-9_-]{1,64}$/.test(status.linkCode ?? "");
    if (tg && ready(tg)) { setTelegramLaunch(null); setTelegramLaunchNote(null); return; }
    if (tg?.botElsewhere) { setTelegramLaunch(null); setTelegramLaunchNote(null); return; }
    // NOTHING WILL MAKE THE LINK while the agent is down (held, paused for
    // recovery, never started, an expired key): the hint below says so, and
    // a minute of "waiting for your agent" would say the opposite.
    if (agentDown !== null) { setTelegramLaunch(null); setTelegramLaunchNote(null); return; }
    const ctl = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = (text: string | null) => {
      if (!scopeMatches() || ctl.signal.aborted) return;
      ctl.abort(); clearTimeout(timer);
      setTelegramLaunch(null);
      setTelegramLaunchNote(text ? { owner, text } : null);
    };
    // SAVED IS NOT LISTENING. Only this agent's running worker picks the bot
    // up and mints its link code, and a brand-new agent may not be running
    // yet; a minute of waiting here proves nothing about the bot either way.
    setTelegramLaunchNote({ owner, text: "Your bot is saved. Waiting for your agent to pick it up and make its link…" });
    // The minute over, this note goes: the Telegram page says itself what is missing, and looks on at its own pace.
    const expiry = setTimeout(() => stop(null), 60_000);
    const poll = async () => {
      try {
        const status = await requestJson<TelegramStatus>(`/api/telegram?owner=${encodeURIComponent(owner)}`, { signal: ctl.signal });
        if (ctl.signal.aborted || !scopeMatches()) return;
        if (status.botUsername && status.botUsername !== botUsername) { stop("Your Telegram connection changed. Reload Settings before opening the bot."); return; }
        setTg(status.botUsername === botUsername && !status.botElsewhere ? status : { ...status, linkCode: null });
        if (status.botElsewhere || ready(status)) { stop(null); return; }
        timer = setTimeout(poll, 3000);
      // A look that failed proves nothing: a phone drops it when its owner goes over to Telegram, which is just what this step asks for.
      } catch { if (!ctl.signal.aborted) timer = setTimeout(poll, 3000); }
    };
    timer = setTimeout(poll, 3000);
    return () => { ctl.abort(); clearTimeout(timer); clearTimeout(expiry); };
  }, [telegramLaunch, view?.owner, agentDown]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("merrymen.grant.v1");
      if (raw) setStoredGrant(JSON.parse(raw) as StoredGrant);
    } catch {
      /* no grant, or unreadable — the basket just won't annotate */
    }
    void (async () => {
      setLoadError(false);
      try {
        const res = await fetch("/api/settings");
        if (!res.ok) throw new Error("Settings unavailable");
        setView((await res.json()) as SettingsView);
      } catch {
        setLoadError(true);
      }
      void loadTelegram();
    })();
  }, [loadAttempt]);

  // A LINK TO ONE SETTING OPENS THE GROUP IT SITS IN. The chat's "Open
  // Settings" button and the pages that point here link to a control by its
  // id (#launchpad-buying, #trencher-mode, #telegram, #x-posting). A control
  // inside a collapsed group made that a link to a page that seemed not to have
  // it: an owner told launchpad buying was "on the dashboard" could not find
  // it, because it sat closed inside "Custom tokens & discovery". Run once the
  // form is on screen (the ids do not exist before), and on every later hash.
  const formShown = view !== null;
  useEffect(() => {
    if (!formShown) return;
    const reveal = () => {
      let id = "";
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;
      const group = target.closest("details");
      if (group && !group.open) group.open = true;
      target.scrollIntoView?.({ block: "start" });
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [formShown]);

  // Debounced model fetch — triggers when provider, key, or custom URL changes.
  // No client-side gate on key presence: the server may still serve the list
  // from the shared house key, which the client cannot see. A response with no
  // key behind it comes back as missing_key and renders as the neutral hint
  // below — never as an error for something the user never did.
  useEffect(() => {
    if (!view) return;
    const providerId = draft.llmProvider ?? view.values.llmProvider ?? "groq";
    const prov = view.llmProviders.find((p) => p.id === providerId);
    if (!prov) { setAvailableModels([]); setModelsError(null); return; }

    setAvailableModels([]);
    setModelsLoading(true);
    setModelsError(null);

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const body: Record<string, string | boolean> = { provider: prov.id };
        const kf = prov.id === "groq" ? "groqApiKey" : prov.id === "anthropic" ? "anthropicApiKey" : "llmApiKey";
        const keyInDraft = draft[kf]?.trim();
        if (keyInDraft) body.apiKey = keyInDraft;
        else if (draft[kf] !== undefined) body.useSavedKey = false;
        if (prov.id === "custom") {
          const bu = draft.llmBaseUrl?.trim() || (view.values.llmBaseUrl as string | undefined) || "";
          if (bu) body.baseUrl = bu;
        }
        const res = await fetch("/api/models", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const j = (await res.json()) as { models?: string[]; error?: string; code?: string; keySource?: string };
        if (controller.signal.aborted) return;
        if (res.ok && j.models) {
          setAvailableModels(j.models);
          setModelsError(null);
        } else {
          setAvailableModels([]);
          const code = j.code ?? "provider_error";
          setModelsError(code === "missing_key" ? code : modelsErrorMessage(code, j.keySource ?? null, prov));
        }
      } catch {
        if (controller.signal.aborted) return;
        setAvailableModels([]);
        setModelsError(modelsErrorMessage("provider_error", null, prov));
      } finally {
        if (!controller.signal.aborted) setModelsLoading(false);
      }
    }, 500);

    return () => { clearTimeout(timer); controller.abort(); };
  }, [view, draft.llmProvider, draft.groqApiKey, draft.anthropicApiKey, draft.llmApiKey, draft.llmBaseUrl]);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setDraft((d) => ({ ...d, [k]: e.target.value }));

  /**
   * A NUMERIC SETTING, HELD AS TEXT.
   *
   * These fields were `<input type="number">`, and that control hands
   * JavaScript an EMPTY STRING for anything its own locale cannot parse. Empty
   * means "clear to default" at the server, so a German owner typing 25,50 did
   * not get an error — they silently reset the setting, and the screen said
   * "Changes saved".
   *
   * It is also the reason `<html lang>` could not become dynamic while these
   * existed: Firefox resolves a number input's decimal separator from the page
   * language, so translating the UI would have changed which strings these
   * fields accept and which collapsed to "".
   *
   * THE SHAPE IS CHECKED HERE AND THE BOUNDS ARE NOT. Mirroring the server's
   * thirty min/max pairs into the browser is the duplication route.ts's own
   * comments warn about three times over. "I cannot read that" and "that is
   * too large" are different questions, and only the first is the screen's.
   */
  const [numError, setNumError] = useState<Record<string, string>>({});
  const setNum = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft((d) => ({ ...d, [k]: raw }));
    setNumError((n) => {
      const why = unreadableSetting(k, raw);
      if (why === (n[k] ?? null)) return n;
      const next = { ...n };
      if (why) next[k] = why;
      else delete next[k];
      return next;
    });
  };

  const v = (k: keyof SettingsView["values"]): string => {
    if (k in draft) return draft[k as string]!;
    const stored = view?.values[k];
    return stored === undefined || stored === null ? "" : String(stored);
  };

  // URL fields (bundler/RPC) come back REDACTED from GET because they can embed
  // an API key. Render them empty (type-to-replace) with the redacted saved value
  // as the placeholder, so the masked value is never in an editable input.
  const urlPlaceholder = (k: keyof SettingsView["values"], fallback: string): string => {
    const stored = view?.values[k];
    return typeof stored === "string" && stored ? `saved: ${stored}` : fallback;
  };

  function toggleSymbol(sym: string) {
    const current = symbols ?? view?.values.basketSymbols ?? view?.defaults.basketSymbols ?? [];
    setSymbols(current.includes(sym) ? current.filter((s) => s !== sym) : [...current, sym]);
  }

  /** Add a token to the draft list. The server validates again — this is just
   *  so a typo is caught here rather than after a round-trip. */
  function addToken() {
    setTokenError(null);
    const candidate = {
      symbol: newToken.symbol.trim(),
      address: newToken.address.trim(),
      decimals: Number(newToken.decimals),
    };
    if (!isValidCustomToken(candidate)) {
      setTokenError("needs a short symbol, a full 0x… address (42 chars) and whole-number decimals");
      return;
    }
    // $MERRYMEN IS ENERGY, NOT A COIN TO TRADE. Every signer drops it from the
    // sealed tokens and the worker never watches it, so adding it here would
    // only produce a token that can never be covered, whatever gets re-signed.
    if (isEnergyReserveToken(candidate.address)) {
      setTokenError(
        "that's $MERRYMEN — your agent's energy, not a coin it trades, so it isn't added here. " +
          "Ask your agent in chat to get its $MERRYMEN, or send it to the agent's account on Robinhood Chain.",
      );
      return;
    }
    const current = tokens ?? (view?.values.customTokens as CustomToken[] | undefined) ?? [];
    if (current.some((t) => t.address.toLowerCase() === candidate.address.toLowerCase())) {
      setTokenError(`${candidate.address.slice(0, 10)}… is already in the list`);
      return;
    }
    setTokens([...current, candidate]);
    // THE SECOND WRITE, which never happened here. `Proposals.tsx` has always
    // done both in one click; this screen wrote only `customTokens`, so a token
    // was added and never selected, and the basket stayed on its stocks-only
    // default. `basketNow` rather than `values.basketSymbols ?? []` because an
    // unset basket is the DEFAULT basket, not an empty one — reading it as
    // empty would narrow the agent's whole universe to the coin just added.
    // `symbols` first: an edit made in this session has not been saved yet, and
    // rebuilding from `view` would silently throw it away.
    setSymbols(
      basketAfterAdd({
        saved: symbols ?? basketNow({ values: view?.values, defaults: view?.defaults }),
        symbol: candidate.symbol,
        trade: tradeNewToken,
      }),
    );
    setNewToken({ symbol: "", address: "", decimals: "18" });
  }

  function removeToken(address: string) {
    const current = tokens ?? (view?.values.customTokens as CustomToken[] | undefined) ?? [];
    setTokens(current.filter((t) => t.address.toLowerCase() !== address.toLowerCase()));
  }

  /** `moveBot`: the owner answered "Move it here" to a bot another agent holds. */
  async function save(opts: { moveBot?: boolean; startTrencher?: boolean } = {}) {
    if (saveInFlight.current || telegramCreateActive.current) return;
    if (statusTimer.current) clearTimeout(statusTimer.current);
    setSettingsVerified(false);
    setStatus("saving…");
    setErrors([]);
    setLeftOut([]);
    setBotClaimed(null);
    setBotMoved(false);
    // An unreadable field would be sent as typed and rejected, or — worse, if
    // it were ever blanked first — sent as "" and read as "clear to default".
    const unreadable = Object.entries(numError).filter(([key]) => !opts.startTrencher || key !== "tickSeconds");
    if (unreadable.length > 0) {
      setStatus(null);
      setErrors(unreadable.map(([k, why]) => `${k}: ${why}`));
      return;
    }
    const body: Record<string, unknown> = { ...draft };
    if (symbols !== null) body.basketSymbols = symbols;
    if (tokens !== null) body.customTokens = tokens;
    if (tgEnabled !== null) body.telegramEnabled = tgEnabled;
    if (tgControl !== null) body.telegramControlEnabled = tgControl;
    if (tgTransfer !== null) body.telegramTransferEnabled = tgTransfer;
    if (tgNotify !== null) body.telegramNotifyEnabled = tgNotify;
    // Guarded like every toggle here, and it matters more for these two than
    // for most: both default ON, so an unguarded send would write whatever the
    // form happened to hold for every owner who saved anything at all.
    if (tgGroups !== null) body.telegramGroupsEnabled = tgGroups;
    if (tgGroupCoins !== null) body.telegramGroupCoinsEnabled = tgGroupCoins;
    if (tgChattiness !== null) body.telegramGroupsChattiness = tgChattiness;
    if (virtualsEnabled !== null) body.virtualsEnabled = virtualsEnabled;
    if (deskEnabled !== null) body.deskEnabled = deskEnabled;
    if (xPublicWalletIntro !== null) body.xPublicWalletIntro = xPublicWalletIntro;
    if (xTokenAddresses !== null) body.xTokenAddresses = xTokenAddresses;
    if (xTradeResults !== null) body.xTradeResults = xTradeResults;
    if (scoutEnabled !== null) body.scoutEnabled = scoutEnabled;
    if (classSnipe !== null) body.classSnipeEnabled = classSnipe;
    if (liveTrading !== null) body.liveTradingEnabled = liveTrading;
    if (assetMode !== null) body.assetMode = assetMode;
    if (discoveryEnabled !== null) body.discoveryEnabled = discoveryEnabled;
    // Guarded like the rest: fomoDataAccess defaults ON, so an unguarded send
    // would write the form's value for every owner who saved anything at all.
    if (fomoData !== null) body.fomoDataAccess = fomoData;
    if (fomoMonitoring !== null) body.fomoMonitoringEnabled = fomoMonitoring;
    if (fomoFollow !== null) body.fomoFollowEnabled = fomoFollow;
    if (trencherLive !== null) body.trencherLiveEnabled = trencherLive;
    if (trencherFast !== null) body.trencherFastEnabled = trencherFast;
    if (officialCoins !== null) body.officialCoinsEnabled = officialCoins;
    if (allowlist !== null) body.telegramAllowlist = allowlist;
    if (pcEnabled !== null) body.telegramPcControlEnabled = pcEnabled;
    if (caps !== null) body.telegramCapabilities = caps;
    if (shellList !== null) body.telegramShellAllowlist = shellList;
    if (appList !== null) body.telegramAppAllowlist = appList;
    if (agentEnabled !== null) body.telegramAgentEnabled = agentEnabled;
    if (agentAutoShell !== null) body.telegramAgentAutoShell = agentAutoShell;
    if (opts.moveBot) body.moveBot = true;
    // One explicit real-money action supplies the complete preset. Do not
    // depend on React committing a series of toggles before the save starts.
    if (opts.startTrencher) Object.assign(body, {
      strategy: "trencher", assetMode: "crypto", tickSeconds: "15",
      officialCoinsEnabled: true, discoveryEnabled: true,
      trencherFastEnabled: true, liveTradingEnabled: true, trencherLiveEnabled: true,
    });
    // Secrets: only send when the user typed something or hit clear ("").
    saveInFlight.current = true;
    let accepted = false;
    /** What the server left out of a save it took, by name. */
    let missed: string | null = null;
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        // FOR THE WALLET THESE VALUES WERE READ FOR (SettingsView.owner): a
        // different wallet signed in by another tab since is refused by the
        // route, not written to. Sent whenever the view names one — "" too,
        // a form read signed out, which no session is.
        body: JSON.stringify(view && view.owner !== null ? { ...body, owner: view.owner } : body),
      });
      const json = (await res.json()) as { ok?: boolean; errors?: string[]; error?: string; botMoved?: boolean; ignored?: unknown };
      // ANOTHER AGENT HOLDS THIS BOT. Not an error in the form: a question for
      // the owner, asked beside the button they pressed. Nothing was saved.
      if (res.status === 409 && json.error === "bot_claimed") {
        setBotClaimed(json.errors?.[0] ?? "This bot is already connected to another Merrymen agent.");
        setStatus(null);
        return;
      }
      if (!res.ok) {
        setErrors(json.errors ?? ["save failed"]);
        setStatus(null);
        return;
      }
      accepted = true;
      missed = leftOutOf(json.ignored, body, NAMES);
      // Keep the draft until the server's values can replace it. Otherwise a
      // failed read shows the old settings immediately after claiming a save.
      const fresh = await fetch("/api/settings");
      if (!fresh.ok) throw new Error("Settings readback unavailable");
      const savedView = (await fresh.json()) as SettingsView;
      if (savedView.owner !== view?.owner) throw new Error("Settings owner changed");
      if (opts.startTrencher && (savedView.values.strategy !== "trencher"
        || savedView.values.assetMode !== "crypto" || Number(savedView.values.tickSeconds) !== 15
        || savedView.values.officialCoinsEnabled !== true || savedView.values.discoveryEnabled !== true
        || savedView.values.trencherFastEnabled !== true || savedView.values.liveTradingEnabled !== true
        || savedView.values.trencherLiveEnabled !== true)) throw new Error("Trencher settings were not confirmed");
      setView(savedView);
      // SAVED MEANS ALL OF IT. What the server left out (settings-save.ts) is
      // named instead. The server's values are what is shown either way.
      if (missed) {
        setErrors([missed]);
        setLeftOut(leftOutKeys(json.ignored, body));
        setStatus(null);
      } else {
        setStatus("Changes saved");
        setSettingsVerified(true);
      }
      // A moved bot answers here now, but nobody is linked to it here yet.
      setBotMoved(json.botMoved === true);
      onSaved?.();
      setDraft({});
      if (opts.startTrencher) setNumError(({ tickSeconds: _replaced, ...rest }) => rest);
      setSymbols(null);
      setTgEnabled(null);
      setTgControl(null);
      setTgTransfer(null);
      setTgNotify(null);
      // Cleared with the rest, so after a save the screen shows the SERVER's
      // Telegram groups values — not "THE SEVEN THAT WERE LEFT BEHIND" below
      // over again.
      setTgGroups(null);
      setTgGroupCoins(null);
      setTgChattiness(null);
      setVirtualsEnabled(null);
      setScoutEnabled(null);
      setDiscoveryEnabled(null);
      setFomoData(null);
      setFomoMonitoring(null);
      setFomoFollow(null);
      setAllowlist(null);
      setPcEnabled(null);
      setCaps(null);
      setShellList(null);
      setAppList(null);
      setAgentEnabled(null);
      setAgentAutoShell(null);
      setTokens(null);
      // THE SEVEN THAT WERE LEFT BEHIND.
      //
      // Everything above is cleared so the verified readback is what the screen
      // shows. These were not, so after a save they kept displaying the LOCAL
      // value while `view` held the server's — and the two differ exactly when
      // a write did not land. A hosted tenant toggling a field the API strips
      // reads "Changes saved" and goes on seeing their own toggle until a
      // reload; the strip is deliberate (route.ts deletes the RCE fields before
      // any handler sees them) but the screen then disagrees with the server
      // about whether an agent may spend real money, which this form may not do.
      setTrencherLive(null);
      setTrencherFast(null);
      setLiveTrading(null);
      setAssetMode(null);
      setDeskEnabled(null);
      setXPublicWalletIntro(null);
      setXTokenAddresses(null);
      setXTradeResults(null);
      setClassSnipe(null);
      setOfficialCoins(null);
      void loadTelegram();
      if (statusTimer.current) clearTimeout(statusTimer.current);
      statusTimer.current = setTimeout(() => setStatus(null), 4000);
    } catch {
      setErrors([...(missed ? [missed] : []), accepted
        ? opts.startTrencher
          ? "Your save was accepted, but the saved settings could not be checked. Live Trencher may already be enabled. Reload Settings to confirm; the switches shown here may be out of date."
          : "Your save was accepted, but the saved settings could not be checked. Your edits are still shown. Reload Settings to confirm before renewing permission."
        : "could not reach the settings API"]);
      setStatus(null);
    } finally {
      saveInFlight.current = false;
    }
  }

  /** Read the settings again: Try again, and after a change made through the paper at the top. */
  const retry = () => setLoadAttempt((x) => x + 1);

  if (view === null) return { ready: false as const, loadError, retry };

  const d = view.defaults;
  const hasUnsavedChanges = Object.keys(draft).length > 0 || [
    symbols, tokens, tgEnabled, tgControl, tgTransfer, tgNotify, tgGroups,
    tgGroupCoins, tgChattiness, virtualsEnabled, deskEnabled, xPublicWalletIntro, xTokenAddresses, xTradeResults, scoutEnabled,
    classSnipe, liveTrading, assetMode, discoveryEnabled, fomoData, fomoMonitoring, fomoFollow, trencherLive,
    trencherFast, officialCoins, allowlist, pcEnabled, caps, shellList,
    appList, agentEnabled, agentAutoShell,
  ].some(value => value !== null);
  const activeSymbols = symbols ?? view.values.basketSymbols ?? d.basketSymbols;
  /** What is actually listed on this chain — not whether the setting is on. */
  const listedCoins = view.officialCoins ?? [];
  const activeTokens =
    tokens ?? ((view.values.customTokens as CustomToken[] | undefined) ?? []);
  // Read the grant straight from localStorage — this page has no other handle on
  // it, and what matters is the signature the browser actually holds.
  // WITH THE OWNER'S OWN TOKENS, so the banner can fire for a memecoin — the
  // token most likely to have been added after the grant was signed, and the one
  // this warning could never reach. Unlike Wallet.tsx and the worker's coverage
  // note, this screen has no `tokenCoverage` union of its own to double-report.
  const unsellable = uncoveredBasketSymbols(activeSymbols, storedGrant, activeTokens);
  const secretPlaceholder = (s: { set: boolean; hint: string | null }) =>
    s.set ? `saved ····${s.hint ?? ""} — type to replace` : "not set";

  // ── AI provider (bring any key) ──────────────────────────────────────────
  // One picker drives which key/model fields show. Groq & Anthropic reuse their
  // classic secret fields (old setups keep working); every other provider stores
  // its key in the generic llmApiKey.
  /**
   * HOSTED, NOT EVERY PROVIDER IS OFFERABLE.
   *
   * `llmBaseUrl` stays in HOUSE_KEY_FIELDS, so a hosted tenant cannot point our
   * egress anywhere -- which makes a custom endpoint a control that saves nothing,
   * and a local model one our servers cannot reach at all. Listing either would be
   * the same mistake as rendering thirty inert fields: an option that looks like it
   * works. A KEY is offerable hosted because it is a credential the tenant pays
   * with; an ADDRESS is not, because it is our SSRF.
   */
  const providers = view.llmProviders.filter(
    (p) => hosted !== true || (p.id !== "custom" && p.needsKey !== false),
  );
  const llmProviderVal = draft.llmProvider ?? view.values.llmProvider ?? "groq";
  const prov = providers.find((p) => p.id === llmProviderVal) ?? providers[0]!;
  const providerKeyField = prov.id === "groq" ? "groqApiKey" : prov.id === "anthropic" ? "anthropicApiKey" : "llmApiKey";
  const providerKeyView = prov.id === "groq" ? view.groqApiKey : prov.id === "anthropic" ? view.anthropicApiKey : view.llmApiKey;
  const providerModelVal = providerModelValue({ ...view.values, ...draft }, prov.id);
  const setProviderModel = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setDraft((d) => ({ ...d, ...providerModelChange(prov.id, e.target.value) }));
  const providerNeedsKey = prov.needsKey !== false;

  const tgEnabledVal = tgEnabled ?? view.values.telegramEnabled ?? d.telegramEnabled;
  const tgControlVal = tgControl ?? view.values.telegramControlEnabled ?? d.telegramControlEnabled;
  const tgTransferVal = tgTransfer ?? view.values.telegramTransferEnabled ?? d.telegramTransferEnabled;
  const tgNotifyVal = tgNotify ?? view.values.telegramNotifyEnabled ?? d.telegramNotifyEnabled;
  // `?? d.…` doing real work, as for officialCoinsEnabled: both switches
  // default ON, so an owner who never saved them has no stored value, and
  // falling through to `false` would show them off while the bot talked.
  const tgGroupsVal = tgGroups ?? view.values.telegramGroupsEnabled ?? d.telegramGroupsEnabled;
  const tgGroupCoinsVal = tgGroupCoins ?? view.values.telegramGroupCoinsEnabled ?? d.telegramGroupCoinsEnabled;
  const tgChattinessVal = tgChattiness ?? view.values.telegramGroupsChattiness ?? d.telegramGroupsChattiness;
  const virtualsEnabledVal = virtualsEnabled ?? view.values.virtualsEnabled ?? d.virtualsEnabled;
  const deskEnabledVal = deskEnabled ?? view.values.deskEnabled ?? d.deskEnabled;
  const scoutEnabledVal = scoutEnabled ?? view.values.scoutEnabled ?? d.scoutEnabled;
  const classSnipeVal = classSnipe ?? view.values.classSnipeEnabled ?? d.classSnipeEnabled;
  const liveTradingVal = liveTrading ?? view.values.liveTradingEnabled ?? d.liveTradingEnabled;
  const liveHold = liveHoldOf(liveBlocker);
  const liveWords = liveTradingWords(liveTradingVal, liveHold, view.values.paperTradingEnabled ?? d.paperTradingEnabled);
  const assetModeVal = assetMode ?? view.values.assetMode ?? d.assetMode;
  const discoveryEnabledVal = discoveryEnabled ?? view.values.discoveryEnabled ?? d.discoveryEnabled;
  // `?? true` for the same reason as officialCoinsEnabled: reading defaults ON,
  // so an owner who never saved it has no stored value and must not see "off".
  const fomoDataVal = fomoData ?? view.values.fomoDataAccess ?? d.fomoDataAccess ?? true;
  const fomoMonitoringVal = fomoMonitoring ?? view.values.fomoMonitoringEnabled ?? d.fomoMonitoringEnabled ?? false;
  const fomoFollowVal = fomoFollow ?? view.values.fomoFollowEnabled ?? d.fomoFollowEnabled ?? false;
  // COHORT MONITORING AND RESEARCH-LED FOLLOWING ARE HOSTED ONLY. Both are
  // produced by the hosted orchestrator's fleet pass (the stream, the cohort,
  // the child's fomo.json), which a self-hosted install never runs: there the
  // two switches would store a value and change nothing while this page said
  // "researches what the watched traders do". So, on a RESOLVED self-hosted
  // answer only, they show off, cannot be changed, and say why. Untouched,
  // their save guards send nothing, so a stored value is left as it was.
  const fomoFleetOnly = hosted === false;
  const trencherLiveVal = trencherLive ?? view.values.trencherLiveEnabled ?? d.trencherLiveEnabled;
  // `?? d.officialCoinsEnabled` is doing real work here, not defensive padding:
  // this is the one setting whose default is ON, so an owner who has never saved
  // it has NO stored value, and falling through to `false` would render the
  // checkbox unticked while the worker traded the list. The control would then be
  // lying about the system's actual behaviour.
  const officialCoinsVal = officialCoins ?? view.values.officialCoinsEnabled ?? d.officialCoinsEnabled;
  const trencherPresetSelected = (draft.strategy ?? view.values.strategy ?? d.strategy) === "trencher"
    && assetModeVal === "crypto" && discoveryEnabledVal && officialCoinsVal
    && (trencherFast ?? view.values.trencherFastEnabled ?? d.trencherFastEnabled)
    && Number(draft.tickSeconds ?? view.values.tickSeconds ?? d.tickSeconds) === 15;
  const allowlistVal = allowlist ?? view.values.telegramAllowlist ?? [];
  const pcEnabledVal = pcEnabled ?? view.values.telegramPcControlEnabled ?? d.telegramPcControlEnabled;
  const agentEnabledVal = agentEnabled ?? view.values.telegramAgentEnabled ?? d.telegramAgentEnabled;
  const agentAutoShellVal = agentAutoShell ?? view.values.telegramAgentAutoShell ?? d.telegramAgentAutoShell;
  const capsVal = caps ?? view.values.telegramCapabilities ?? [];
  const shellListVal = shellList ?? view.values.telegramShellAllowlist ?? [];
  const appListVal = appList ?? view.values.telegramAppAllowlist ?? [];
  const toggleCap = (c: string) =>
    setCaps(capsVal.includes(c) ? capsVal.filter((x) => x !== c) : [...capsVal, c]);
  const PC_CAPS: { id: string; label: string }[] = [
    { id: "screen", label: "📸 screen" },
    { id: "vision", label: "👁️ vision" },
    { id: "apps", label: "🚀 apps & web" },
    { id: "system", label: "⚙️ system" },
    { id: "files", label: "📂 files" },
    { id: "clipboard", label: "📋 clipboard" },
    { id: "shell", label: "🖥️ shell" },
    { id: "keyboard", label: "⌨️ keyboard" },
    { id: "voice", label: "🎙️ voice" },
    { id: "watchers", label: "👀 watchers" },
  ];

  async function testTelegram() {
    setTgTest("testing…");
    try {
      const res = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", token: draft.telegramBotToken || undefined }),
      });
      const j = (await res.json()) as { ok?: boolean; username?: string; reason?: string };
      setTgTest(j.ok ? `✓ connected as @${j.username}` : `✗ ${j.reason ?? "failed"}`);
      void loadTelegram();
    } catch {
      setTgTest("✗ could not reach the API");
    }
  }

  // ── WRITTEN INSIDE THE OLD DRAWING, named here with the same bodies ──────

  /** "Prepare Trencher mode": puts the whole setup into the form. It saves nothing. */
  function prepareTrencher() {
    setAssetMode("crypto");
    setOfficialCoins(true);
    setDiscoveryEnabled(true);
    setSymbols([...new Set([...activeSymbols, ...activeTokens.map(token => token.symbol)])]);
    setTrencherFast(true);
    setDraft(previous => ({ ...previous, strategy: "trencher", tickSeconds: "15" }));
    setNumError(({ tickSeconds: _replaced, ...rest }) => rest);
    setTrencherPrepared(true);
    setSettingsVerified(false);
    setStatus(null);
    setErrors([]);
    setLeftOut([]);
  }

  /** The bot maker says whether it is at work. While it is, nothing else is saved. */
  function telegramCreateChanged(active: boolean) { telegramCreateActive.current = active; setTelegramCreating(active); }
  /** The maker's two ways of asking for a fresh read: a bot was made, or no request is open any more. */
  const telegramCreateConnected = (owner: string, signal: AbortSignal, botUsername: string | null) => refreshTelegramCreation(owner, signal, botUsername, true);
  const telegramCreateMissing = (owner: string, signal: AbortSignal, botUsername: string | null) => refreshTelegramCreation(owner, signal, botUsername, false);

  /** Choose the AI provider; what belonged to the last one goes with it (settings-llm-model.ts). */
  const chooseProvider = (value: string) => setDraft((d) => ({ ...d, ...providerChange(value) }));
  /** Take a saved key out: an empty string is "clear it" to the server, a missing one "keep it". */
  const clearKey = (field: string) => setDraft((x) => ({ ...x, [field]: "" }));

  // THE THREE TYPED LISTS. Each takes what was typed and says whether it was
  // added, so the box is emptied only then.
  function addChatId(typed: string): boolean {
    const n = Number(typed.trim());
    if (Number.isInteger(n) && !allowlistVal.includes(n)) {
      setAllowlist([...allowlistVal, n]);
      return true;
    }
    return false;
  }
  const removeChatId = (id: number) => setAllowlist(allowlistVal.filter((x) => x !== id));
  function addShellCommand(typed: string): boolean {
    const s = typed.trim();
    if (s && !shellListVal.includes(s)) {
      setShellList([...shellListVal, s]);
      return true;
    }
    return false;
  }
  const removeShellCommand = (cmd: string) => setShellList(shellListVal.filter((x) => x !== cmd));
  function addApp(typed: string): boolean {
    const s = typed.trim();
    if (s && !appListVal.includes(s)) {
      setAppList([...appListVal, s]);
      return true;
    }
    return false;
  }
  const removeApp = (app: string) => setAppList(appListVal.filter((x) => x !== app));

  /* KEEPING IT THERE TAKES THE TOKEN OUT OF THE FORM. Left in the
     draft, it rode along with every later save, each one was
     refused the same way, and whatever else the owner changed
     was never saved. The rest of the draft stays for the next Save. */
  function keepBotThere() {
    setDraft(({ telegramBotToken: _kept, ...rest }) => rest);
    setBotClaimed(null);
  }

  // Four switches the drawing read for itself, and what the paper at the top may name.
  const trencherFastVal = trencherFast ?? view.values.trencherFastEnabled ?? d.trencherFastEnabled;
  const xPublicWalletIntroVal = xPublicWalletIntro ?? view.values.xPublicWalletIntro === true;
  const xTokenAddressesVal = xTokenAddresses ?? view.values.xTokenAddresses === true;
  const xTradeResultsVal = xTradeResults ?? view.values.xTradeResults === true;
  const proposalSymbols = [...view.knownSymbols, ...(view.values.customTokens ?? []).map((tk) => tk.symbol.toUpperCase())];

  return {
    ready: true as const, slug, view, setView, loadError, setLoadError, loadAttempt, setLoadAttempt, draft, setDraft,
    symbols, setSymbols, status, setStatus, saveInFlight, telegramCreateActive, telegramCreating, setTelegramCreating,
    telegramCreateAvailable, setTelegramCreateAvailable, settingsOwner, trencherPrepared, setTrencherPrepared,
    settingsVerified, setSettingsVerified, statusTimer, errors, setErrors, leftOut, botClaimed, setBotClaimed, botMoved,
    setBotMoved, hosted, setHosted, fomoOn, setFomoOn, tg, setTg, tgEnabled, setTgEnabled, tgControl, setTgControl,
    tgTransfer, setTgTransfer, tgNotify, setTgNotify, tgGroups, setTgGroups, tgGroupCoins, setTgGroupCoins,
    tgChattiness, setTgChattiness, virtualsEnabled, setVirtualsEnabled, deskEnabled, setDeskEnabled,
    xPublicWalletIntro, setXPublicWalletIntro, xTokenAddresses, setXTokenAddresses, xTradeResults, setXTradeResults,
    scoutEnabled, setScoutEnabled, classSnipe, setClassSnipe, liveTrading, setLiveTrading, assetMode, setAssetMode,
    discoveryEnabled, setDiscoveryEnabled, fomoData, setFomoData, fomoMonitoring, setFomoMonitoring, fomoFollow,
    setFomoFollow, trencherLive, setTrencherLive, trencherFast, setTrencherFast, officialCoins, setOfficialCoins,
    allowlist, setAllowlist, tgTest, setTgTest, telegramLaunch, setTelegramLaunch, telegramLaunchNote,
    setTelegramLaunchNote, pcEnabled, setPcEnabled, caps, setCaps, shellList, setShellList, appList, setAppList,
    agentEnabled, setAgentEnabled, agentAutoShell, setAgentAutoShell, tokens, setTokens, newToken, setNewToken,
    tradeNewToken, setTradeNewToken, tokenError, setTokenError, storedGrant, setStoredGrant, availableModels,
    setAvailableModels, modelsLoading, setModelsLoading, modelsError, setModelsError, modelsErrorMessage, tier,
    setTier, loadTelegram, refreshTelegramCreation, formShown, set, numError, setNumError, setNum, v, urlPlaceholder,
    toggleSymbol, addToken, removeToken, save, retry, d, hasUnsavedChanges, activeSymbols, listedCoins, activeTokens,
    unsellable, secretPlaceholder, providers, llmProviderVal, prov, providerKeyField, providerKeyView,
    providerModelVal, setProviderModel, providerNeedsKey, tgEnabledVal, tgControlVal, tgTransferVal, tgNotifyVal,
    tgGroupsVal, tgGroupCoinsVal, tgChattinessVal, virtualsEnabledVal, deskEnabledVal, scoutEnabledVal, classSnipeVal,
    liveTradingVal, liveHold, liveWords, assetModeVal, discoveryEnabledVal, fomoDataVal, fomoMonitoringVal,
    fomoFollowVal, fomoFleetOnly, trencherLiveVal, officialCoinsVal, trencherPresetSelected, allowlistVal,
    pcEnabledVal, agentEnabledVal, agentAutoShellVal, capsVal, shellListVal, appListVal, toggleCap, PC_CAPS,
    testTelegram, prepareTrencher, telegramCreateChanged, telegramCreateConnected, telegramCreateMissing,
    chooseProvider, clearKey, addChatId, removeChatId, addShellCommand, removeShellCommand, addApp, removeApp,
    keepBotThere, trencherFastVal, xPublicWalletIntroVal, xTokenAddressesVal, xTradeResultsVal, proposalSymbols,
  };
}
