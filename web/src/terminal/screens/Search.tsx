import { coinPrice, lastLine, pctBps, type LiveAgent, type LiveToken } from "../live";
import { Coin, Face, Empty, NameBlock } from "../ui";
import { useSearch } from "@/world/logic/useSearch";

export function Search({
  tokens,
  agents,
  onBack,
  onToken,
  onProfile,
}: {
  tokens: LiveToken[];
  agents: LiveAgent[];
  onBack: () => void;
  onToken: (id: string) => void;
  onProfile: (slug: string) => void;
}) {
  const { q, setQ, query, toks, ags, standingOf } = useSearch({ tokens, agents });

  return (
    <div className="find">
      <div className="find-bar">
        <button type="button" className="back" onClick={onBack} aria-label="Back">
          ←
        </button>
        <input
          className="search"
          autoFocus
          aria-label="Search tokens or agents"
          placeholder="Search tokens or agents"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {ags.map((a) => {
        const { performance, figure } = standingOf(a);
        return (
        <button key={a.slug} type="button" className="tok" onClick={() => onProfile(a.slug)}>
          <Face name={a.name} slug={a.slug} />
          <div>
            <NameBlock title={a.name} owner={a.owner} verified={a.ownerVerified === true} />
            {a.last && <p className="meta">{lastLine(a.last)}</p>}
          </div>
          <span className="performance-figure">
            <span title={performance.title} className={`px ${figure == null || figure === 0 ? "" : figure > 0 ? "up" : "down"}${performance.state !== null ? " performance-state" : ""}`}>{performance.state ?? `${performance.estimated && performance.bps != null ? "≈ " : ""}${pctBps(performance.bps)}`}</span>
            {performance.note !== null && <small className="performance-note">{performance.note}</small>}
            {performance.asOf !== null && <small className="performance-asof">{performance.asOf}</small>}
          </span>
        </button>
        );
      })}
      {toks.map((t) => (
        <button key={t.id} type="button" className="tok" onClick={() => onToken(t.id)}>
          <Coin symbol={t.symbol} logo={t.logo} />
          <div>
            <strong>{t.symbol}</strong>
            <p className="meta">{t.name}</p>
          </div>
          <span className="px">{coinPrice(t.priceUsd)}</span>
        </button>
      ))}
      {query && ags.length === 0 && toks.length === 0 && <Empty kind="search" title="Nothing with that name."/>}
    </div>
  );
}
