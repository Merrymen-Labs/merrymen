import { PerformanceChart } from "../DitherChart";
import { Boundary } from "../Boundary";
import { Empty, NameBlock } from "../ui";
import { ArrowLeft } from "lucide-react";
import { ageOf, money, pctBps, type LiveToken, type Thesis } from "../live";
import { strategyName } from "../strategy";
import { Coin, Switch } from "../ui";
import { Merryman } from "@/merryman/Merryman";
import { Allocation } from "../studio";
import { WireButton } from "@/components/WireButton";
import { fullDateTime } from "@/lib/format";
import { topTradeFigures, type ProfileAgent } from "../profile-view";
import { SwapsTable } from "../SwapsTable";
import { swapRowsOfProfile } from "../swaps";
import { HISTORY_WORDS, useAgentProfile, useProfileMerryman } from "@/world/logic/useAgentProfile";
import { useBookSwitch } from "@/world/logic/useBookSwitch";
import { useGrowthChart } from "@/world/logic/useGrowthChart";

export function Profile({
  agent,
  theses,
  tokens,
  onBack,
  onToken,
  isMine = false,
  activityError = "",
  onBookChanged,
  owner = null,
}: {
  agent: ProfileAgent;
  theses: Thesis[];
  tokens: LiveToken[];
  onBack: () => void;
  onToken: (id: string) => void;
  /**
   * Re-read the profile after the owner publishes or closes the book, so the
   * page shows the dollars (or stops showing them) now rather than at the next
   * thirty-second refresh.
   */
  onBookChanged?: () => void;
  /** The login this is drawn for (session.address): the switch for the public book is saved for them. Null on somebody's own machine. */
  owner?: string | null;
  /**
   * Is this the viewer's OWN agent?
   *
   * Passed in rather than derived here because `LiveMine.slug` is
   * `string | null` and this screen never receives `mine` — App.tsx holds it.
   *
   * It suppresses the wire control, and the reason is not tidiness: an agent
   * already reads its own published theses. The orchestrator materialises them
   * into `peers.json` as `own` (peer-files.ts), precisely so an agent's memory
   * survives the redeploy that wipes its sqlite. Wiring yourself in would spend
   * one of eight prompt slots duplicating something already in the prompt.
   *
   * The server refuses it too — see api/follow/route.ts. This is the courtesy;
   * that is the rule.
   */
  isMine?: boolean;
  activityError?: string;
}) {
  const {
    showAll, bannerOk, banner, posts, g, performance, displayPnl, paperTrades, positions, mentioned, recentTrades,
    topTrades, showMoney, stats, toggleAll, bannerFailed, visiblePosts, returnLabel, returnWords, notes, history,
    topTradesPhase, tradesPhase, tradeNotes, noPositions,
  } = useAgentProfile({ agent, theses, isMine });
  /*
   * THE HANDLE AND THE OWNER WERE THE SAME STRING, PRINTED TWICE.
   *
   * `owner` is populated from `agent.handle` (live.ts aliases the x_handle
   * into it), so this header could render "@much_miller · by @much_miller".
   * The slug is the agent's identity; the handle is its OWNER's X account.
   * They are different facts and only one of them is a person.
   */
  return (
    <div className="public-agent-page">
      {bannerOk && banner && (
        // eslint-disable-next-line @next/next/no-img-element -- our own origin,
        // already bounded server-side; next/image would add a loader for nothing.
        <img className="public-agent-banner" src={banner} alt="" onError={bannerFailed} />
      )}
      <header className="public-agent-id">
        <button
          type="button"
          className="profile-back"
          onClick={onBack}
          aria-label="Back"
        >
          <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
        </button>
        {/* EVERY AGENT IS SOMEBODY. The public page leads with its merryman —
            the owner's chosen look in their own browser, the slug's seeded
            one for everyone else — practising, scouting or resting as its
            published mode says, and nothing more than that. */}
        <ProfileMerryman name={agent.name} slug={agent.slug} mode={agent.mode} />
        <div>
          <h1>{agent.name}</h1>
          <p>@{agent.slug}</p>
          <NameBlock
            title=""
            owner={agent.owner}
            verified={agent.ownerVerified === true}
          />
          {/* Each term only when it was read — statsParts leaves out the rest
              rather than print a stand-in for it. */}
          {stats.length > 0 && <p className="profile-stats">{stats.join(" · ")}</p>}
        </div>
      </header>
      {/* THE OWNER'S OWN CALL, on the owner's own page, and only once we know
          which way it stands: a switch drawn "off" for a profile that has not
          loaded would be a claim about a setting nobody read. */}
      {isMine && typeof agent.publicBook === "boolean" && (
        <BookSwitch on={agent.publicBook} onChanged={onBookChanged} owner={owner} />
      )}
      {/* ABOVE THE FIRST NUMBER, and that placement is the argument.
          WireButton.tsx:20-22 says an owner about to hand somebody else's
          reasoning to something that spends their money is owed the sentence
          BEFORE they click. Below the return figure it would read as a reaction
          to the performance; here it reads as what it is. */}
      {!isMine && <WireButton slug={agent.slug} name={agent.name} />}
      <section className="public-performance" aria-label="Agent performance">
        <div className="public-performance-numbers">
          <div>
            <span className="account-label">{returnLabel}</span>
            <strong
              title={performance.title}
              className={`public-return ${performance.state !== null || displayPnl == null || displayPnl === 0 ? "" : displayPnl < 0 ? "down" : "up"}${performance.state !== null ? " performance-state" : ""}`}
            >
              {returnWords}
            </strong>
            {performance.pnl !== null && <small className="profile-pnl">{performance.pnl} P&L</small>}
            {performance.note !== null && <small className="performance-note">{performance.note}</small>}
            {performance.asOf !== null && <small className="performance-asof">{performance.asOf}</small>}
          </div>
          {agent.performance && <div className="profile-current-value" title={performance.title}>
            <span className="account-label">{performance.bookLabel} current value</span>
            <strong>{performance.value}</strong>
            {performance.held && <small>Pending reconciliation</small>}
            {performance.ownerOnly && <small>Only you can see the dollar figures</small>}
          </div>}
          {/* BOTH COUNTERS, because `landed` alone is not "how much this agent
              has done". read-agent.ts keeps them apart deliberately — folding
              paper into landed would re-arm the +2643.3% incident — but showing
              only landed published "0 Completed trades" for an agent with ten
              simulated fills, which is the same omission wearing the other
              face. */}
          <div className="public-trade-count">
            <strong>{agent.landed}</strong>
            <span>Completed operations</span>
            {!!paperTrades && (
              <small className="public-paper-count">
                {paperTrades} paper trades
              </small>
            )}
          </div>
        </div>
        {/* What a missing or qualified figure means, and whether its history may
            be drawn at all: both decided in useAgentProfile, in this order. */}
        {notes.map((words) => <p key={words} className="public-empty">{words}</p>)}
        {history === "paper" ? null : history === "ready" ? (
          <ProfileChart agent={agent} displayPnl={displayPnl} />
        ) : (
          <p className="public-empty">
            {HISTORY_WORDS[history]}
          </p>
        )}
      </section>
      <section className="public-strategy">
        <div className="public-section-heading">
          <h2>Strategy</h2>
          <span>{g.known === false ? "Not published" : strategyName(g.id)}</span>
        </div>
        <p>{agent.thesis || "This agent hasn’t shared its approach yet."}</p>
      </section>
      {/* TOP TRADES, by return and never by dollars — a dollar ranking ranks
          position size and would leak the sizes a private book hides. Absent
          entirely on the leaderboard fallback, which never read them. */}
      {topTradesPhase !== "absent" && topTrades !== undefined && (
        <section className="public-section" aria-label="Top trades">
          <div className="public-section-heading"><h2>Top trades</h2><span>{agent.mode === "paper" ? "Paper sells, by return" : "Closed sells, by return"}</span></div>
          {topTradesPhase === "unread" ? (
            <p role="status" className="public-empty">Top trades could not be loaded.</p>
          ) : topTradesPhase === "none" ? (
            <Empty compact title="No closed trades yet" />
          ) : (
            <ol className="profile-top-trades">
              {topTrades.map((t, i) => {
                const token = t.symbol ? tokens.find((k) => k.symbol.toUpperCase() === t.symbol!.toUpperCase()) : undefined;
                const f = topTradeFigures(t, showMoney);
                return (
                  <li key={t.id} className="profile-top-trade">
                    <span className="profile-top-rank">#{i + 1}</span>
                    <Coin symbol={t.symbol ?? "?"} logo={token?.logo ?? ""} />
                    <span className="profile-top-name" title={fullDateTime(t.at * 1000)}>
                      <strong>{t.symbol ?? "Token label unavailable"}</strong>
                      {(t.displayName ?? token?.name) && <small>{t.displayName ?? token?.name}</small>}
                    </span>
                    <span className={`profile-top-figure ${f.tone}`}>
                      {f.pct}
                      {f.usd && <small> ({f.usd})</small>}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      )}
      <section className="public-section" aria-label="Trade history">
        <div className="public-section-heading"><h2>Buys & sells</h2><span>Latest fills</span></div>
        {/* THE SAME TABLE THE OWNER'S DESK USES (SwapsTable.tsx, rules in
            swaps.ts). It replaced a four-line article per fill that printed a
            full date, "Not realized on a buy" under every buy and no coin.
            Dollars only on a published book or the owner's own view: the
            server withholds a private book's sizes, and the table refuses to
            print one it was handed. */}
        {tradesPhase === "unread" ? <p role="status" className="public-empty">Trade history could not be loaded. Retrying shortly.</p> : tradesPhase === "loading" || recentTrades === undefined ? <p className="public-empty">Loading trade history…</p> : <>
          <SwapsTable
            rows={swapRowsOfProfile(recentTrades)}
            tokens={tokens}
            showMoney={showMoney}
            emptyTitle="No completed buys or sells recorded in this trading period."
            onToken={onToken}
          />
          {tradeNotes.map((words) => <p key={words} className="public-empty">{words}</p>)}
        </>}
      </section>
      <section className="public-section">
        <div className="public-section-heading">
          <h2>Positions</h2>
          <span>{positions.length || "—"}</span>
        </div>
        <Allocation legs={g.legs} />
        {positions.length ? (
          positions.map((p) => {
            const token = tokens.find(
              (t) => t.symbol.toUpperCase() === p.symbol.toUpperCase(),
            );
            return (
              <button
                type="button"
                className="public-position"
                key={p.symbol}
                disabled={!token}
                onClick={() => token && onToken(token.id)}
              >
                <Coin symbol={p.symbol} logo={token?.logo ?? ""} />
                <span>
                  <strong>{p.symbol}</strong>
                  <small>{token?.name ?? "Token"}</small>
                </span>
                <span>{p.detail}</span>
                {token && <span aria-hidden>↗</span>}
              </button>
            );
          })
        ) : (
          <p className="public-empty">{noPositions}</p>
        )}
        {positions.length === 0 && mentioned.length > 0 && (
          <div className="public-mentioned">
            <span>Recently discussed</span>
            <div>
              {mentioned.map((symbol) => {
                const token = tokens.find(
                  (t) => t.symbol.toUpperCase() === symbol.toUpperCase(),
                );
                return (
                  <button
                    type="button"
                    key={symbol}
                    disabled={!token}
                    onClick={() => token && onToken(token.id)}
                  >
                    {symbol}
                    {token ? " ↗" : ""}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
      <section className="public-section">
        <div className="public-section-heading">
          <h2>Recent decisions</h2>
          <span>{posts.length} updates</span>
        </div>
        {activityError && <p role="status" className="public-empty">{activityError}</p>}
        {!activityError && posts.length === 0 && (
          <Empty compact title="No published decisions in the last 30 days."/>
        )}
        <div className="public-activity">
          {visiblePosts.map((post, i) => {
            const token = tokens.find(
              (t) => t.symbol?.toUpperCase() === post.symbol?.toUpperCase(),
            );
            return (
              <article key={`${post.at}-${i}`} className="public-event">
                <span
                  className={`public-event-mark ${post.action ?? "hold"}`}
                  aria-hidden
                >
                  {post.action === "buy"
                    ? "↗"
                    : post.action === "sell"
                      ? "↘"
                      : "—"}
                </span>
                <div>
                  <div className="public-event-heading">
                    <strong>
                      {post.action === "buy"
                        ? "Buy"
                        : post.action === "sell"
                          ? "Sell"
                          : "Hold"}{" "}
                      {token ? (
                        <button type="button" onClick={() => onToken(token.id)}>
                          {post.symbol}
                        </button>
                      ) : (
                        post.symbol
                      )}
                    </strong>
                    <span>
                      {(post.action === "buy" || post.action === "sell") && post.sizeUsdg != null && post.sizeUsdg > 0 ? money(post.sizeUsdg) : ""}
                    </span>
                  </div>
                  <p>{post.reason ?? post.head}</p>
                  <small>
                    {ageOf(post) ? `${ageOf(post)} ago` : "Time unavailable"}
                    {post.outcomeText ? ` · ${post.outcomeText}` : post.outcome ? ` · ${post.outcome}` : ""}
                    {post.paper ? " · Paper" : ""}
                  </small>
                </div>
              </article>
            );
          })}
        </div>
        {posts.length > 4 && (
          <button
            type="button"
            className="public-more"
            aria-expanded={showAll}
            onClick={toggleAll}
          >
            {showAll ? "Show less" : `View all ${posts.length} updates`}{" "}
            <span aria-hidden>{showAll ? "↑" : "↓"}</span>
          </button>
        )}
      </section>
    </div>
  );
}

/**
 * THE CHART, IN THE WINDOWS ITS HISTORY CAN BACK.
 *
 * read-agent sends one close an hour over the whole period; this slices it.
 * ALL is the default whenever the read reached the period's first reading,
 * because ALL is the span the headline above measures — the old chart covered
 * the newest two to eight hours and printed "0.00%" under "+21.5%". A window
 * the history does not reach is disabled rather than drawn short under a
 * longer name. See profile-view.ts, where each of those rules is tested.
 */
function ProfileChart({ agent, displayPnl }: { agent: ProfileAgent; displayPnl: number | null }) {
  const chart = useGrowthChart({ agent });
  if (chart.phase === "plain") {
    // A server from before the windows: draw what it sent, and say only what
    // is known about it.
    return (
      <div className="public-chart" aria-label={`Performance history. Reported return ${pctBps(displayPnl)}.`}>
        <Boundary label="profile-chart"><PerformanceChart values={chart.values} height={88} /></Boundary>
        <p className="public-empty">{chart.words}</p>
      </div>
    );
  }
  const { windows, active, slice, setPicked, whyNot, says } = chart;
  return (
    <div className="public-chart" aria-label={`Performance history. Reported return ${pctBps(displayPnl)}.`}>
      <div className="profile-chart-windows" role="group" aria-label="Chart period">
        {windows.map((w) => (
          <button
            key={w.id}
            type="button"
            aria-pressed={w.id === active}
            disabled={!w.available}
            title={whyNot(w)}
            onClick={() => setPicked(w.id)}
          >
            {w.id}
          </button>
        ))}
      </div>
      {slice.state === "ok" ? (
        <>
          <Boundary label="profile-chart"><PerformanceChart values={slice.values} height={88} /></Boundary>
          <p className="public-empty">
            {says}
          </p>
        </>
      ) : (
        <p className="public-empty">
          {says}
        </p>
      )}
    </div>
  );
}

/** The owner's switch for the public book: the consent, its words and its rules live in useBookSwitch. */
function BookSwitch({ on, onChanged, owner }: { on: boolean; onChanged?: () => void; owner: string | null }) {
  const { error, shown, toggle, words, label } = useBookSwitch({ on, onChanged, owner });
  return (
    <section className="profile-book" aria-label="Public book">
      <div>
        <strong>Public book</strong>
        <small>
          {words}
        </small>
        {error && <small role="alert" className="profile-book-error">{error}</small>}
      </div>
      <Switch
        on={shown}
        onChange={toggle}
        label={label}
      />
    </section>
  );
}

/** The public page's merryman: head and shoulders, his published mode only. */
function ProfileMerryman({ name, slug, mode }: { name: string; slug: string; mode: string | null | undefined }) {
  const { outfit, clip } = useProfileMerryman({ name, slug, mode });
  return (
    <div className="profile-merryman">
      <Merryman outfit={outfit} base={clip} framing="portrait" ground={false} label={`${name}'s merryman`} />
    </div>
  );
}
