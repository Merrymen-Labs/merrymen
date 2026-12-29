"use client";
/**
 * THE TALK WITH YOUR OWN AGENT, WITHOUT ITS DRAWING.
 *
 * Everything the old chat screen knew above its `return`, moved word for word:
 * the draft, the card waiting for a yes, what the agent holds and last did, why
 * it is not trading, whether its strategy needs $MERRYMEN, and when the thread
 * follows the newest line. The conversation itself is the controller's
 * (terminal/chat-controller.ts), and a yes is carried out by confirmWith.ts.
 * The handlers that sat inside the drawing are named at the end, with the same
 * bodies.
 */
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type SyntheticEvent } from "react";
import { ENERGY_NOTICE_PREFIX, isOwnerActionRule, type EnergyStatus } from "@merrymen/core";
import type { TierView } from "@/app/api/tier/route";
import type { CommandArg } from "@/lib/chat-commands";
import { blockerAdvice } from "@/lib/live-blocker";
import type { OrderReceipt } from "@/lib/order-state";
import { dailyChange, positionsOf, type ChatMessage } from "@/terminal/account";
import type { ChatContext, ChatController } from "@/terminal/chat-controller";
import { chatChips, fillParts, refocusAfterSend } from "@/terminal/chat-thread";
import { energyRemedies, energyView, workerSaysFull } from "@/terminal/energy-view";
import type { LiveMine, LiveToken } from "@/terminal/live";
import { pausedRecovery, recoveryAutonomy } from "@/terminal/recovery-view";
import { isCircleStrategyId } from "@/terminal/strategy";
import { loadTier } from "@/terminal/tier";
import { notRunningNote } from "@/terminal/worker-stale";
import { confirmWith } from "./confirmWith";
import { oneName } from "./shared-name";

/** What a line of the thread shows beside its words: the order's receipt, and the trade on its card. */
export function lineFacts(m: ChatMessage) {
  const receipt: OrderReceipt | null | undefined = m.order?.receipt;
  // ONE LINE, ONE FIGURE. A receipt joined to its fill shows the worker's
  // figure on the card too: for a sell the tape's size is the order's, and the
  // receipt's is what the fill returned.
  const trade = m.trade && receipt && receipt.usdgActual !== null ? { ...m.trade, sizeUsdg: receipt.usdgActual } : m.trade;
  return { receipt, trade };
}

/** The same for a line whose role is "event". */
export function eventFacts(m: ChatMessage) {
  // Something that HAPPENED — one of the agent's own fills, off the tape.
  // Templated from its row, so the same words the receipt would use.
  const parts = m.trade ? fillParts(m.trade) : null;
  const side = parts ? parts.side : (m.side ?? null);
  return { parts, side };
}

export type Talk = ReturnType<typeof useTalk>;

export function useTalk({
  mine,
  tokens,
  perTrade,
  perDay,
  stopped,
  chat,
  liveBlocker,
  staleBlocker,
  energy,
  chainId,
  followTradeLinks = false,
  routePath,
}: {
  mine: LiveMine;
  tokens: LiveToken[];
  perTrade: number | null;
  perDay: number | null;
  stopped: boolean;
  /** The one conversation, from useShell. */
  chat: ChatController;
  /** What stops this agent trading for real, as its worker said it; null is no news. */
  liveBlocker?: string | null;
  /** That verdict is about a key the owner has since replaced. */
  staleBlocker?: boolean;
  /** Null or absent is "not said yet", never zero. */
  energy?: EnergyStatus | null;
  chainId?: number | null;
  /** Only the route's own talk follows #trades; a floating one stays independent. */
  followTradeLinks?: boolean;
  routePath?: string;
}) {
  const ask = chat.draft;
  const setAsk = chat.setDraft;
  /**
   * THE ONE THING THE AGENT HAS ASKED PERMISSION TO DO.
   *
   * Deliberately NOT part of a message. The thread is persisted to this
   * browser, and a confirmation card restored from storage would be an offer to
   * act, made by nobody, on a page the owner reopened days later. The
   * controller holds it in memory only, and the next message clears it.
   */
  const pending: { id: string; args: Record<string, CommandArg> } | null = chat.proposal;
  const setPending = chat.setProposal;
  /** The card is being carried out — the controller's, so every screen drawing it agrees. */
  const running = chat.confirming;
  const [expanded, setExpanded] = useState(false);
  const [view, setView] = useState<"positions" | "trades">("positions");
  const linkedPortfolio = useRef(false);
  const portfolioMounted = useRef(false);
  const portfolioOpener = useRef<HTMLElement | null>(null);
  const portfolioSummary = useRef<HTMLButtonElement>(null);
  const viewport = useRef<HTMLElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const portfolio = useRef<HTMLDialogElement>(null);
  const follow = useRef(true);
  const [away, setAway] = useState(false);
  /**
   * This account standing against the Circle rule, read from the chain.
   *
   * Fetched here rather than derived from an event: an event ages out of the
   * feed window, and a permanent condition must not stop being reported because
   * the log moved on.
   */
  const [tier, setTier] = useState<TierView | null>(null);
  useEffect(() => {
    void loadTier().then(setTier);
  }, []);
  const scrollLatest = () => {
    const node = viewport.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
    follow.current = true;
    setAway(false);
  };
  useLayoutEffect(() => {
    if (follow.current) scrollLatest();
  }, [chat.messages.length, chat.streaming, chat.sending]);
  useLayoutEffect(() => {
    const node = input.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(120, node.scrollHeight)}px`;
  }, [ask, !!mine]);
  useEffect(() => {
    const node = input.current;
    if (!node) return;
    let width = node.getBoundingClientRect().width;
    const observer = new ResizeObserver(() => {
      const nextWidth = node.getBoundingClientRect().width;
      if (nextWidth === width) return;
      width = nextWidth;
      node.style.height = "auto";
      node.style.height = `${Math.min(120, node.scrollHeight)}px`;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [!!mine]);
  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const observer = new ResizeObserver(() => {
      if (follow.current) scrollLatest();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  // The owner shortcut opens the existing portfolio, with all of its normal
  // evidence and export gates. Hash history controls only a linked opening;
  // browsing to an unrelated anchor must not close a manually opened panel.
  useEffect(() => {
    if (!followTradeLinks) return;
    const syncPortfolio = () => {
      const requested = ["/agent", "/chat"].includes(window.location.pathname) && window.location.hash === "#trades";
      if (requested) {
        linkedPortfolio.current = true;
        setView("trades");
        setExpanded(true);
      } else if (linkedPortfolio.current) {
        linkedPortfolio.current = false;
        setExpanded(false);
      }
    };
    syncPortfolio();
    window.addEventListener("hashchange", syncPortfolio);
    window.addEventListener("popstate", syncPortfolio);
    return () => {
      window.removeEventListener("hashchange", syncPortfolio);
      window.removeEventListener("popstate", syncPortfolio);
    };
  }, [followTradeLinks, routePath]);
  const closePortfolio = () => {
    linkedPortfolio.current = false;
    setExpanded(false);
    if (followTradeLinks && ["/agent", "/chat"].includes(window.location.pathname) && window.location.hash === "#trades") {
      // Keep query parameters and Next's history state, and do not add another
      // Back stop. A later mount must not reopen a panel the owner dismissed.
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
  };
  useEffect(() => {
    const dialog = portfolio.current;
    if (!dialog) return;
    if (expanded && !dialog.open) {
      const focused = document.activeElement;
      portfolioOpener.current = focused instanceof HTMLElement && focused !== document.body && !dialog.contains(focused)
        ? focused : portfolioSummary.current;
      dialog.showModal();
    }
    if (!expanded) {
      if (dialog.open) dialog.close();
      const opener = portfolioOpener.current;
      portfolioOpener.current = null;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    }
  }, [expanded]);
  useEffect(() => {
    portfolioMounted.current = true;
    const dialog = portfolio.current;
    return () => {
      portfolioMounted.current = false;
      if (dialog?.open) dialog.close();
      if (portfolioOpener.current?.isConnected) portfolioOpener.current.focus({ preventScroll: true });
    };
  }, []);
  // App mounts this screen only after it has a confirmed agent and a readable
  // owner book. Loading and failed account reads remain on AccountEntry; neither
  // is evidence that the owner has no agent.
  /**
   * THE WORKER'S WORD ON ENERGY, and what the desk makes of it (energy-view.ts).
   *
   * `workerSaysFull` also stands the Circle banner down. /api/tier caches a
   * balance for ten minutes; the worker reads the same combined balance every
   * tick. Right after a top-up the two disagree, and it is the worker — the
   * process that actually runs or idles the strategy — that is current.
   */
  const recovery = pausedRecovery(mine.recovery);
  const displayedAutonomy = recoveryAutonomy(mine.autonomy, recovery);
  const energyNow = energyView(recovery ? null : energy, Date.now() / 1000);
  const remedies = energyRemedies(energy, chainId);
  /**
   * Has this owner chosen a strategy their tier will not run?
   *
   * Both halves have to be known: an unread tier is not a locked one, so the
   * banner stays away until the chain has actually answered. `bonusStrategies`
   * is the tier's own field, so a future tier that unlocks these needs no
   * change here.
   */
  const circleLocked =
    !recovery && isCircleStrategyId(mine.glance.id) && tier !== null && tier.why !== "sign-in" && !tier.bonusStrategies &&
    !workerSaysFull(energy);
  /**
   * THE SAME SENTENCE ONCE. The worker writes one dated warn event the first
   * time a day's allowance runs out ("Energy spent for 27 Sep (UTC): …"), and
   * that is the newest warn in the feed for the rest of the day. While the
   * energy panel below is already saying it, the notice slot would only repeat
   * it — so that one notice steps aside, and every other notice still shows.
   */
  const notice =
    mine.notice &&
    !(energyNow.kind !== "none" && energyNow.spent && mine.notice.message.startsWith(ENERGY_NOTICE_PREFIX))
      ? mine.notice
      : null;
  const positions = positionsOf(mine);
  const trades = mine.moves
    .filter((t) => t.action === "buy" || t.action === "sell")
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const latest = trades[0];
  const latestToken = tokens.find(
    (t) => t.symbol.toUpperCase() === latest?.symbol?.toUpperCase(),
  );
  const change = dailyChange(mine);
  /**
   * IS IT TRADING RIGHT NOW, as this screen says it everywhere at once — the
   * chat's context, the agent's own first line and the questions offered.
   *
   * `stopped` comes from `mode` alone, and `mode` is the last thing a worker
   * said: a worker that went quiet while LIVE stays "not stopped" forever. So
   * the pill said NOT RUNNING while the agent's line below it offered "my
   * latest recorded trade", and the chat was told `stopped: false` beside
   * `workerStatus: "NOT RUNNING"` — two answers to one question, and the model
   * free to pick the wrong one. The prop keeps its meaning for every other
   * reader; this screen asks the displayed verdict too.
   */
  const notTrading = stopped || recovery !== null || displayedAutonomy.state === "not-running";
  // WHAT IT ACTUALLY HOLDS, and everything else it is told — built in
  // chat-payload.ts by the controller, from this screen's own view of it.
  const context: ChatContext = { mine, liveBlocker: recovery ? null : liveBlocker, perTrade, perDay, stopped: notTrading };
  /**
   * ASK, AND SHOW IT AT ONCE.
   *
   * The owner's line and a typing bubble appear the moment they press send,
   * and the composer clears — the reply streams into the bubble as it is
   * written (chat-controller.ts). It used to wait for a settings GET and then
   * the whole reply before anything moved, and cleared the draft only on
   * success.
   *
   * THE CURSOR GOES BACK ONLY WITH A MOUSE. Refocusing the textarea on a phone
   * reopens the keyboard, and the answer arrived underneath it.
   */
  const send = async (question: string) => {
    if (!question.trim() || chat.sending) return;
    follow.current = true;
    await chat.send(question, context);
    if (refocusAfterSend(window)) input.current?.focus();
  };
  const { orderLost, placeOrder, confirm } = confirmWith(chat);

  const blocked = blockerAdvice(liveBlocker);
  /**
   * DO NOT REPEAT A VERDICT ABOUT A KEY THE OWNER HAS ALREADY REPLACED.
   *
   * The desktop banner gets this from `autonomyOf`, which this screen never
   * touches — it reads the raw rule string — so the same fact has to be applied
   * here or the phone keeps showing the stale panel that started all of this.
   * Deliberately wrapping the RENDER rather than folding it into `blocked`
   * above, which `live-blocker.test.ts` pins literally as the child's verdict
   * arriving unmodified.
   *
   * ONLY A VERDICT ABOUT THE KEY. `staleBlocker` is now the bare fact — signed
   * since the worker last spoke — and a signature says nothing about ETH or
   * USDG, so "your agent has no ETH" stays up through a re-sign exactly as the
   * verdict's own CHECKING arm keeps it (`isOwnerActionRule`). This used to
   * come for free from `state === "checking"`, and stopped doing so the day a
   * silent worker could answer NOT RUNNING instead.
   */
  const blockerIsStale = staleBlocker === true && isOwnerActionRule(liveBlocker);
  /**
   * AN EXPIRED KEY, SAID ON THE SCREEN ITS OWNER OPENS.
   *
   * The desktop has rendered this banner from the verdict for a long time; the
   * desk reads the worker's raw rule, and an expired agent has none — it is
   * retired before the rail is assessed — so the desk said nothing about it, or
   * worse, kept showing whatever blocker was on record before it expired.
   *
   * FROM THE VERDICT, NOT A RULE OF OUR OWN. There is no `expired` advice and
   * no invented `liveBlocker`: that field carries the worker's word, and mixing
   * ours into it is how two surfaces end up disagreeing. And from
   * `displayedAutonomy`, so a recovery hold — which clears the rule — offers no
   * renewal while trading is paused.
   */
  const renewal = displayedAutonomy.rule === "expired" && displayedAutonomy.action ? displayedAutonomy : null;
  const silence = notRunningNote(displayedAutonomy);

  const togglePortfolio = () => expanded ? closePortfolio() : setExpanded(true);
  const onPortfolioClose = (event: SyntheticEvent<HTMLDialogElement>) => { if (portfolioMounted.current && !event.currentTarget.open) closePortfolio(); };
  const onPortfolioCancel = (event: SyntheticEvent<HTMLDialogElement>) => { event.preventDefault(); closePortfolio(); };
  const onConversationScroll = () => {
    const node = viewport.current;
    if (!node) return;
    const isAway =
      node.scrollHeight - node.scrollTop - node.clientHeight > 48;
    follow.current = !isAway;
    setAway(isAway);
  };
  /** Fills the composer and nothing else: the owner still presses send, and the buy still needs its card. */
  const askForEnergy = () => setAsk("Get your $MERRYMEN");
  const showTrades = () => {
    setExpanded(true);
    setView("trades");
  };
  /** Ask a failed line's question again; nothing to press while a reply is on its way. */
  const retryOf = (id: string) => chat.sending ? undefined : () => void chat.retry(id, context);
  /** What to ask next. Drawn only while nothing is being answered and no card waits. */
  const chips = () => chatChips({
    liveBlocker: recovery ? null : liveBlocker,
    stopped: notTrading,
    latestSymbol: latest?.symbol ?? null,
    latestCalled: latest ? oneName(latest.symbol, latest.displayName ?? null) : null,
    holding: positions.map((p) => p.symbol),
    lastAgent: [...chat.messages].reverse().find((m) => m.role === "agent" && !m.failed)?.text ?? null,
    perTrade,
    ceiling: chat.ceiling,
  });
  const onComposerSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    send(ask);
  };
  const onComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.nativeEvent.isComposing &&
      e.keyCode !== 229
    ) {
      e.preventDefault();
      send(ask);
    }
  };

  return {
    ask, setAsk, pending, setPending, running, expanded, setExpanded, view, setView, linkedPortfolio, portfolioMounted,
    portfolioOpener, portfolioSummary, viewport, input, portfolio, follow, away, setAway, tier, scrollLatest,
    closePortfolio, recovery, displayedAutonomy, energyNow, remedies, circleLocked, notice, positions, trades, latest,
    latestToken, change, notTrading, context, send, orderLost, placeOrder, confirm, blocked, blockerIsStale, renewal,
    silence, togglePortfolio, onPortfolioClose, onPortfolioCancel, onConversationScroll, askForEnergy, showTrades,
    retryOf, chips, onComposerSubmit, onComposerKeyDown,
  };
}
