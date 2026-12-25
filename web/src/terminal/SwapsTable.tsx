import { PnlCardDialog } from "./PnlCardDialog";
import { Coin, Empty } from "./ui";
import type { LiveToken } from "./live";
import { pnlCardName, type SwapRow } from "./swaps";
import { swapAge, swapLineOf, TABS, useSwaps } from "@/world/logic/useSwaps";

/**
 * ONE SWAPS TABLE for the public profile and the owner's desk.
 *
 * Every rule it applies — which dollars may show, where a P&L chip goes, how
 * refusals fold into one line — is in swaps.ts, where a test runs it. This
 * only draws: a Buy or Sell pill (a muted "Tried" for refusals), the coin and
 * its name, the figures the viewer may see, and a relative age with the full
 * date on hover.
 */
export function SwapsTable({
  rows,
  tokens,
  showMoney,
  emptyTitle,
  tapeFull = false,
  limit = 8,
  onToken,
  allowPnlCards = false,
}: {
  rows: SwapRow[];
  tokens: LiveToken[];
  /** The owner's own view, or a book its owner published. Never otherwise. */
  showMoney: boolean;
  emptyTitle: string;
  /** The rows came from a read that hit its limit; see swapItems. */
  tapeFull?: boolean;
  limit?: number;
  onToken?: (id: string) => void;
  /** Authenticated owner's desk only; public dollars do not grant export access. */
  allowPnlCards?: boolean;
}) {
  const { tab, expanded, card, cardAvailable, nowMs, items, shown, empty, pickTab, toggleExpanded, closeCard, onPnlCard, triedWords } =
    useSwaps({ rows, showMoney, emptyTitle, tapeFull, limit, allowPnlCards });
  return (
    <div className="swaps">
      <div className="swaps-tabs" role="group" aria-label="Which trades">
        {TABS.map((t) => (
          <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => pickTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {items.length === 0 ? (
        <Empty compact title={empty} />
      ) : (
        <ul className="swaps-list">
          {shown.map((item) =>
            item.kind === "tried" ? (
              <li key={item.key} className="swap-row is-tried">
                <span className="swap-pill tried">Tried</span>
                <span className="swap-tried">{triedWords(item)}</span>
                <Age at={item.newestAt} nowMs={nowMs} />
              </li>
            ) : (
              <SwapLine key={item.row.id} row={item.row} tokens={tokens} showMoney={showMoney} nowMs={nowMs} onToken={onToken}
                onPnlCard={onPnlCard} />
            ),
          )}
        </ul>
      )}
      {items.length > limit && (
        <button type="button" className="public-more" aria-expanded={expanded} onClick={toggleExpanded}>
          {expanded ? "Show fewer" : `Show all ${items.length}`}
        </button>
      )}
      {card && cardAvailable && <PnlCardDialog key={card.tradeId} {...card} onClose={closeCard} />}
    </div>
  );
}

function SwapLine({
  row,
  tokens,
  showMoney,
  nowMs,
  onToken,
  onPnlCard,
}: {
  row: SwapRow;
  tokens: LiveToken[];
  showMoney: boolean;
  nowMs: number;
  onToken?: (id: string) => void;
  onPnlCard?: (card: { tradeId: number; symbol: string }) => void;
}) {
  const line = swapLineOf({ row, tokens, showMoney });
  const { size } = line;
  if (line.phase === "move") {
    const { words } = line;
    return (
      <li className="swap-row is-move">
        <span className="swap-pill move">{words.pill}</span>
        <span className="swap-token">
          <span className="swap-coin">
            <strong>{words.line}</strong>
            {row.why && <small className="swap-why" title={row.why}>{row.why}</small>}
          </span>
        </span>
        <span className="swap-figures">{size && <strong>{size}</strong>}</span>
        <span className="swap-meta">
          {row.status === "pending" && <em>Pending</em>}
          {row.paper && <em>Paper</em>}
          <Age at={row.at} nowMs={nowMs} />
        </span>
      </li>
    );
  }
  const { token, name, chip, card } = line;
  const coin = (
    <>
      <Coin symbol={row.symbol ?? "?"} logo={token?.logo ?? ""} />
      <span className="swap-coin">
        <strong>{row.symbol ?? "Token label unavailable"}</strong>
        {name && name.toUpperCase() !== row.symbol?.toUpperCase() && <small>{name}</small>}
        {row.why && <small className="swap-why" title={row.why}>{row.why}</small>}
      </span>
    </>
  );
  return (
    <li className="swap-row">
      <span className={`swap-pill ${row.side ?? "swap"}`}>{row.side === "buy" ? "Buy" : row.side === "sell" ? "Sell" : "Swap"}</span>
      {token && onToken ? (
        <button type="button" className="swap-token" onClick={() => onToken(token.id)}>{coin}</button>
      ) : (
        <span className="swap-token">{coin}</span>
      )}
      <span className="swap-figures">
        {size && <strong>{size}</strong>}
        {chip && <span className={`swap-pnl ${chip.tone}`}>{chip.text}</span>}
        {onPnlCard && card && (
          <button type="button" className="swap-pnl-image" aria-label={`P&L image for ${pnlCardName(row)}`}
            onClick={() => onPnlCard(card)}>P&amp;L image</button>
        )}
      </span>
      <span className="swap-meta">
        {row.status === "pending" && <em>Pending</em>}
        {row.paper && <em>Paper</em>}
        <Age at={row.at} nowMs={nowMs} />
      </span>
    </li>
  );
}

/** "12s", "4m", "3h", "2d" — the full moment on hover. Nothing when unread. */
function Age({ at, nowMs }: { at: number | null; nowMs: number }) {
  const age = swapAge(at, nowMs);
  return age && (
    <time className="swap-age" dateTime={age.iso} title={age.title}>
      {age.text}
    </time>
  );
}
