import type { LiveAgent, LiveMine, ReadState, RetiredAgent, Thesis } from "../live";
import { strategyName } from "../strategy";
import { ReadEmpty, Face, Stamp, NameBlock } from "../ui";
import type { BoardRow } from "../board-order";
import { HOW_RETURNS_ARE_MEASURED, rankOf, retiredOf, tradeLine } from "@/world/logic/board-rows";
import { useBoard, WINDOWS } from "@/world/logic/useBoard";

/** The one line about what an agent has done; its words live with the board's other words. */
export { tradeLine };

export function Board({
  compact = false,
  preview = false,
  agents,
  theses,
  mine,
  onProfile,
  onDesk,
  read = "ok",
  retired = null,
  retiredAgents = [],
}: {
  compact?: boolean;
  preview?: boolean;
  /** Whether the leaderboard read happened at all — see ReadEmpty. */
  read?: ReadState;
  /**
   * Accounts the leaderboard folded into a count instead of a row. Null when it
   * could not tell, and then nothing was folded and nothing is said.
   */
  retired?: number | null;
  /** The folded accounts with their final returns, listed under the count. */
  retiredAgents?: RetiredAgent[];
  agents: LiveAgent[];
  theses: Thesis[];
  mine: LiveMine | null;
  onProfile: (slug: string) => void;
  onDesk: () => void;
}) {
  const { win, setWin, showAll, rows, mineSlug, folded, nowSec, toggleAll, visibleRows } =
    useBoard({ agents, mine, retired, preview });

  return (
    <div className={`page board-page${preview ? " board-preview" : ""}`}>
      <header className="board-head">
        {preview ? <h2>Leaderboard</h2> : compact ? <h2>Return</h2> : <h1 className="top-title">Leaderboard</h1>}
        {preview && rows.length > 5 && <button onClick={toggleAll}>{showAll ? "Show fewer" : `View all ${rows.length}`}</button>}
        {!preview && rows.length > 0 && (
          <div className="wins">
            {WINDOWS.map((w) => (
              <button
                key={w.id}
                type="button"
                className={win === w.id ? "on" : ""}
                onClick={() => setWin(w.id)}
              >
                {w.id}
              </button>
            ))}
          </div>
        )}
      </header>
      {/* WHY AN AGENT IS UNRANKED, kept off the compact Home preview and kept on
          the full board. "No deposit" and "never filled" are different facts
          about somebody's agent and only one of them is fixed by depositing —
          and a paper book divided by a real deposit is the +2643.3% incident
          this repo already has. Collapsed, so it costs a line and not a screen. */}
      {!preview && (
        <details className="ranking-help"><summary>How returns are measured</summary><p>{HOW_RETURNS_ARE_MEASURED}</p></details>
      )}

      {rows.length === 0 ? (
        <ReadEmpty
          kind="board" compact={preview}
          state={read}
          // Not "nobody" when accounts were folded away: they ran, and the line
          // below counts them.
          title={folded > 0 ? "No agent is running right now." : "Nobody has traded yet."}
          action={preview ? undefined : { label: "Fund an agent", onClick: onDesk }}
        />
      ) : (
        <div className="board">
          <div className="desktop-board-columns" aria-hidden="true">
            <span>#</span>
            <span>Agent</span>
            <span>Strategy / trades</span>
            <span>Current value</span>
            <span>Return</span>
          </div>
          {visibleRows.map((r) => (
            <Rank
              key={r.agent.slug}
              row={r}
              you={r.agent.slug === mineSlug}
              nowSec={nowSec}
              onProfile={onProfile}
            />
          ))}
        </div>
      )}
      {/* THE ROWS THIS BOARD DOES NOT SHOW, counted. Killed, lapsed and
          unlinked accounts nothing is running are folded out of the list, and
          hiding them without a word would misstate how many there have been.
          Only a number is printed: null means the server could not tell, and
          then it folded nothing. Zero folded nothing either. */}
      {folded > 0 && (
        <details className="board-retired">
          <summary title="Accounts nothing is running any more: killed, expired, or never linked to a named agent. One agent re-granted can leave more than one.">
            Retired accounts ({folded})
          </summary>
          {/* FROZEN FINAL RETURNS: nothing runs these, so each figure is the
              last its book recorded, never ranked among the agents above. */}
          {retiredAgents.length > 0 && (
            <div className="board-retired-list">
              {retiredAgents.map((r, i) => (
                <RetiredRank key={`${r.slug ?? r.name}-${i}`} row={r} onProfile={onProfile} />
              ))}
            </div>
          )}
        </details>
      )}
    </div>
  );
}

function Rank({
  row,
  you,
  nowSec,
  onProfile,
}: {
  row: BoardRow;
  you: boolean;
  nowSec: number;
  onProfile: (slug: string) => void;
}) {
  const { a, performance, displayedReturn, place, words, stamp } = rankOf(row, nowSec);
  const cls = ["rank", you ? "you" : ""].filter(Boolean).join(" ");

  return (
    <div className={cls}>
      <button
        type="button"
        className="rank-hit"
        disabled={a.profileAvailable === false}
        onClick={() => onProfile(a.slug)}
      >
        <span className="n">{place}</span>
        <Face name={a.name} slug={a.slug} figure />
        <div className="rank-who">
          <div className="rank-name">
            <NameBlock title={a.name} owner={a.owner} verified={a.ownerVerified === true} />
            {you && <i className="tag on">you</i>}
          </div>
          <div className="rank-meta">
            {a.glance.known === false ? null : <Stamp>{strategyName(a.glance.id)}</Stamp>}
            <span className="rank-trades">{tradeLine(a)}</span>
            {stamp && <Stamp>{stamp}</Stamp>}
          </div>
        </div>
        <div className="rank-nums">
          <span className="rank-value" title={performance.title}>
            <span className="rank-have" aria-label={`Current value ${performance.value}`}>{performance.value}</span>
            {/* CLEAN ON PURPOSE: when it was valued, and whether a newer
                trade is in it, are in the title — not lines under the figure. */}
            {a.performance && <small className="rank-book">{performance.bookLabel}</small>}
          </span>
          <span className="rank-return" title={performance.title}>
            <span className={`chg ${displayedReturn == null || displayedReturn === 0 ? "" : displayedReturn > 0 ? "up" : "down"}${performance.state !== null ? " performance-state" : ""}`}>
              {words}
            </span>
            {performance.pnl !== null && <small className="rank-pnl">{performance.pnl} P&L</small>}
          </span>
        </div>
      </button>
    </div>
  );
}

function RetiredRank({ row, onProfile }: { row: RetiredAgent; onProfile: (slug: string) => void }) {
  const { ret, pnl, trades, words, title } = retiredOf(row);
  return (
    <div className="rank retired" title={title}>
      <button
        type="button"
        className="rank-hit"
        disabled={row.slug === null}
        onClick={() => row.slug && onProfile(row.slug)}
      >
        <span className="n">—</span>
        <Face name={row.name} slug={row.slug ?? row.name} />
        <div className="rank-who">
          <div className="rank-name"><NameBlock title={row.name} /></div>
          <div className="rank-meta">
            <span className="rank-trades">
              {trades}
            </span>
            <Stamp>Retired</Stamp>
          </div>
        </div>
        <div className="rank-nums">
          <span className="rank-value">
            {row.book && <small className="rank-book">{row.book === "paper" ? "Paper" : "Live"}</small>}
          </span>
          <span className="rank-return">
            <span className={`chg ${ret == null || ret === 0 ? "" : ret > 0 ? "up" : "down"}`}>
              {words}
            </span>
            {pnl !== null && <small className="rank-pnl">{pnl} P&L</small>}
          </span>
        </div>
      </button>
    </div>
  );
}
