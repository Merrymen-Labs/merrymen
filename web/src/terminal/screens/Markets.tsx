/**
 * MARKETS: WHAT THE AGENTS ARE BUYING AND HOLDING.
 *
 * Moved off Home, where it sat under the balance and the leaderboard as the
 * third dense section of a screen a newcomer opens first. It is the same
 * table — the same ranking, the same coins-first sort key, the same phone
 * list — now one of Explore's views, so Home can be the merryman and the
 * money and nothing else.
 */
import { Search } from "lucide-react";
import {
  coinPrice,
  quoteTitle,
  pctPts,
  type LiveToken,
  type TokenTab,
  deltaClass,
} from "../live";
import { Coin, Face, MovingFigure, Pill } from "../ui";
import { useMarkets } from "@/world/logic/useMarkets";

export function Markets({
  tokens,
  tokenTab,
  onTokenTab,
  onToken,
  onAgent,
  onSearch,
}: {
  tokens: LiveToken[];
  tokenTab: TokenTab;
  onTokenTab: (tab: TokenTab) => void;
  onToken: (id: string) => void;
  onAgent: (slug: string) => void;
  onSearch: () => void;
}) {
  const { showAll, shown, visibleTokens, showBuys, showHeld, toggleAll } = useMarkets({ tokens, tokenTab, onTokenTab });

  return (
    <div className="markets-page">
      <section className="home-markets">
        <div className="home-market-heading"><h2 className="week-label">What agents are trading</h2><button type="button" className="icon-btn" aria-label="Search tokens or agents" onClick={onSearch}><Search size={22}/></button></div>
        <div className="pills">
          <Pill on={tokenTab === "buys"} onClick={showBuys}>
            Buying
          </Pill>
          <Pill on={tokenTab === "held"} onClick={showHeld}>
            Held
          </Pill>
        </div>
        <div className="desktop-home-table-wrap">
          <table className="desktop-home-table">
            <thead>
              <tr>
                <th>Token</th>
                <th>{tokenTab === "buys" ? "Agents buying" : "Held by"}</th>
                <th>Agents</th>
                <th>Price</th>
                <th>Session change</th>
              </tr>
            </thead>
            <tbody>
              {visibleTokens.map((t) => (
                <tr key={t.id}>
                  <td>
                    <button
                      className="home-token-link"
                      onClick={() => onToken(t.id)}
                    >
                      <Coin symbol={t.symbol} logo={t.logo} />
                      <span>
                        <strong>{t.symbol}</strong>
                        <small>{t.name}</small>
                      </span>
                    </button>
                  </td>
                  <td>
                    <div className="home-agent-links">
                      {t.cast.slice(0, 3).map((a) => (
                        <button key={a.slug} onClick={() => onAgent(a.slug)}>
                          <Face name={a.name} slug={a.slug} small />
                          {/* The AGENT heads the row. `handle` is the owner's typed X
                              handle, unverified on this path (AgentRef carries no
                              proof), so it never stands in for the agent's name. */}
                          <span>{a.name}</span>
                        </button>
                      ))}
                    </div>
                  </td>
                  {/* "—" until the ledger answers. Zero agents and an unread
                      ledger are different facts about a listed instrument. */}
                  <td>{t.agents ?? "—"}</td>
                  <td title={quoteTitle(t)}><MovingFigure value={t.priceUsd} text={coinPrice(t.priceUsd)} /></td>
                  <td className={deltaClass(t.change24hPct)}>
                    {pctPts(t.change24hPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="home-mobile-market">
          {visibleTokens.map((t) => {
            const chgPct = t.change24hPct;
            const who = t.cast.slice(0, 3);
            return (
              <button
                key={t.id}
                type="button"
                className="tok"
                onClick={() => onToken(t.id)}
              >
                <Coin symbol={t.symbol} logo={t.logo} />
                <div>
                  <strong>{t.symbol}</strong>
                  {who.length > 0 ? (
                    <p className="meta cast">
                      <span className="faces">
                        {who.map((a) => (
                          <Face
                            key={a.slug}
                            name={a.name}
                            slug={a.slug}
                            small
                          />
                        ))}
                      </span>
                      {who.map((a) => a.name).join(", ")}
                      {t.cast.length > who.length
                        ? ` +${t.cast.length - who.length}`
                        : ""}
                    </p>
                  ) : (
                    <p className="meta">{t.name}</p>
                  )}
                </div>
                <div className="px">
                  <MovingFigure value={t.priceUsd} text={coinPrice(t.priceUsd)} />
                  {chgPct != null && (
                    <small className={chgPct >= 0 ? "up" : "down"}>
                      {pctPts(chgPct)}
                    </small>
                  )}
                </div>
              </button>
            );
          })}
        </div>
        {shown.length > 8 && <button className="home-show-more" onClick={toggleAll}>{showAll ? "Show fewer tokens" : `Show all ${shown.length} tokens`}</button>}
      </section>
    </div>
  );
}
