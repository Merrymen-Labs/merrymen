"use client";
/**
 * MAKING A TELEGRAM BOT FROM HERE, WITHOUT ITS DRAWING.
 *
 * Everything the old "Create Telegram bot" box knew above its `return`, moved
 * word for word: the one setup this browser remembers, the reads that follow
 * it, coming back from Telegram, begin, confirm and cancel. Settings and Home
 * draw it differently and mean the same.
 */
import { useEffect, useRef, useState } from "react";
import { RequestError, requestJson } from "@/terminal/request-json";

type IntentStatus = "waiting_telegram" | "waiting_bot" | "confirm" | "connected" | "expired" | "cancelled" | "error";
export interface TelegramCreateIntent {
  id: string;
  status: IntentStatus;
  expiresAt: number;
  botUsername: string | null;
  botId: string | null;
}
export interface TelegramCreateProps {
  owner: string | null;
  hasBot: boolean;
  disabled?: boolean;
  onActiveChange?: (active: boolean) => void;
  /** False once the server says creation can't start here, so Settings can put the manual path first. */
  onAvailableChange?: (available: boolean | null) => void;
  onConnected: (owner: string, signal: AbortSignal, botUsername: string) => Promise<void> | void;
  onIntentMissing: (owner: string, signal: AbortSignal, botUsername: string | null) => Promise<void> | void;
}
interface View {
  owner: string;
  available: boolean | null;
  intent: TelegramCreateIntent | null;
  telegramUrl: string | null;
  loading: boolean;
  busy: boolean;
  error: string | null;
  refreshed: boolean;
  confirmationAttempted: boolean;
  needsReconciliation: boolean;
}
const POLL_MS = 3000;
/** The longest wait between reads while they keep failing (doubling from POLL_MS). */
const RETRY_MAX_MS = 30_000;
/** The server's setup window (MANAGED_INTENT_TTL_MS), which also bounds a longer expiry the server might send. */
const MAX_PENDING_MS = 30 * 60_000;
const ID = /^[A-Za-z0-9_-]{16,64}$/;
const storageKey = (owner: string) => `merrymen.telegram.create.v1:${owner}`;
const initial = (owner: string): View => ({ owner, available: null, intent: null, telegramUrl: null, loading: true, busy: false, error: null, refreshed: false, confirmationAttempted: false, needsReconciliation: false });
const pending = (intent: TelegramCreateIntent | null) => !!intent && ["waiting_telegram", "waiting_bot", "confirm"].includes(intent.status);

function intentFrom(value: unknown): TelegramCreateIntent {
  if (!value || typeof value !== "object") throw new Error("Invalid setup");
  const i = value as Record<string, unknown>;
  if (typeof i.id !== "string" || !ID.test(i.id) || !["waiting_telegram", "waiting_bot", "confirm", "connected", "expired", "cancelled", "error"].includes(String(i.status)) || !Number.isSafeInteger(i.expiresAt) || Number(i.expiresAt) <= 0 || (i.botUsername !== null && (typeof i.botUsername !== "string" || !/^[A-Za-z0-9_]{2,29}bot$/i.test(i.botUsername))) || (i.botId !== null && (typeof i.botId !== "string" || !/^\d{1,20}$/.test(i.botId)))) throw new Error("Invalid setup");
  if ((i.status === "confirm" || i.status === "connected") && (!i.botUsername || !i.botId)) throw new Error("Missing bot identity");
  return { id: i.id, status: i.status as IntentStatus, expiresAt: Number(i.expiresAt), botUsername: i.botUsername as string | null, botId: i.botId as string | null };
}

/** Only the official Telegram manager deep link is opened; the browser never receives a bot token. */
function telegramLink(value: unknown): string {
  if (typeof value !== "string") throw new Error("Missing Telegram link");
  const url = new URL(value);
  const keys = [...url.searchParams.keys()];
  if (url.protocol !== "https:" || url.hostname !== "t.me" || url.port || url.username || url.password || url.hash || !/^\/[A-Za-z0-9_]{2,29}bot$/i.test(url.pathname) || keys.length !== 1 || keys[0] !== "start" || !/^[A-Za-z0-9_-]{1,64}$/.test(url.searchParams.get("start") ?? "")) throw new Error("Invalid Telegram link");
  return url.href;
}

function failure(error: unknown): string {
  if (error instanceof RequestError) {
    if (error.status === 401) return "Sign in again to create a Telegram bot.";
    if (error.status === 403) return "Your signed-in account changed. Reload Settings before continuing.";
    if (error.status === 409) return "This setup changed. Refresh Settings before trying again.";
    if (error.status === 503) return "Bot creation isn't available right now. You can connect an existing bot below.";
  }
  return "Couldn't check Telegram setup. Try again.";
}

export type TelegramCreatePhase =
  | "signed-out" | "has-bot" | "checking" | "failed" | "unsure" | "waiting"
  | "confirm" | "connected" | "ready" | "unavailable";

export type TelegramCreate = ReturnType<typeof useTelegramCreate>;

export function useTelegramCreate({ owner: suppliedOwner, hasBot, disabled = false, onActiveChange, onAvailableChange, onConnected, onIntentMissing }: TelegramCreateProps) {
  const owner = /^0x[0-9a-f]{40}$/i.test(suppliedOwner ?? "") ? suppliedOwner!.toLowerCase() : "";
  const [view, setView] = useState<View>(() => initial(owner));
  const [attempt, setAttempt] = useState(0);
  const [refreshAttempt, setRefreshAttempt] = useState(0);
  const ownerRef = useRef(owner);
  ownerRef.current = owner;
  const viewRef = useRef(view);
  viewRef.current = view;
  const callbacks = useRef({ onActiveChange, onAvailableChange, onConnected, onIntentMissing });
  callbacks.current = { onActiveChange, onAvailableChange, onConnected, onIntentMissing };
  const controllers = useRef(new Set<AbortController>());
  /** Polls and browser wake events share one read: only its latest answer can land. */
  const readController = useRef<AbortController | null>(null);
  const popups = useRef(new Set<Window>());
  const priorOwner = useRef(owner);
  const deadline = useRef<{ id: string; at: number } | null>(null);
  /** Reads of a pending setup that failed in a row; the next waits longer for each. */
  const failures = useRef(0);
  const current = view.owner === owner ? view : initial(owner);
  const active = current.loading || current.busy || current.needsReconciliation || pending(current.intent) || (current.confirmationAttempted && !current.refreshed) || (current.intent?.status === "connected" && !current.refreshed);

  function controller() { const ctl = new AbortController(); controllers.current.add(ctl); return ctl; }
  function valid(ctl: AbortController, scope: string) { return !ctl.signal.aborted && ownerRef.current === scope; }
  function patch(scope: string, changes: Partial<View>) { if (ownerRef.current === scope) setView(previous => previous.owner === scope ? { ...previous, ...changes } : previous); }
  function remember(scope: string, id: string | null) {
    try { if (id) localStorage.setItem(storageKey(scope), id); else localStorage.removeItem(storageKey(scope)); } catch { /* The current flow still works without browser storage. */ }
  }
  function remembered(scope: string): string | null {
    try { return localStorage.getItem(storageKey(scope)); } catch { return null; }
  }
  function until(intent: TelegramCreateIntent) {
    if (deadline.current?.id !== intent.id) deadline.current = { id: intent.id, at: Math.min(intent.expiresAt, Date.now() + MAX_PENDING_MS) };
    return Math.min(deadline.current.at, intent.expiresAt);
  }
  /**
   * READ THIS BROWSER'S SETUP, AND LET GO OF IT ONLY ONCE SETTINGS SAYS WHAT
   * WAS SAVED.
   *
   * A setup the server no longer offers is gone in one of three ways: its row
   * is missing (404), creation has been switched off or is not ready, so the
   * server answers without it, or it reads back expired or cancelled. #284
   * handled only the first. The second threw "Setup changed" and left Save
   * disabled for good, retry or not, in any browser holding an id from before
   * the switch; the third kept the dead id in storage, to be read again on
   * every visit.
   *
   * A row that is gone, or one that ended after this tab asked to confirm, may
   * still have saved a bot (the row can expire after a confirmation commits,
   * and a lost response says nothing either way). So Settings is read back
   * first (onIntentMissing), which also drops an older manual token draft that
   * would overwrite that bot, and only then is the id forgotten and Save
   * released. A failed readback keeps both. A local timeout also requires
   * reconciliation: Telegram may have connected the bot while this tab slept.
   * An explicit server end with no uncertain write is forgotten at once.
   */
  async function read(scope: string, id: string | null, ctl: AbortController) {
    // A wake can overlap a poll, or another wake (pageshow + visibilitychange).
    // Cancel only the previous request, not its polling controller/timers.
    readController.current?.abort();
    const readCtl = controller();
    readController.current = readCtl;
    const abortRead = () => readCtl.abort();
    ctl.signal.addEventListener("abort", abortRead, { once: true });
    if (ctl.signal.aborted) readCtl.abort();
    const currentRead = () => valid(ctl, scope) && valid(readCtl, scope);
    try {
      const ask = async (withId: string | null) => {
        const params = new URLSearchParams({ owner: scope });
        if (withId) params.set("intent", withId);
        const data = await requestJson<{ available: unknown; intent?: unknown }>(`/api/telegram/create?${params}`, { signal: readCtl.signal });
        if (typeof data.available !== "boolean") throw new Error("Invalid availability");
        const found = withId && data.intent ? intentFrom(data.intent) : null;
        if (found && found.id !== withId) throw new Error("Setup changed");
        return { available: data.available, intent: found };
      };
      let answer: Awaited<ReturnType<typeof ask>> | null = null;
      try { answer = await ask(id); }
      catch (error) { if (!currentRead() || !id || !(error instanceof RequestError) || error.status !== 404) throw error; }
      if (!currentRead()) return;
      const prior = viewRef.current.owner === scope ? viewRef.current : null;
      const intent = answer?.intent ?? null;
      const ended = intent?.status === "expired" || intent?.status === "cancelled";
      const locallyExpired = prior?.needsReconciliation && prior.intent?.status === "expired";
      if (id && (!intent || (ended && (prior?.confirmationAttempted || locallyExpired)))) {
        patch(scope, { needsReconciliation: true, busy: true });
        await callbacks.current.onIntentMissing(scope, readCtl.signal, intent?.botUsername ?? prior?.intent?.botUsername ?? null);
        if (!currentRead()) return;
        if (!answer) { answer = await ask(null); if (!currentRead()) return; }
        remember(scope, null); deadline.current = null;
        patch(scope, { available: answer.available, intent, loading: false, busy: false, needsReconciliation: false, error: null, telegramUrl: null, confirmationAttempted: false });
        return;
      }
      if (ended) { remember(scope, null); deadline.current = null; }
      else if (intent) remember(scope, intent.id);
      patch(scope, { available: answer!.available, intent, loading: false, needsReconciliation: false, error: null });
    } catch (error) {
      if (currentRead()) throw error;
    } finally {
      ctl.signal.removeEventListener("abort", abortRead);
      controllers.current.delete(readCtl);
      if (readController.current === readCtl) readController.current = null;
    }
  }

  useEffect(() => {
    if (priorOwner.current !== owner) { remember(priorOwner.current, null); deadline.current = null; priorOwner.current = owner; }
    const old = viewRef.current.owner === owner ? viewRef.current : initial(owner);
    setView({ ...old, owner, loading: true, error: null });
    if (!owner) { setView({ ...initial(owner), loading: false }); return; }
    let id = old.intent?.id ?? null;
    try { const saved = localStorage.getItem(storageKey(owner)); if (!id && saved) { if (ID.test(saved)) id = saved; else remember(owner, null); } } catch { /* No stored intent. */ }
    if (hasBot && !id) { setView({ ...initial(owner), loading: false }); return; }
    if (id) { patch(owner, { needsReconciliation: true }); callbacks.current.onActiveChange?.(true); }
    const ctl = controller();
    // A check that failed outright cannot vouch for creation either: report
    // it unavailable so Settings opens the manual path beside "Try again".
    void read(owner, id, ctl).catch(error => { if (valid(ctl, owner)) patch(owner, { loading: false, busy: false, error: failure(error), available: false }); }).finally(() => controllers.current.delete(ctl));
    return () => { for (const active of controllers.current) active.abort(); controllers.current.clear(); for (const popup of popups.current) popup.close(); popups.current.clear(); };
  }, [owner, attempt]);

  useEffect(() => {
    callbacks.current.onActiveChange?.(!!active);
  }, [active]);
  const availability = owner ? current.available : false;
  useEffect(() => {
    callbacks.current.onAvailableChange?.(availability);
  }, [availability]);
  useEffect(() => () => { for (const ctl of controllers.current) ctl.abort(); controllers.current.clear(); for (const popup of popups.current) popup.close(); popups.current.clear(); callbacks.current.onActiveChange?.(false); }, []);

  const intent = current.intent;
  /**
   * POLLED UNTIL IT ENDS, "confirm" INCLUDED. The bot can now be connected,
   * or turned down, from the manager's own buttons in Telegram, so a page
   * showing Connect keeps reading too: a connection made there reads back
   * "connected" and Settings is refreshed as for one made here. confirm()
   * stops this loop before it asks, so a read from before its answer cannot
   * put "confirm" back over "connected"; and while it (or cancel) is still
   * asking, a poll waits its turn.
   *
   * A FAILED READ IS NOT THE END. A 502/503 during a deploy, or a fetch a
   * phone killed while this tab slept, used to stop every later read: a bot
   * then connected in Telegram was never seen here, and at this tab's
   * deadline the page said the setup expired. So the error is shown and the
   * reads go on, further apart each time (up to RETRY_MAX_MS); the first one
   * that works clears it.
   */
  useEffect(() => {
    if (!intent || !pending(intent) || !owner || current.loading) return;
    const ctl = controller();
    let timer: ReturnType<typeof setTimeout>;
    const backoff = () => Math.min(POLL_MS * 2 ** failures.current, RETRY_MAX_MS);
    const expire = setTimeout(() => {
      if (!valid(ctl, owner)) return;
      ctl.abort();
      // Telegram can have connected the bot while this tab was asleep or
      // offline. Our clock alone cannot release Save over an older token draft.
      patch(owner, { intent: { ...intent, status: "expired" }, needsReconciliation: true, error: null, busy: false });
    }, Math.max(0, until(intent) - Date.now()));
    const poll = async () => {
      if (!valid(ctl, owner)) return;
      if (viewRef.current.owner === owner && viewRef.current.busy) { timer = setTimeout(poll, POLL_MS); return; }
      try { await read(owner, intent.id, ctl); failures.current = 0; if (valid(ctl, owner)) timer = setTimeout(poll, POLL_MS); }
      catch (error) { if (valid(ctl, owner)) { failures.current++; patch(owner, { busy: false, error: failure(error) }); timer = setTimeout(poll, backoff()); } }
    };
    timer = setTimeout(poll, current.error ? backoff() : POLL_MS);
    return () => { ctl.abort(); controllers.current.delete(ctl); clearTimeout(timer); clearTimeout(expire); };
  }, [owner, intent?.id, intent?.status, intent?.expiresAt, current.error, current.loading]);

  /**
   * BACK FROM TELEGRAM. A phone puts this tab to sleep while its owner is in
   * Telegram, making and maybe connecting the bot there, and a sleeping tab's
   * timers fire late: the next poll up to a minute after it wakes, or this
   * tab's own deadline first, which would say "expired" over a bot that was
   * connected. So coming back into view reads the setup at once: one still
   * underway, or one this tab marked expired by its own clock (its id is
   * still stored: an expiry the server reported is forgotten, and not asked
   * about again). Also after a read that failed while it slept: that error
   * is exactly what a frozen tab's killed fetch leaves behind.
   */
  useEffect(() => {
    if (!owner) return;
    const wake = () => {
      if (document.visibilityState === "hidden") return;
      const seen = viewRef.current, it = seen.intent;
      if (seen.owner !== owner || !it || seen.loading || seen.busy || (seen.needsReconciliation && it.status !== "expired")) return;
      if (!pending(it) && !(it.status === "expired" && remembered(owner) === it.id)) return;
      const ctl = controller();
      void read(owner, it.id, ctl).then(() => { failures.current = 0; }, error => { if (valid(ctl, owner)) patch(owner, { busy: false, error: failure(error) }); }).finally(() => controllers.current.delete(ctl));
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    return () => { document.removeEventListener("visibilitychange", wake); window.removeEventListener("pageshow", wake); };
  }, [owner]);

  /**
   * CONNECTED: SETTINGS IS READ BACK BEFORE SAVE IS RELEASED. A connection
   * this tab confirmed must read back as saved (onConnected: that bot,
   * switched on); anything less keeps the hold, with Refresh Settings.
   *
   * One this tab never confirmed (made with Telegram's Connect, or found under
   * a stored id whose tab closed before it saw the end) can have been switched
   * off, removed or replaced since, from another device, and then never reads
   * back as that bot: requiring it held Save on every visit, with nothing to
   * clear it. So when that check fails, Settings is read back as it is now
   * (onIntentMissing, with no bot to require), and then the id is forgotten
   * and Save released: the setup is over, and what Settings holds is what it
   * shows. Only a failed readback keeps the hold.
   */
  useEffect(() => {
    if (!intent || intent.status !== "connected" || current.refreshed || !owner) return;
    const ctl = controller();
    const confirmedHere = current.confirmationAttempted;
    patch(owner, { busy: true, error: null });
    const settle = (changes: Partial<View>) => {
      if (!valid(ctl, owner)) return;
      remember(owner, null);
      patch(owner, { busy: false, confirmationAttempted: false, error: null, ...changes });
    };
    void Promise.resolve().then(() => callbacks.current.onConnected(owner, ctl.signal, intent.botUsername!)).then(() => settle({ refreshed: true }), async error => {
      if (confirmedHere || !valid(ctl, owner)) throw error;
      await callbacks.current.onIntentMissing(owner, ctl.signal, null);
      settle({ intent: null, telegramUrl: null });
    }).catch(() => { if (valid(ctl, owner)) patch(owner, { busy: false, error: "The bot was connected, but Settings couldn't refresh. Refresh Settings before saving other changes." }); }).finally(() => controllers.current.delete(ctl));
    return () => { ctl.abort(); controllers.current.delete(ctl); };
  }, [owner, intent?.id, intent?.status, refreshAttempt]);

  async function begin() {
    if (!owner || disabled || current.busy || current.needsReconciliation || current.confirmationAttempted || current.available !== true || hasBot) return;
    // Open during the click's user activation, before the request awaits. A
    // blocked popup still gets the ordinary validated Open Telegram link.
    let popup: Window | null = null;
    try { popup = window.open("about:blank", "_blank"); if (popup) { popup.opener = null; popups.current.add(popup); } } catch { popup = null; }
    const ctl = controller();
    callbacks.current.onActiveChange?.(true);
    patch(owner, { busy: true, error: null });
    try {
      const data = await requestJson<{ intent: unknown; telegramUrl: unknown }>("/api/telegram/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "begin", owner }), signal: ctl.signal });
      if (!valid(ctl, owner)) return;
      const next = intentFrom(data.intent), url = telegramLink(data.telegramUrl);
      if (!pending(next) || next.expiresAt <= Date.now()) throw new Error("Expired setup");
      remember(owner, next.id);
      patch(owner, { intent: next, telegramUrl: url, refreshed: false, confirmationAttempted: false });
      if (popup) { try { popup.location.replace(url); } catch { popup.close(); } popups.current.delete(popup); popup = null; }
    } catch (error) { if (valid(ctl, owner)) patch(owner, { error: failure(error) }); }
    finally { if (popup) { popup.close(); popups.current.delete(popup); } controllers.current.delete(ctl); if (valid(ctl, owner)) patch(owner, { busy: false }); }
  }
  async function confirm() {
    if (!owner || disabled || current.busy || !intent || intent.status !== "confirm" || !intent.botId || hasBot || until(intent) <= Date.now()) return;
    // No read from before this answer may land after it (the poll above).
    for (const ctl of controllers.current) ctl.abort();
    controllers.current.clear();
    const ctl = controller();
    patch(owner, { busy: true, error: null, confirmationAttempted: true });
    try {
      const data = await requestJson<{ intent: unknown }>("/api/telegram/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "confirm", owner, intentId: intent.id, botId: intent.botId }), signal: ctl.signal });
      if (!valid(ctl, owner)) return;
      const next = intentFrom(data.intent);
      if (next.id !== intent.id || next.botId !== intent.botId || next.status !== "connected") throw new Error("Setup changed");
      patch(owner, { intent: next, telegramUrl: null });
    } catch (error) { if (valid(ctl, owner)) patch(owner, { error: failure(error) }); }
    finally { controllers.current.delete(ctl); if (valid(ctl, owner)) patch(owner, { busy: false }); }
  }
  async function cancel() {
    if (!owner || disabled || current.busy || !intent) return;
    for (const ctl of controllers.current) ctl.abort();
    controllers.current.clear();
    const ctl = controller();
    patch(owner, { busy: true, error: null });
    try {
      const data = await requestJson<{ intent: unknown }>("/api/telegram/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "cancel", owner, intentId: intent.id }), signal: ctl.signal });
      if (!valid(ctl, owner)) return;
      const next = intentFrom(data.intent);
      if (next.id !== intent.id || !["connected", "cancelled", "expired"].includes(next.status)) throw new Error("Setup changed");
      if (next.status === "connected") patch(owner, { intent: next, telegramUrl: null });
      else { remember(owner, null); patch(owner, { intent: null, telegramUrl: null, confirmationAttempted: false, needsReconciliation: false }); }
    } catch (error) { if (valid(ctl, owner)) patch(owner, { error: failure(error) }); }
    finally { controllers.current.delete(ctl); if (valid(ctl, owner)) patch(owner, { busy: false }); }
  }

  const ended = intent && ["expired", "cancelled", "error"].includes(intent.status);
  /**
   * WHERE THE SETUP STANDS, checked in the order Home's one button has always
   * checked it. "checking" is said twice on purpose: a first look, and a wait
   * for Settings to say what was saved.
   */
  const phase: TelegramCreatePhase =
    !owner ? "signed-out"
      : hasBot && !intent && !current.needsReconciliation ? "has-bot"
        : current.loading ? "checking"
          : current.error ? "failed"
            : ended && (current.confirmationAttempted || current.needsReconciliation) ? "unsure"
              : current.needsReconciliation ? "checking"
                : intent && ["waiting_telegram", "waiting_bot"].includes(intent.status) ? "waiting"
                  : intent?.status === "confirm" ? "confirm"
                    : intent?.status === "connected" ? "connected"
                      : current.available === true ? "ready"
                        : "unavailable";

  // From inside the drawing, with the same bodies.
  /** Try again: a connected bot reads Settings back again, anything else asks for the setup again. */
  const tryAgain = () => intent?.status === "connected" ? setRefreshAttempt(n => n + 1) : setAttempt(n => n + 1);
  /** Check setup: ask the server once more what became of it. */
  const checkSetup = () => setAttempt(n => n + 1);

  return {
    owner, view, setView, attempt, setAttempt, refreshAttempt, setRefreshAttempt, ownerRef, viewRef, callbacks,
    controllers, readController, popups, priorOwner, deadline, failures, current, active, controller, valid, patch,
    remember, remembered, until, read, availability, intent, begin, confirm, cancel, ended, phase, tryAgain,
    checkSetup,
  };
}
