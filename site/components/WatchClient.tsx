"use client";

import { useCallback, useEffect, useState } from "react";
import { EXPLORER, ageOf, fetchTrades, formatAmount, headBlock, isAddress, type Trade } from "@/lib/chain";

const POLL_MS = 6_000;

type Status = "idle" | "loading" | "live" | "error";

function TradeRow({ t }: { t: Trade }) {
  // An account can receive without sending (a deposit) or send without
  // receiving (a withdrawal). Only the both-sides case is really a swap, and
  // saying so is more honest than calling every transfer a trade.
  const isSwap = t.out.length > 0 && t.in.length > 0;
  const kind = isSwap ? "swap" : t.in.length > 0 ? "in" : "out";
  return (
    <li className={`tape-row tape-${kind}`}>
      <div className="tape-when">{t.timestamp ? ageOf(t.timestamp) : "time unknown"}</div>
      <div className="tape-what">
        {t.out.map((l) => (
          <span key={`o${l.token}`} className="leg leg-out" title={l.token}>
            −{formatAmount(l.amount, l.meta.decimals)} {l.meta.symbol}
          </span>
        ))}
        {isSwap && <span className="leg-arrow" aria-hidden>→</span>}
        {t.in.map((l) => (
          <span key={`i${l.token}`} className="leg leg-in" title={l.token}>
            +{formatAmount(l.amount, l.meta.decimals)} {l.meta.symbol}
          </span>
        ))}
      </div>
      <a className="tape-link" href={`${EXPLORER}/tx/${t.txHash}`} target="_blank" rel="noreferrer">
        receipt
      </a>
    </li>
  );
}

export function WatchClient() {
  const [address, setAddress] = useState("");
  const [watching, setWatching] = useState<string | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [head, setHead] = useState<number | null>(null);

  // Read ?address= straight from the URL rather than via useSearchParams, which
  // would opt this page out of static rendering for a value only needed once
  // the component is already running in the browser.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("address");
    if (q && isAddress(q)) {
      setAddress(q);
      setWatching(q.trim().toLowerCase());
    }
  }, []);

  const start = useCallback((addr: string) => {
    const a = addr.trim().toLowerCase();
    if (!isAddress(a)) {
      setError("That doesn't look like an address. It should be 0x followed by 40 characters.");
      setStatus("error");
      return;
    }
    setError(null);
    setTrades([]);
    setWatching(a);
    const url = new URL(window.location.href);
    url.searchParams.set("address", a);
    window.history.replaceState({}, "", url);
  }, []);

  useEffect(() => {
    if (!watching) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();

    async function tick() {
      try {
        const [fresh, h] = await Promise.all([
          fetchTrades(watching!, controller.signal),
          headBlock().catch(() => null),
        ]);
        if (!alive) return;
        if (h !== null) setHead(h);
        setTrades((prev) => {
          // Merge rather than replace so a row never flickers out and back while
          // the explorer's page boundary shifts under a live feed.
          const merged = new Map(prev.map((t) => [t.txHash, t]));
          for (const t of fresh) merged.set(t.txHash, t);
          return [...merged.values()].sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0)).slice(0, 100);
        });
        setStatus("live");
        setError(null);
      } catch (e) {
        if (!alive || (e instanceof DOMException && e.name === "AbortError")) return;
        // A failed poll is not a dead page: keep what's on screen, say the read
        // failed, and try again on the next tick.
        setError(e instanceof Error ? e.message : "couldn't reach the chain");
        setStatus((s) => (trades.length ? "live" : s === "loading" ? "error" : s));
      } finally {
        if (alive) timer = setTimeout(tick, POLL_MS);
      }
    }

    setStatus("loading");
    tick();
    return () => {
      alive = false;
      controller.abort();
      clearTimeout(timer);
    };
    // `trades` is read only inside the catch, for a status decision; adding it
    // would restart the poll loop every time a trade arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watching]);

  return (
    <>
      <form
        className="ask"
        onSubmit={(e) => {
          e.preventDefault();
          start(address);
        }}
      >
        <input
          className="field"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="0x… the address of its account"
          spellCheck={false}
          aria-label="Address of the account to watch"
        />
        <button type="submit" className="board">Watch</button>
      </form>

      {watching && (
        <div className="state">
          <span className={`dot dot-${status}`} aria-hidden />
          {status === "loading" && "reading the chain…"}
          {status === "live" && (
            <>
              live{head !== null && ` · block ${head.toLocaleString()}`} ·{" "}
              <a href={`${EXPLORER}/address/${watching}`} target="_blank" rel="noreferrer">
                {watching.slice(0, 10)}…{watching.slice(-6)}
              </a>
            </>
          )}
          {status === "error" && "can't reach the chain"}
          {error && status === "live" && <span className="late">The last look failed. Trying again.</span>}
        </div>
      )}

      {error && status === "error" && <p className="wrong">{error}</p>}

      {watching && status === "live" && trades.length === 0 && (
        <p>
          Nothing has moved in this account yet. An agent that practises with pretend money never
          touches the chain, so nothing of it stands here. The same goes for one that has real money
          but hasn&apos;t bought anything.
        </p>
      )}

      {trades.length > 0 && (
        <ul className="tape">
          {trades.map((t) => (
            <TradeRow key={t.txHash} t={t} />
          ))}
        </ul>
      )}

      <p className="small">
        The history is read from the chain&apos;s own block explorer at{" "}
        <code>{EXPLORER.replace("https://", "")}</code>, the block height from <code>{RPC_HOST}</code>.
        No server of ours is in between: the network tab of your browser shows it.
      </p>
    </>
  );
}

const RPC_HOST = "rpc.mainnet.chain.robinhood.com";
