import { useState } from "react";
import { Merryman } from "@/merryman/Merryman";
import { useReactions } from "@/merryman/MerrymanHero";
import { moodOf, wordOf, type ChatPhase, type Move } from "@/merryman/mood";
import { useOutfit } from "@/merryman/wardrobe-store";
import type { Autonomy } from "@merrymen/core";
import { Proposals } from "../Proposals";
import { TrencherAnnouncement } from "../TrencherAnnouncement";
import { realTradingHeld } from "@/lib/live-trading-words";
import { badgeOf } from "@/lib/thesis-badge";
import { commandFor } from "@/lib/chat-commands";
import type { ChatController } from "../chat-controller";
import { receiptParts } from "../chat-thread";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  X,
} from "lucide-react";
import { positionFigures, type ChatMessage } from "../account";
import { ageOf, money, pctPts, type LiveMine, type LiveToken } from "../live";
import { positionLabel, tokenForPosition } from "../position-token";
import { strategyName } from "../strategy";
import { Coin, Empty, Face } from "../ui";
import { NameChip } from "../NameChip";
import { BalanceFigure } from "../studio";
import { TradeTokenCard } from "../TradeTokenCard";
import { SwapsTable } from "../SwapsTable";
import { DESK_TAPE_ROWS, isTrade, swapRowsOfDesk } from "../swaps";
import { count } from "@/lib/format";
import type { EnergyStatus } from "@merrymen/core";
import { EnergyNote } from "../EnergyNote";
import { RecoveryNotice } from "../RecoveryNotice";
import { ownerTradeEmptyTitle } from "../recovery-view";
import { eventFacts, lineFacts, useTalk } from "@/world/logic/useTalk";

/** Sentence case for a badge label that is written lower-case by design. */
const capitalise = (w: string) => (w ? w[0]!.toUpperCase() + w.slice(1) : w);

export function Agent({
  mine,
  tokens,
  perTrade,
  perDay,
  stopped,
  chat,
  onToken,
  onDeposit,
  onWithdraw,
  onLimits,
  onResign,
  onSettings,
  liveBlocker,
  staleBlocker,
  energy,
  account,
  owner = null,
  chainId,
  followTradeLinks = false,
  routePath,
}: {
  mine: LiveMine;
  tokens: LiveToken[];
  perTrade: number | null;
  perDay: number | null;
  stopped: boolean;
  /**
   * THE CONVERSATION, owned by App (chat-controller.ts) and only drawn here —
   * so closing this screen no longer ends a reply in flight or an order being
   * followed. The phone tab and the desktop dock draw the same one.
   */
  chat: ChatController;
  onToken: (id: string) => void;
  onDeposit: () => void;
  onWithdraw: () => void;
  onLimits: () => void;
  /** Point at the ONE signing control — see Proposals.tsx. */
  onResign: () => void;
  /**
   * Open Settings, where the Live trading switch lives.
   *
   * Separate from `onResign` because they are opposite errands: one repairs a
   * permission, the other changes a decision. Routing "start live trading" at
   * the signer was the original confusion in miniature.
   */
  onSettings: () => void;
  /**
   * WHAT IS STOPPING THIS AGENT TRADING FOR REAL, as the child resolved it.
   *
   * Null is two answers and neither is a problem: trading for real, or never
   * beaten. See AgentStatus.liveBlocker.
   */
  liveBlocker?: string | null;
  /**
   * True when that verdict was reached about a key the owner has since
   * replaced — `grant.grantedAt > workerAliveAt`.
   *
   * A corrected grant takes up to ~5.5 minutes to reach this screen (the
   * orchestrator's ferry, the child's tick, the mirror, the browser's poll), and
   * for all of it the panel below told an owner who had just re-signed to
   * re-sign. One of them did, repeatedly, and reported the product as broken.
   */
  staleBlocker?: boolean;
  /**
   * THIS AGENT'S ENERGY, as its worker reported it (AgentStatus.energy).
   * Null or absent is "not said yet" — the desk then says nothing about energy
   * rather than guessing, and never renders an unread count as 0.
   */
  energy?: EnergyStatus | null;
  /** The agent's account address in full (grant.smartAccount), for the energy remedy. */
  account?: string | null;
  /** The login this is drawn for (session.address), which every setting saved here names. Null on somebody's own machine. */
  owner?: string | null;
  /** The grant's chain: $MERRYMEN sent to the account only counts on Robinhood Chain. */
  chainId?: number | null;
  /** Only the route's Agent follows #trades; the floating chat stays independent. */
  followTradeLinks?: boolean;
  /** The route may change between /chat and /agent without remounting this screen. */
  routePath?: string;
}) {
  const {
    ask, setAsk, pending, setPending, running, expanded, view, setView, portfolioSummary, viewport, input, portfolio,
    away, tier, scrollLatest, closePortfolio, recovery, displayedAutonomy, energyNow, remedies, circleLocked, notice,
    positions, latest, latestToken, change, notTrading, send, confirm, blocked, blockerIsStale, renewal, silence,
    togglePortfolio, onPortfolioClose, onPortfolioCancel, onConversationScroll, askForEnergy, showTrades, retryOf,
    chips, onComposerSubmit, onComposerKeyDown,
  } = useTalk({ mine, tokens, perTrade, perDay, stopped, chat, liveBlocker, staleBlocker, energy, chainId, followTradeLinks, routePath });
  return (
    <div className="desk-page">
      {/* WHAT IS STOPPING THIS AGENT, ON THE SCREEN ITS OWNER OPENS.
          The sentence existed — status-line.ts has had a testnet branch for
          months — but it renders on /you, and an owner who thinks their agent
          is trading has no reason to go there. Measured on the fleet: ten
          agents on the practice chain and six with a dead policy, every one of
          them showing an ordinary-looking desk while being structurally unable
          to trade. Their owners are the ones reporting "it doesn't trade".
          Only they can fix it — a re-sign needs their signature — so the least
          this screen can do is say so and point at the control. */}
      {renewal && renewal.action && (
        <section className="desk-blocked" role="status">
          <p>{renewal.headline}</p>
          <button type="button" onClick={onResign}>
            {renewal.action.label} →
          </button>
        </section>
      )}
      {/* IN PLACE OF the worker's last blocker, not beside it: an expired
          agent was retired before the rail was assessed, so whatever blocker
          is on record predates the expiry and is no longer the story. */}
      {blocked && !blockerIsStale && !recovery && !renewal && (
        /* AN ALARM ONLY WHEN SOMETHING IS WRONG. This panel is red, and it was
           rendered for every blocker there is — including the one that means
           "your agent is practising, exactly as you asked". An owner who had
           deliberately chosen Paper mode read a red warning telling him his
           agent was blocked, and reasonably concluded the product was broken. */
        <section className={blocked.fault ? "desk-blocked" : "desk-note"} role="status">
          <p>{blocked.say}</p>
          {/* ASK THE ADVICE, DO NOT INFER FROM `funding`. This used to render on
              `!blocked.funding`, which is not the same question and got two rules
              wrong: `no-executor` is ours to fix and was offering the owner a
              signature anyway, and `live-not-enabled` is not broken at all. */}
          {blocked.resign && (
            <button type="button" onClick={onResign}>
              Fix it — re-sign my permission →
            </button>
          )}
          {/* THE ONE CONTROL THAT ACTUALLY CHANGES THIS STATE. Without it the
              screen names a switch and offers no way to reach it, which is the
              shape of the original complaint. */}
          {liveBlocker === "live-not-enabled" && (
            <button type="button" onClick={onSettings}>
              Start live trading →
            </button>
          )}
        </section>
      )}
      {/* SINCE WHEN IT HAS BEEN QUIET, under the NOT RUNNING pill. The neutral
          panel: nothing here is the owner's to fix, and a button would be the
          CHECKING loop again. BELOW any blocker, because that panel still names
          something only the owner can do. Null during a hold (worker-stale.ts). */}
      {silence && (
        <section className="desk-note" role="status">
          <p>{silence}</p>
        </section>
      )}
      {/* A KEY ABOUT TO EXPIRE, while it still works. The neutral panel, never
          the red one: nothing is wrong yet, and a key with two days left trades
          exactly like one with ninety. Gated on the hold here because the
          verdict's chip survives `recoveryAutonomy` — no renewal is offered
          while trading is paused. The words are the verdict's. */}
      {!recovery && displayedAutonomy.expiresSoon && (
        <section className="desk-note" role="status">
          <p>Renewal happens on the wallet page, where revoking the old permission requires network fees.</p>
          <button type="button" onClick={onResign}>
            {displayedAutonomy.expiresSoon.label} →
          </button>
        </section>
      )}
      {/* THE WARNINGS NOBODY HAS EVER SEEN, finally somewhere somebody looks.
          /api/feed has selected the events table for a long time and the
          terminal dropped it: LiveMine had no field for it, and the only
          renderer in the repo is in app/(app)/you/YouClient.tsx, whose route
          returns null. So every gate that reports itself with addEvent() and
          nothing else was invisible by construction — the Circle-strategy
          block, the trencher rail, the discovery credential check. Each one
          turns a blocked agent into a quiet one, which is what an owner
          reports as "it doesn't trade".

          BELOW the blocker banner on purpose. `liveBlocker` is the resolved
          answer to "why can't it trade for real" and outranks a log line; this
          is for everything that has no blocker rule and would otherwise say
          nothing at all. */}
      {/* The notice and the proposals panel used to sit HERE, pinned above the
          conversation. They now scroll with it — see the top of
          `.desk-conversation` below. The blocker stays pinned: it is short, and
          it is the one thing on this screen that must not be scrolled past. */}
      <header className="desk-header">
        {/* HE IS IN THE ROOM. The same merryman as Home, head and shoulders,
            thinking while your question is out and talking while the answer
            streams — the chat controller's own state, nothing guessed. */}
        <DeskMerryman name={mine.name} slug={mine.slug} autonomy={mine.autonomy} recovery={recovery !== null} chat={chat.sending ? (chat.streaming ? "replying" : "thinking") : "idle"} moves={mine.moves} />
        <div>
          <h1>{mine.name}</h1>
          <p>{strategyName(mine.glance.id)}</p>
          {/* An unnamed agent is one of many "Robin"s; this is where its owner
              finds out, and names it in one tap. Renders nothing otherwise. */}
          <NameChip name={mine.name} nameSource={mine.nameSource ?? null} slug={mine.slug} owner={owner} onSettings={onSettings} />
        </div>
        {/* The dot is green for a running agent, so NOT RUNNING never wears it. */}
        <span className={`desk-status ${notTrading ? "paused" : ""}`} title={recovery ? "RECOVERING" : mine.statusLabel ?? "Offline"}>
          <i />
          {/* The verdict in a plain word (merryman/mood.ts wordOf); the core's
              all-caps label stays as the tooltip and in every API answer. */}
          {mine.autonomy ? wordOf(mine.autonomy.state, { recovery: recovery !== null, expired: mine.autonomy.rule === "expired", needsOwner: mine.autonomy.needsOwnerAction }) : "Offline"}
        </span>
      </header>
      <section className="desk-portfolio">
        <button
          type="button"
          className="portfolio-summary"
          ref={portfolioSummary}
          aria-expanded={expanded}
          aria-controls="agent-portfolio"
          onClick={togglePortfolio}
        >
          <div>
            <span className={recovery ? "account-label recovery-balance-label" : "account-label"}>{recovery ? "Last recorded agent balance" : "Agent balance"}</span>
            <strong className="desk-equity">
              <BalanceFigure value={mine.equity} />
            </strong>
            <span className={recovery || mine.chg24 == null ? "meta" : mine.chg24 < 0 ? "down" : "up"}>
              {recovery ? "Reconciliation pending" : mine.chg24 == null
                ? "Daily change unavailable"
                : `${mine.chg24 >= 0 ? "+" : "−"}${money(Math.abs(mine.chg24))}${change == null ? "" : ` (${pctPts(change)})`} today`}
            </span>
          </div>
          <span className="portfolio-toggle">
            Portfolio{" "}
            <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
          </span>
        </button>
        {
          <div className="agent-portfolio-meta">
            <span>
              {recovery && positions.length === 0 ? "Saved positions pending" : <>
                {positions.length}{" "}{recovery ? "saved " : ""}
                {positions.length === 1 ? "position" : "positions"}
              </>}
            </span>
            {mine.glance.cashUsd != null && (
              <span>{recovery ? "Last recorded cash: " : ""}{money(mine.glance.cashUsd)}{recovery ? "" : " cash"}</span>
            )}
          </div>
        }
        <dialog
          ref={portfolio}
          className="portfolio-dialog"
          id="agent-portfolio"
          aria-labelledby="portfolio-title"
          onClose={onPortfolioClose}
          onCancel={onPortfolioCancel}
        >
          <header className="portfolio-dialog-header">
            <div>
              <h2 id="portfolio-title">{recovery ? "Last recorded portfolio" : "Portfolio"}</h2>
              <p>
                {mine.name} · {money(mine.equity)}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close portfolio"
              onClick={closePortfolio}
            >
              <X size={20} />
            </button>
          </header>
          <div className="portfolio-actions">
            <button type="button" onClick={onDeposit}>
              Add funds
            </button>
            <button type="button" onClick={onWithdraw}>
              Withdraw
            </button>
          </div>
          <div className="portfolio-body">
            <div
              className="desk-segments"
              role="group"
              aria-label="Portfolio view"
            >
              <button
                type="button"
                aria-pressed={view === "positions"}
                onClick={() => setView("positions")}
              >
                {recovery ? "Saved positions" : "Positions"} · {recovery && positions.length === 0 ? "—" : positions.length}
              </button>
              <button
                type="button"
                aria-pressed={view === "trades"}
                onClick={() => setView("trades")}
              >
                {/* FILLS AND ORDERS ON THEIR WAY, not refusals — those fold into
                    one line in the list below, and counting them here called
                    thirty ops-cap refusals "Trades · 30". "+" when the tape
                    came back full: there may be more past its end. */}
                Trades · {swapRowsOfDesk(mine.moves).filter(isTrade).length}{mine.moves.length >= DESK_TAPE_ROWS ? "+" : ""}
              </button>
            </div>
            {view === "positions" ? (
              <>
                {positions.length === 0 && (
                  <Empty compact kind="positions" title={recovery ? "Saved positions pending reconciliation." : "No positions reported yet."}/>
                )}
                {positions.map((p) => {
                  const token = tokenForPosition(p, tokens);
                  const label = positionLabel(p);
                  // The value AND the %, never one standing in for the other:
                  // the small line prints the coin's name when it is listed, so
                  // this is the only place on the row the money figure can be.
                  const f = positionFigures(p);
                  return (
                    <button
                      type="button"
                      className="desk-position"
                      key={p.token ?? p.symbol}
                      disabled={!token}
                      onClick={() => token && onToken(token.id)}
                    >
                      <Coin symbol={label.replace(/^\$/, "")} logo={token?.logo ?? ""} />
                      <span>
                        <strong title={p.token ?? undefined}>{label}</strong>
                        {/* The coin's name when it is listed. Not the detail: that is
                            printed on the right now, and would read twice. */}
                        {token?.name ? <small>{token.name}</small> : null}
                      </span>
                      <span>
                        {f.value}
                        {f.pct !== null && <> · <span className={f.tone}>{f.pct}</span></>}
                      </span>
                    </button>
                  );
                })}
                <div className={mine.autonomy.simulated ? "desk-cash is-simulated" : "desk-cash"}>
                  <span>{displayedAutonomy.moneyLabel}</span>
                  <strong>{money(mine.glance.cashUsd ?? null)}</strong>
                </div>
                {mine.glance.vaultUsd != null && (
                  <div className="desk-cash">
                    <span>In vaults</span>
                    <strong>{money(mine.glance.vaultUsd)}</strong>
                  </div>
                )}
              </>
            ) : (
              <div className="desk-trades">
                {/* THE SWAPS TABLE THE PUBLIC PROFILE USES (rules in swaps.ts),
                    with the owner's own dollars. Every refusal is still here
                    and still says why — folded into one line per reason, so
                    thirty ops-cap refusals no longer push the fills away. */}
                <SwapsTable
                  key={account ?? mine.slug ?? mine.name}
                  rows={swapRowsOfDesk(mine.moves)}
                  tokens={tokens}
                  showMoney
                  allowPnlCards
                  tapeFull={mine.moves.length >= DESK_TAPE_ROWS}
                  emptyTitle={ownerTradeEmptyTitle(recovery)}
                  onToken={onToken}
                />
              </div>
            )}
            <button
              type="button"
              className="desk-text-button"
              onClick={onLimits}
            >
              Trading limits{" "}
              <span>
                {money(perTrade)} / trade{" "}
                <ArrowUpRight size={14} aria-hidden="true" />
              </span>
            </button>
          </div>
        </dialog>
      </section>
      <section
        ref={viewport}
        className="desk-conversation"
        aria-label="Agent conversation"
        tabIndex={0}
        onScroll={onConversationScroll}
      >
        {/* THE RECOVERY CARD SCROLLS WITH THE THREAD, like the announcements
            below. Pinned as the page's first child, its four parts were the
            tallest thing on a phone's Chat tab and the conversation got two
            lines — "chatting on mobile is a headache". What must not be
            scrolled past stays pinned: the RECOVERING pill in the header, and
            "Last recorded agent balance · Reconciliation pending" on the figure. */}
        <RecoveryNotice recovery={recovery}/>
        {!recovery && <TrencherAnnouncement hasAgent={!!mine} />}
        {/* ANNOUNCEMENTS SCROLL WITH THE CHAT, rather than standing on top of it.
            Pinned above the conversation, these came straight out of the only
            flexible row on a fixed-height screen: measured at 375px, the
            conversation had 394px with nothing above it and 220px with the
            proposals panel — and with the panel expanded it collapsed to 83px.
            A screen opened to talk to an agent gave most of the phone to a
            banner the owner had already read, which is what "it just blocks the
            way" means.

            Inside the scroller they cannot take the conversation's height at
            all: they occupy the top of it and scroll away as soon as there is
            anything to read. Nothing is hidden, nothing can overflow, and the
            count no longer matters — a third banner costs nothing. */}
        {/* THE HARD STOP, STATED AS ONE.
            A Circle-strategy block is not a quiet note: the agent arms, reads
            the market, proposes nothing, and will go on doing that for ever
            until its owner holds the token. It announced itself with a single
            warn event — so the one tester who worked it out did so by opening
            /api/circle, which he called "not good for normies".

            Rendered from the reader's OWN standing rather than from a log line,
            so it is true on the first paint and does not depend on an event
            still being inside the feed's forty-row window hours later. */}
        {circleLocked && (
          <section className="desk-circle-locked" role="status">
            <strong>
              {strategyName(mine.glance.id)} is a Merry Circle strategy — it opens nothing new right now.
            </strong>
            {/* THE REMEDIES, NONE OF THEM "ADD FUNDS". This used to tell the
                owner that money was not the fix, which stopped being true the
                day an agent could turn USDG into its own $MERRYMEN — and a
                funded owner told otherwise is exactly who needs to hear that it
                can be. The count is the COMBINED one, the owner's wallet and this
                account together, and an unread one is said to be unread: never
                `?? 0`, which rendered "you hold 0" for a balance nobody read. */}
            <p>
              {tier?.why === "unreadable"
                ? "We couldn't read your $MERRYMEN balance just now, so this may clear on its own. That's our read failing, not your wallet."
                : `Your agent is armed and watching, but this strategy only opens new trades while your wallet and my account hold ${count(
                    tier?.needTokens ?? null,
                  )} $MERRYMEN between them — right now ${
                    tier?.tokens == null ? "I couldn't read how many" : count(tier.tokens)
                  }. Until then it leaves its basket as it is; positions in a class vault are still closed by their own exit rules. Switch to Steady basket or Strategist, which run for everyone, or top up: ${
                    remedies.sendToAgent
                      ? `send $MERRYMEN on Robinhood Chain to my account${
                          remedies.usdg === "ready" ? ", or send USDG there and ask me to get my $MERRYMEN" : ""
                        }`
                      : "keep $MERRYMEN on Robinhood Chain in your own wallet"
                  }.`}
            </p>
            {tier?.why !== "unreadable" && remedies.sendToAgent && (
              <button type="button" onClick={onDeposit}>
                Show my account address →
              </button>
            )}
          </section>
        )}
        {/* ENERGY, BELOW THE HARDER STOP. A Circle block outranks it — one
            number, the same 100,000, lifts both, and the banner above already
            names the same remedies — so the two never stack. */}
        {!circleLocked && (
          <EnergyNote
            view={energyNow}
            remedies={remedies}
            account={account ?? null}
            estimateUsdg={energy?.estimateUsdg ?? null}
            liveHeld={realTradingHeld(liveBlocker)}
            onDeposit={onDeposit}
            onAsk={askForEnergy}
            onResign={onResign}
          />
        )}
        {!recovery && !blocked && !circleLocked && notice && (
          <section className="desk-notice" role="status">
            <p>{notice.message}</p>
          </section>
        )}
        {!recovery && <Proposals onResign={onResign} owner={owner} />}
        <div className="chat-divider">
          <span>Conversation</span>
        </div>
        <div className="desk-reply">
          <Face name={mine.name} slug={mine.slug} small />
          <div>
            <strong>{mine.name}</strong>
            <p>
              {notTrading
                ? "I’m not trading right now. You can review my portfolio and trading limits here."
                : latest
                  ? "Here’s my latest recorded trade."
                  : "I haven’t recorded a trade yet. Ask me about my strategy or your trading limits."}
            </p>
            {latest && (
              <article className="conversation-trade">
                <div className="chat-trade-caption">
                  {/*
                   * `badgeOf`, NOT `action` — this line said "Bought" for a
                   * trade the wall refused. It is the tester's own complaint
                   * ("the feed says I've bought things but nothing shows in my
                   * portfolio") on the screen he actually reads, and it
                   * outlived the feed fix because the desk kept its own copy
                   * of the conditional. The history list eight hundred lines
                   * below already names the outcome; only this caption
                   * asserted the fill.
                   */}
                  {capitalise(badgeOf(latest).label)} ·{" "}
                  {ageOf(latest) ? `${ageOf(latest)} ago` : "Recorded"}
                  {latest.paper ? " · Paper" : ""}
                </div>
                <TradeTokenCard
                  trade={latest}
                  token={latestToken}
                  onToken={onToken}
                />
                <p>
                  {latest.reason ??
                    "No explanation was recorded for this trade."}
                </p>
                <button
                  type="button"
                  onClick={showTrades}
                >
                  View trade history{" "}
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </article>
            )}
            {!latest && mine.thesis && (
              <blockquote>
                <span className="strategy-caption">My approach</span>
                {mine.thesis}
              </blockquote>
            )}
          </div>
        </div>
        <div
          role="log"
          aria-label="Messages"
          aria-live="polite"
          aria-relevant="additions"
        >
          {chat.messages.map((m) => (
            <ChatLine
              key={m.id}
              m={m}
              name={mine.name}
              slug={mine.slug}
              tokens={tokens}
              onToken={onToken}
              onRetry={retryOf(m.id)}
            />
          ))}
          {/* THE TYPING BUBBLE, IN THE THREAD, the moment the owner sends — and
              the reply grows inside it as it streams. It used to be a
              "thinking…" line under the composer, and nothing in the thread
              moved until the whole reply was back. Only what chat-stream.ts
              lets through is ever in `streaming`: nothing of a marker. */}
          {chat.sending && (
            <div className="chat-msg chat-msg-agent">
              <div className="desk-reply chat-typing">
                <Face name={mine.name} slug={mine.slug} small />
                <div>
                  <strong>{mine.name}</strong>
                  {chat.streaming ? (
                    <p>{chat.streaming}</p>
                  ) : (
                    <p className="chat-typing-dots" role="status" aria-label={`${mine.name} is typing`}>
                      <i /><i /><i />
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
      <div className="desk-chat-bottom">
        {/* THE CLICK IS THE SECURITY BOUNDARY, NOT A COURTESY.
            The chat prompt is fed this owner's own ledger, and a position's
            `reason` is model-written text from ANOTHER agent — so the context
            is genuinely attacker-influenced. Chat can drive the app only
            because the model PROPOSES and a person CONFIRMS: an injected
            "sell everything" becomes a card somebody declines.
            The sentence below is OURS, from the registry — if the model wrote
            it, it could describe one action and request another, and this
            would be confirming the description rather than the act. */}
        {!recovery && pending && commandFor(pending.id) && (
          <section
            className={`desk-confirm${commandFor(pending.id)!.weighty ? " is-weighty" : ""}`}
            role="group"
            aria-label="Confirm this action"
          >
            <p className="desk-confirm-say">{commandFor(pending.id)!.say(pending.args)}</p>
            <div className="desk-confirm-row">
              <button type="button" onClick={confirm} disabled={running}>
                {running ? "Doing it…" : commandFor(pending.id)!.via === "navigate" ? "Take me there" : "Yes, do it"}
              </button>
              <button
                type="button"
                className="desk-confirm-no"
                onClick={() => setPending(null)}
                disabled={running}
              >
                Not now
              </button>
            </div>
          </section>
        )}
        {away && (
          <button type="button" className="chat-jump" onClick={scrollLatest}>
            <ArrowDown size={14} aria-hidden="true" /> Latest message
          </button>
        )}
        {/* WHAT TO ASK NEXT, about THIS agent — not the same three on an empty
            chat only. Sizes appear when the agent has just asked "how much?",
            each inside the smaller of the sealed per-trade cap and the chat
            ceiling. A chip only sends a message; a trade still needs the card. */}
        {!chat.sending && !pending && (
          <div className="desk-prompts">
            {chips().map((q) => (
              <button type="button" key={q.label} onClick={() => send(q.message)}>
                {q.label}
              </button>
            ))}
          </div>
        )}
        <form
          className="desk-composer"
          onSubmit={onComposerSubmit}
        >
          <textarea
            data-tour="chat-input"
            ref={input}
            rows={1}
            onKeyDown={onComposerKeyDown}
            aria-label={`Message ${mine.name}`}
            value={ask}
            maxLength={2000}
            onChange={(e) => setAsk(e.target.value)}
            placeholder={`Message ${mine.name}…`}
          />
          <button
            type="submit"
            disabled={!ask.trim() || chat.sending}
            aria-label="Send message"
          >
            <ArrowUp size={19} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}

/** A receipt's pill and line — templated from the worker's ledger facts, never written. */
function ReceiptRow({ side, line }: { side: "Buy" | "Sell" | null; line: string }) {
  return (
    <p className="chat-receipt">
      {side && <span className={`chat-pill ${side === "Buy" ? "is-buy" : "is-sell"}`}>{side}</span>}
      <span>{line}</span>
    </p>
  );
}

/** One line of the thread, by who said it. */
function ChatLine({
  m,
  name,
  slug,
  tokens,
  onToken,
  onRetry,
}: {
  m: ChatMessage;
  name: string;
  slug: string | null;
  tokens: LiveToken[];
  onToken: (id: string) => void;
  onRetry?: () => void;
}) {
  const { receipt, trade } = lineFacts(m);
  const card = trade ? (
    <TradeTokenCard
      trade={trade}
      token={tokens.find((t) => t.symbol.toUpperCase() === trade.symbol?.toUpperCase())}
      onToken={onToken}
    />
  ) : null;
  if (m.role === "owner") {
    return (
      <div className="chat-msg chat-msg-owner">
        <div className="desk-question">{m.text}</div>
      </div>
    );
  }
  if (m.role === "event") {
    const { parts, side } = eventFacts(m);
    return (
      <div className="chat-msg chat-msg-event">
        <div className="chat-event">
          <ReceiptRow side={side === "buy" ? "Buy" : side === "sell" ? "Sell" : null} line={parts?.line ?? m.text} />
          {card}
        </div>
      </div>
    );
  }
  return (
    <div className="chat-msg chat-msg-agent">
      <div className="desk-reply">
        <Face name={name} slug={slug} small />
        <div>
          <strong>{name}</strong>
          {receipt && <ReceiptRow {...receiptParts(receipt)} />}
          {card}
          <p>{m.text}</p>
          {m.failed ? (
            <div className="chat-failed-actions">
              {m.retry && onRetry && (
                <button type="button" className="chat-retry" onClick={onRetry}>
                  Retry
                </button>
              )}
              {m.failed === "no-llm" && <a href="/settings">Open Settings</a>}
            </div>
          ) : (
            <CopyReply text={m.text} />
          )}
        </div>
      </div>
    </div>
  );
}

function CopyReply({ text }: { text: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  return (
    <div className="chat-message-actions">
      <button
        type="button"
        aria-label="Copy reply"
        title="Copy reply"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setStatus("copied");
          } catch {
            setStatus("error");
          }
        }}
      >
        {status === "copied" ? (
          <Check size={14} aria-hidden="true" />
        ) : (
          <Copy size={14} aria-hidden="true" />
        )}
      </button>
      <span role="status">
        {status === "copied"
          ? "Copied"
          : status === "error"
            ? "Couldn’t copy. Select the text to copy it."
            : ""}
      </span>
    </div>
  );
}

/** The chat header's merryman: head and shoulders, no island, same moods. */
function DeskMerryman({ name, slug, autonomy, recovery, chat, moves }: { name: string; slug: string | null; autonomy: Autonomy | undefined; recovery: boolean; chat: ChatPhase; moves?: readonly Move[] }) {
  const { outfit } = useOutfit(slug, slug ?? name);
  const mood = moodOf({ phase: "agent", autonomy: autonomy ?? null, recovery, chat });
  const reaction = useReactions(moves);
  return (
    <div className="desk-merryman">
      <Merryman outfit={outfit} base={mood.clip} cue={reaction.cue} framing="portrait" ground={false} label={`${name}: ${mood.word}`} />
    </div>
  );
}
