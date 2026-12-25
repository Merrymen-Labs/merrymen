import { compactUsd } from "../lib/format";
import { useProposals } from "@/world/logic/useProposals";

/**
 * YOUR AGENT ASKING FOR SOMETHING.
 *
 * This is the drawing. Why adding is one tap and the signature another, and why
 * the panel folds but never goes away, are in world/logic/useProposals.ts.
 */
export function Proposals({ onResign, owner }: { onResign: () => void; /** See useProposals. */ owner: string | null }) {
  const { phase, proposals, covered, adding, added, error, approve, left, canAddAll, addAll, unfold, foldAway } = useProposals({ owner });
  if (phase === "nothing") return null;

  if (phase === "folded") {
    return (
      <section className="proposals folded" aria-label="Coins your agent wants to trade">
        <button type="button" className="proposals-peek" onClick={unfold}>
          <span>
            {proposals.length} coin{proposals.length === 1 ? "" : "s"} your agent wants to trade
            {added.size > 0 ? ` · ${added.size} waiting on your signature` : ""}
          </span>
          <span aria-hidden="true">Review</span>
        </button>
      </section>
    );
  }

  return (
    <section className="proposals" aria-label="Coins your agent wants to trade">
      <div className="proposals-head">
        <h3>
          Your agent found {proposals.length === 1 ? "a coin" : `${proposals.length} coins`} it wants to trade
        </h3>
        <button
          type="button"
          className="proposals-fold"
          onClick={foldAway}
        >
          Fold away
        </button>
      </div>
      <p className="proposals-note">
        It can watch these already. It cannot trade them until your signed permission covers
        them — that is the wall doing its job, and only you can widen it.
      </p>
      {/* ONE CLICK FOR THE LOT, then the one signature that was always the
          point. Hidden once there is nothing left to add, and while a single
          add is in flight, so the two controls can never race the same
          document. */}
      {canAddAll && (
        <button
          type="button"
          className="proposal-add-all"
          disabled={adding !== null}
          onClick={() => void addAll()}
        >
          {adding === "all"
            ? "adding…"
            : `Add all ${left.length} to my watchlist`}
        </button>
      )}

      <ol className="proposal-list">
        {proposals.map((p) => (
          <li key={p.token} className="proposal">
            <div className="proposal-top">
              <b>{p.symbol}</b>
              <span className="pips" aria-label={`conviction ${p.conviction} of 5`}>
                {"▮".repeat(Math.max(1, Math.min(5, p.conviction)))}
              </span>
              {/* THE CURVE CASE FIRST, and it is not a footnote: covering the
                  token does not give a swap anywhere to route. */}
              {p.onCurve && <span className="proposal-chip">on its launch curve</span>}
            </div>
            <p className="proposal-why">{p.reason}</p>
            <p className="proposal-figs mono">
              <span>fdv {compactUsd(p.fdvUsd)}</span>
              <span>24h {compactUsd(p.volume24hUsd)}</span>
              <span>{p.buyers24h === null ? "—" : `${p.buyers24h} buyers`}</span>
            </p>
            {p.onCurve && (
              <p className="proposal-caveat">
                No pool yet. Approving lets your agent hold it, but a normal swap has nowhere to
                route until it graduates.
              </p>
            )}

            {added.has(p.token) ? (
              <p className="proposal-done" role="status">
                Added to your watchlist and basket. It is <b>not tradable yet</b> — your permission
                still has to cover it.
              </p>
            ) : (
              <button
                type="button"
                className="proposal-add"
                disabled={adding !== null}
                onClick={() => void approve(p)}
              >
                {adding === p.token ? "adding…" : p.watched ? `Add ${p.symbol} to the basket` : `Add ${p.symbol}`}
              </button>
            )}
          </li>
        ))}
      </ol>

      {error && (
        <p className="proposals-error" role="alert">
          {error}
        </p>
      )}

      {added.size > 0 && (
        <div className="proposals-next">
          <p>
            {/* THE SECOND FACT, said before they sign rather than after. */}
            One more step, and it is the one that matters: re-sign your trading permission so it
            covers {added.size === 1 ? "this coin" : "these coins"}. Renewal revokes the old permissions on-chain and requires network fees. It seals the replacement around{" "}
            <b>every token in your settings</b>
            {covered > 0 ? ` (${covered} today)` : ""}, not only what you just added.
          </p>
          <button type="button" className="proposal-resign" onClick={onResign}>
            Re-sign my permission →
          </button>
        </div>
      )}
    </section>
  );
}
