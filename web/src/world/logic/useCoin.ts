"use client";
/**
 * ONE COIN'S PAGE, WITHOUT ITS DRAWING.
 *
 * Everything the old token screen knew above its `return`, moved word for word:
 * the chart's bars and why they are missing when they are, who holds it, the
 * star, the copied address, the shared link. The handlers and the choices of
 * words that sat inside the drawing are named here with the same bodies.
 */
import { useEffect, useMemo, useState } from "react";
import {
  loadBars,
  type BarsRead,
  type Bar,
  type ChartKind,
  type WindowId,
} from "@/terminal/bars";
import type { LiveToken, Thesis } from "@/terminal/live";
import { holdersList } from "@/terminal/token-holders";
import { useWatchlist } from "@/terminal/watchlist";
import { useTokenPage } from "@/terminal/token-page-read";
import { shortDateTime } from "@/lib/format";
import { canShare, shareOut } from "@/lib/shell";

export const WINDOWS: WindowId[] = ["1H", "4H", "1D", "5D", "1M", "ALL"];

export type CoinPage = ReturnType<typeof useCoin>;

export function useCoin({
  token,
  theses,
}: {
  token: LiveToken;
  theses: Thesis[];
}) {
  const [span, setSpan] = useState<WindowId>("1D");
  const [kind, setKind] = useState<ChartKind>("candle");
  const [bars, setBars] = useState<Bar[]>([]);
  /** WHY the chart is empty, when it is. See bars.ts BarsRead. */
  const [chart, setChart] = useState<{ state: BarsRead["state"]; reason: BarsRead["reason"]; stale: boolean }>({ state: "ok", reason: null, stale: false });
  const [loading, setLoading] = useState(true);
  const watchlist = useWatchlist();
  const starred = watchlist.ids.includes(token.id);
  const [copied, setCopied] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [chartRevision, setChartRevision] = useState(0);
  const [sortBy, setSortBy] = useState<"position" | "return">("position");
  const [sortDescending, setSortDescending] = useState(true);
  /** Bumped by Try again, which re-runs the holders read — a failure was final until the page remounted. */
  const [holdersAttempt,setHoldersAttempt]=useState(0);
  // KEYED ON THE TOKEN ALONE — see token-page-read.ts. The feed is read every
  // ten seconds, and the posts are joined to the holders after the read, with
  // the clash gate the read itself reported, so a feed read changes a thesis
  // and re-reads nothing.
  const { holdersRead, holderError, coverage: holderCoverage, symbolClash, activity, seats } = useTokenPage(token.id, token.symbol, theses, holdersAttempt);
  const orderedSeats = useMemo(
    () =>
      [...seats].sort(
        (a, b) =>
          (sortDescending ? -1 : 1) *
          ((sortBy === "position" ? a.position : (a.pnlBps ?? -Infinity)) -
            (sortBy === "position" ? b.position : (b.pnlBps ?? -Infinity))),
      ),
    [seats, sortBy, sortDescending],
  );
  const holders = holdersList(holdersRead, seats.length);
  const sortHolders = (next: "position" | "return") => {
    if (sortBy === next) setSortDescending((value) => !value);
    else {
      setSortBy(next);
      setSortDescending(true);
    }
  };
  const chartPoints = useMemo(
    () =>
      bars.map((bar) => ({
        value: bar.close,
        label: shortDateTime(bar.time * 1000),
      })),
    [bars],
  );
  const first = bars[0];
  const last = bars[bars.length - 1];
  const winPct =
    first && last && first.open > 0
      ? ((last.close - first.open) / first.open) * 100
      : null;
  const winDol = first && last ? last.close - first.open : null;
  // `down` still drives the chart’s own colour, where a null has to pick one.
  const down = (winPct ?? 0) < 0;

  useEffect(() => {
    let alive = true;
    setBars([]);
    setLoading(true);
    void loadBars(token, span).then((next) => {
      if (alive) {
        setBars(next.bars);
        setChart({ state: next.state, reason: next.reason, stale: next.stale });
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [token.id, token.symbol, token.kind, token.uiMultiplier, span]);

  const copyId = () => {
    void navigator.clipboard.writeText(token.id).then(() => {
      setCopied(true);
      globalThis.setTimeout(() => setCopied(false), 1200);
    }).catch(() => setActionMessage("Could not copy the address. Select it to copy manually."));
  };

  const share = () => {
    const url = location.href;
    if (canShare()) {
      void shareOut({ title: token.symbol, text: token.name, url }).catch((error) => { if(error.name !== "AbortError") setActionMessage("Could not share this token. Copy the page address instead."); });
      return;
    }
    void navigator.clipboard.writeText(url).then(()=>setActionMessage("Link copied.")).catch(()=>setActionMessage("Could not copy the link. Copy the page address instead."));
  };

  // FROM INSIDE THE DRAWING, with the same bodies.

  const toggleWatch = () => {try {watchlist.toggle(token.id);} catch {setActionMessage("Could not save your watchlist on this device.");}};
  const resetChart = () => setChartRevision((value) => value + 1);
  const retryHolders = ()=>setHoldersAttempt(n=>n+1);

  /** The word beside the price: a live price, a quote, or the chart's last close. */
  const priceLabel =
    token.priceUsd == null
      ? "Close"
      : token.priceSource === "robinhood"
        ? "Quote"
        : "Price";
  const high = bars.length ? Math.max(...bars.map((b) => b.high)) : null;
  const low = bars.length ? Math.min(...bars.map((b) => b.low)) : null;

  /** What stands where the chart would, while `bars` is empty. */
  const chartWords =
              loading
                ? "Loading the chart…"
                : /**
                   * ONE SENTENCE PER STATE. This was a single line for all four
                   * — "Price history unavailable. Try another timeframe." — and
                   * that advice is true only for `none` on a short window,
                   * while for `refused` it blamed the token for our outage.
                   * read-candles.ts keeps the states apart precisely so this
                   * screen can say the right one.
                   */
                  chart.state === "refused"
                  ? chart.reason === "rate-limited"
                    ? "We're being rate-limited by the price index right now. That's our outage, not this token's — the chart should be back within a minute."
                    : chart.reason === "unreadable"
                      ? "The price index answered with something we couldn't read. That's ours to fix."
                      : "We couldn't reach the price index just now. That's our outage, not this token's."
                  : chart.state === "mismatch"
                    ? `This pool's price history is quoted for the other side of the pair, so we won't chart it as ${token.symbol}.`
                    : span === "1H" || span === "4H"
                      ? "Nothing has traded in this window. Try a longer timeframe."
                      : "No price history has printed on this pool yet.";

  /** Who bought where on the line. Ask only while there are bars. */
  const riders = () => seats.filter(seat=>seat.time >= bars[0]!.time && seat.time <= bars[bars.length-1]!.time && seat.price>0).map((seat) => ({
                name: seat.name,
                slug: seat.slug,
                index: bars.reduce(
                  (best, bar, index) =>
                    Math.abs(bar.time - seat.time) <
                    Math.abs(bars[best]!.time - seat.time)
                      ? index
                      : best,
                  0,
                ),
              }));
  /** Who may be pinned on the candles: a known time and a known price. A new list on every call. */
  const pins = () => seats.filter(s=>s.time>0 && s.price>0);

  return {
    span, setSpan, kind, setKind, bars, chart, loading, watchlist, starred, copied, actionMessage, chartRevision,
    sortBy, sortDescending, holdersAttempt, holdersRead, holderError, holderCoverage, symbolClash, activity, seats,
    orderedSeats, holders, sortHolders, chartPoints, first, last, winPct, winDol, down, copyId, share, toggleWatch,
    resetChart, retryHolders, priceLabel, high, low, chartWords, riders, pins,
  };
}
