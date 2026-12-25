import { TokenActivity } from "../TokenActivity";
import { ChartArea, RotateCcw, ArrowDown, BadgeCheck } from "lucide-react";
import { DitherChart } from "../DitherChart";
import { Boundary } from "../Boundary";
import {
  type Seat,
  entryCaveat,
} from "../bars";
import {
  coinPrice,
  quoteTitle,
  compactUsd,
  money,
  pctBps,
  pctPts,
  type LiveAgent,
  type LiveToken,
  type Thesis,
  deltaClass,
} from "../live";
import { TvChart } from "../tv";
import { Coin, Face, Empty, MovingFigure } from "../ui";
import { SkeletonRows } from "../Skeleton";
import { holdersFigure } from "../token-holders";
import { useCoin, WINDOWS } from "@/world/logic/useCoin";

export function Token({
  token,
  theses,
  agents,
  onBack,
  onProfile,
}: {
  token: LiveToken;
  theses: Thesis[];
  agents: LiveAgent[];
  onBack: () => void;
  onProfile: (slug: string) => void;
}) {
  const {
    span, setSpan, kind, setKind, bars, chart, starred, copied, actionMessage, chartRevision, sortBy, sortDescending,
    holdersRead, holderError, holderCoverage, symbolClash, activity, seats, orderedSeats, holders, sortHolders,
    chartPoints, last, winPct, winDol, down, copyId, share, toggleWatch, resetChart, retryHolders, priceLabel, high,
    low, chartWords, riders, pins,
  } = useCoin({ token, theses });

  return (
    <div className="token">
      <header className="token-top">
        <button
          type="button"
          className="back"
          onClick={onBack}
          aria-label="Back"
        >
          ←
        </button>
        <div className="token-who">
          <Coin symbol={token.symbol} logo={token.logo} />
          <div>
            <h1>
              {token.symbol}
              {token.kind !== "memecoin" && <i className="verified" aria-label="Registered tokenized asset"><BadgeCheck size={13} strokeWidth={2} aria-hidden /></i>}
            </h1>
            <p className="token-sub">
              <span>{token.name}</span>
              <button type="button" onClick={copyId}>
                {copied ? "Copied" : shortId(token.id)}
              </button>
            </p>
          </div>
        </div>
        <div className="token-acts">
          <button
            type="button"
            className={starred ? "on" : ""}
            aria-label="Watch"
            aria-pressed={starred}
            onClick={toggleWatch}
          >
            <StarIcon on={starred} />
          </button>
          <button type="button" aria-label="Share" onClick={share}>
            <ShareIcon />
          </button>
        </div>
      </header>
      {actionMessage && <p role="status">{actionMessage}</p>}

      <div className="token-hero">
        <div>
          <div className="price" title={quoteTitle(token)}>
            {/* Flips when a newer read moves it — the market read lands every
                thirty seconds now, and a price that changes in place with no
                sign of it reads as a price that never changes. */}
            <MovingFigure value={token.priceUsd} text={coinPrice(token.priceUsd)} />
          </div>
          {winPct != null && (
            <strong className={down ? "down" : "up"}>
              {down ? "▼" : "▲"} {winDol != null ? money(Math.abs(winDol)) : ""}{" "}
              {pctPts(winPct)} {span}
            </strong>
          )}
        </div>
        {token.fdvUsd != null && (
          <div className="token-mc">
            <b>{compactUsd(token.fdvUsd)}</b>
            <span>Fully diluted value</span>
          </div>
        )}
      </div>

      <div className="token-market-strip">
        <div>
          <span>
            {/* The desktop-only strip keeps the price label compact; the
                source and measurement remain in the figure's tooltip. */}
            {priceLabel}
          </span>
          <strong title={quoteTitle(token)}>
            {/* The desktop's copy of the price above, which is hidden there.
                It moves with the LIVE price only: the chart close it falls
                back to is another measurement, and a price arriving in its
                place is not the market moving. */}
            <MovingFigure value={token.priceUsd} text={coinPrice(token.priceUsd ?? last?.close ?? null)} />
          </strong>
        </div>
        <div>
          <span>{span}</span>
          {/* The TEXT of the change gets the third colour. `down` above is a
              boolean the chart needs; a percentage nobody measured is neither
              up nor down, and printing "—" in green is the bug live.ts documents
              at deltaClass. */}
          <strong className={deltaClass(winPct)}>{pctPts(winPct)}</strong>
        </div>
        <div>
          <span>High</span>
          <strong>
            {coinPrice(high)}
          </strong>
        </div>
        <div>
          <span>Low</span>
          <strong>
            {coinPrice(low)}
          </strong>
        </div>
        <div>
          <span>Agents holding</span>
          {/* Every agent holding it, the private ones included — not only the public rows below. */}
          <strong>{holdersFigure(holdersRead, holderCoverage)}</strong>
        </div>
      </div>
        <div className="token-plot">
          {bars.length === 0 ? (
            <p className="meta" role="status">
              {chartWords}
            </p>
          ) : (
            <>
              {chart.stale && (
                /* SERVING AN OLD SERIES MUST NEVER BE SILENT. Keeping the last
                   good bars through a refusal is right — a blank chart over one
                   429 is worse — but unsaid it trades an honest blank for a
                   quiet lie about the price. */
                <p className="meta" role="status">
                  Showing the last prices we could read — the index isn&apos;t answering right now.
                </p>
              )}
              {kind === "line" ? (
            <Boundary label="token-chart"><DitherChart
              key={`${token.id}-${span}-${chartRevision}`}
              riders={riders()}
              onRider={onProfile}
              points={chartPoints}
              label={`${token.symbol} price history`}
              format={coinPrice}
              height={250}
            /></Boundary>
          ) : (
            <Boundary label="token-chart"><TvChart
              key={chartRevision}
              bars={bars}
              seats={pins()}
              kind={kind}
              down={down}
              onAgent={onProfile}
            /></Boundary>
              )}
            </>
          )}
          <div className="tv-tools">
            <div className="tv-windows">
              {WINDOWS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={span === id ? "on" : ""}
                  onClick={() => setSpan(id)}
                >
                  {id}
                </button>
              ))}
            </div>
            <div className="tv-kinds">
              <button
                type="button"
                className="chart-reset"
                aria-label="Reset chart view"
                title="Reset chart view"
                onClick={resetChart}
              >
                <RotateCcw size={15} />
              </button>
              <button
                type="button"
                className={kind === "candle" ? "on" : ""}
                aria-label="Candles"
                onClick={() => setKind("candle")}
              >
                <CandleIcon />
              </button>
              <button
                type="button"
                className={kind === "line" ? "on" : ""}
                aria-label="Dither area"
                onClick={() => setKind("line")}
              >
                <ChartArea size={18} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

      {token.kind === "memecoin" && <TokenActivity {...activity} />}

      <section className="held-sec">
        {holderError && <p role="status">{holderError}</p>}
        {holdersRead === "failed" && <button type="button" onClick={retryHolders}>Try again</button>}
        <h3>Holders{seats.length ? ` (${seats.length})` : ""}</h3>
        {holderCoverage && <p className="meta">{holderCoverage.published} of {holderCoverage.total} agents publish their positions.</p>}
        {symbolClash && <p className="meta">Token symbols disagree, so agent reasoning cannot be matched to this token.</p>}
        {seats.length > 0 && (
          <div className="holder-table-wrap">
            <table className="holder-table">
              <thead>
                <tr>
                  <th>Agent</th>
                  <th
                    aria-sort={
                      sortBy === "position"
                        ? sortDescending
                          ? "descending"
                          : "ascending"
                        : "none"
                    }
                  >
                    <button onClick={() => sortHolders("position")}>
                      Position{" "}
                      {sortBy === "position" && (
                        <ArrowDown
                          size={12}
                          style={{
                            transform: sortDescending
                              ? undefined
                              : "rotate(180deg)",
                          }}
                        />
                      )}
                    </button>
                  </th>
                  <th
                    aria-sort={
                      sortBy === "return"
                        ? sortDescending
                          ? "descending"
                          : "ascending"
                        : "none"
                    }
                  >
                    <button onClick={() => sortHolders("return")}>
                      Return{" "}
                      {sortBy === "return" && (
                        <ArrowDown
                          size={12}
                          style={{
                            transform: sortDescending
                              ? undefined
                              : "rotate(180deg)",
                          }}
                        />
                      )}
                    </button>
                  </th>
                  <th>Avg. entry</th>
                  <th>Thesis</th>
                </tr>
              </thead>
              <tbody>
                {orderedSeats.map((seat) => (
                  <tr key={seat.slug}>
                    <td>
                      <button
                        className="holder-agent"
                        onClick={() => onProfile(seat.slug)}
                      >
                        <Face name={seat.name} slug={seat.slug} />
                        <span>
                          <strong>{seat.name}{entryCaveat(seat) && <i className="tag unsettled">{seat.paper ? "paper" : "estimate"}</i>}</strong>
                          <small>{seat.strategy}</small>
                        </span>
                      </button>
                    </td>
                    <td>{money(seat.position)}</td>
                    <td className={deltaClass(seat.pnlBps)}>
                      {pctBps(seat.pnlBps)}
                    </td>
                    <td>{coinPrice(seat.avgEntry || null)}</td>
                    <td className="holder-thesis">
                      <p>{seat.thesis || "—"}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {seats.length === 0 ? (
          holders === "loading" ? <SkeletonRows rows={2} label="Loading holders"/>
            : holders === "empty" && <Empty compact kind="positions" title="No public agent holdings reported yet."/>
        ) : (
          <div className="helds">
            {seats.map((s) => (
              <Held key={s.slug} seat={s} onProfile={onProfile} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Held({
  seat,
  onProfile,
}: {
  seat: Seat;
  onProfile: (slug: string) => void;
}) {
  return (
    <button type="button" className="held" onClick={() => onProfile(seat.slug)}>
      <Face name={seat.name} slug={seat.slug} />
      <div className="held-who">
        <div className="held-top">
          <div className="held-id">
            <strong>{seat.name}</strong>
            {seat.strategy ? <i className="tag">{seat.strategy}</i> : null}
          </div>
          {seat.position > 0 ? <b>{money(seat.position)}</b> : null}
        </div>
        <div className="held-sub">
          {seat.avgEntry > 0 ? (
            <span>Avg. {coinPrice(seat.avgEntry || null)}</span>
          ) : (
            <span />
          )}
          <em
            className={
              seat.pnlBps == null ? "" : seat.pnlBps >= 0 ? "up" : "down"
            }
          >
            {pctBps(seat.pnlBps)}
          </em>
        </div>
        {seat.thesis ? <p>{seat.thesis}</p> : null}
      </div>
    </button>
  );
}

function shortId(id: string): string {
  if (id.length < 12) return id;
  return `${id.slice(0, 4)}…${id.slice(-4)}`;
}

function StarIcon({ on }: { on: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill={on ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M12 3.6 14.6 9l5.9.5-4.5 3.9 1.4 5.7L12 16.4 6.6 19.1l1.4-5.7L3.5 9.5 9.4 9Z" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="18" cy="5" r="2.2" />
      <circle cx="6" cy="12" r="2.2" />
      <circle cx="18" cy="19" r="2.2" />
      <path d="M8 11.1 16 6.2M8 12.9 16 17.8" />
    </svg>
  );
}

function CandleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
      <path d="M7 4h2v3H7zM7 17h2v3H7zM6 8h4v8H6zM15 3h2v5h-2zM15 16h2v5h-2zM14 9h4v6h-4z" />
    </svg>
  );
}
