"use client";
/**
 * THE PRACTICE PERPS DESK, WITHOUT ITS DRAWING.
 *
 * Everything the old Perps screen knew above its `return`, moved word for word:
 * the chart and the record read for this wallet and no other, one reviewed
 * command at a time, sent once, and the worker's own answer to it. Nothing here
 * says a position closed because it was asked to.
 */
import { useEffect, useRef, useState } from "react";
import { readPerpsActivity, type PerpsActivityResponse } from "@/lib/perps-activity";
import { readChartResponse } from "@/lib/perps-chart-response";
import type { ChartResponse, ChartWindow } from "@/lib/perps-chart-data";
import { walletUrl } from "@/lib/wallet-param";
import type { usePerpsAccount } from "@/terminal/usePerpsAccount";
import { fetchAccountForSession } from "@/terminal/account-session";
import { paperReport, samePerpsIdentity, submitPerpsAction, type PerpsCommand } from "@/terminal/perps-client";
import { requestJson } from "@/terminal/request-json";
import { startRefreshLoop } from "@/terminal/refresh-loop";
import type { AccountState } from "@/terminal/HostedControls";
import { marketSummary } from "@/terminal/perps-market-summary";

type Action = Parameters<typeof submitPerpsAction>[1];
const errorText = (error: unknown) => error instanceof Error ? error.message : "The read could not be completed.";

type PerpsState = ReturnType<typeof usePerpsAccount>;

/**
 * Whose desk it is: the React `key` a drawing gives the part that calls
 * usePerpsDesk, so one wallet's review, command and answer never stand over
 * another's. The stop of all agents is drawn outside that key.
 */
export const perpsDeskKey = (state: PerpsState) => state.account?.status.grant?.smartAccount ?? state.account?.session.address ?? "signed-out";

export type PerpsDeskState = ReturnType<typeof usePerpsDesk>;

export function usePerpsDesk({ state }: { state: PerpsState }) {
  const { account, report: response, busy, error, refresh } = state;
  const [market, setMarket] = useState("BTC-PERP");
  const [ledgerView, setLedgerView] = useState<"positions" | "activity">("positions");
  const [windowKey, setWindow] = useState<ChartWindow>("24h");
  const [data, setData] = useState<{ chart: ChartResponse | null; activity: PerpsActivityResponse | null; chartError: string; activityError: string }>({ chart: null, activity: null, chartError: "", activityError: "" });
  const [review, setReview] = useState<{ account: AccountState; action: Action } | null>(null);
  const [sending, setSending] = useState(false);
  const reviewPanel = useRef<HTMLElement>(null);
  useEffect(() => { if (review) reviewPanel.current?.focus(); }, [review]);
  const [command, setCommand] = useState<(PerpsCommand & { kind: Action["kind"] }) | null>(null);
  const [message, setMessage] = useState("");
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const accountKey = account?.status.grant?.smartAccount ?? null;
  const owner = account?.session.hosted ? account.session.address : null;
  const signedIn = account !== null && (!account.session.hosted || account.session.address !== null);
  const hasAccount = !!account?.status.exists;
  const report = response?.report.state === "ok" ? paperReport(response.report.report) : null;
  const loading = !account && !error;

  useEffect(() => {
    let active = true;
    setData({ chart: null, activity: null, chartError: "", activityError: "" });
    if (!account) return;
    const expected = account;
    const loop = startRefreshLoop({ everyMs: 30_000, paused: () => document.hidden, report() {}, pass: async () => {
      const query = { market, book: "paper" as const, window: windowKey };
      const path = accountKey ? "/api/perps/chart" : "/api/perps/market";
      const params = new URLSearchParams({ market, window: windowKey, ...(accountKey ? { book: "paper" } : {}) });
      const chartRead = requestJson<unknown>(walletUrl(`${path}?${params}`, "perps")).then(raw => {
        const parsed = readChartResponse(raw, query);
        if (!parsed || (accountKey && !samePerpsIdentity(parsed, expected))) throw new Error("The chart could not be verified for this wallet.");
        if (active) setData(value => ({ ...value, chart: parsed, chartError: "" }));
      }).catch(error => { if (active) setData(value => ({ ...value, chart: null, chartError: errorText(error) })); });
      const activityRead = accountKey ? requestJson<unknown>(walletUrl("/api/perps/activity?market=all&book=paper", "perps")).then(raw => {
        const parsed = readPerpsActivity(raw, { market: "all", book: "paper" });
        if (!parsed || !samePerpsIdentity(parsed, expected)) throw new Error("Activity could not be verified for this wallet.");
        if (active) setData(value => ({ ...value, activity: parsed, activityError: "" }));
      }).catch(error => { if (active) setData(value => ({ ...value, activity: null, activityError: errorText(error) })); }) : Promise.resolve();
      await Promise.all([chartRead, activityRead]);
      return true;
    } });
    return () => { active = false; loop.stop(); };
  }, [accountKey, owner, account?.session.hosted, market, windowKey]);

  useEffect(() => {
    if (!command?.id || !account || command.state === "done" || command.state === "expired") return;
    let active = true;
    const id = command.id;
    const loop = startRefreshLoop({ everyMs: 5_000, paused: () => document.hidden, report() {}, pass: async () => {
      try {
        const current = await fetchAccountForSession(account.session, "perps");
        if (current.kind !== "ready" || current.account.status.grant?.smartAccount.toLowerCase() !== accountKey?.toLowerCase()) throw new Error("Your wallet changed; this command's outcome has not been confirmed.");
        const query = new URLSearchParams({ id, expectedAccount: accountKey!, ...(owner ? { owner } : {}) });
        const path = command.kind === "reset" ? "/api/paper-reset" : "/api/orders";
        const result = await requestJson<PerpsCommand>(walletUrl(`${path}?${query}`, "perps"));
        if (!result || result.id !== id || !["queued", "running", "done", "expired"].includes(result.state ?? "")) throw new Error("No answer for this command yet. Check the book before asking again.");
        if (active) {
          setCommand({ ...result, kind: command.kind });
          setMessage(result.state === "done" ? result.result || "The worker finished without an explanation. Check the book before asking again." : result.state === "expired" ? "The command expired before it was claimed." : `Command ${result.state}. A queued command is not a completed trade.`);
          if (result.state === "done" || result.state === "expired") refresh();
        }
        return true;
      } catch (error) { if (active) setMessage(errorText(error)); return false; }
    } });
    return () => { active = false; loop.stop(); };
  }, [command?.id, command?.state === "done" || command?.state === "expired", accountKey, owner, refresh]);

  async function confirm() {
    if (!review || inFlight.current) return;
    inFlight.current = true; setSending(true); setMessage("");
    try {
      const checked = await fetchAccountForSession(review.account.session, "perps");
      if (!mounted.current) return;
      if (checked.kind !== "ready" || checked.account.status.grant?.smartAccount.toLowerCase() !== review.account.status.grant?.smartAccount.toLowerCase()) throw new Error("Your account changed. Review the current wallet before confirming.");
      const result = await submitPerpsAction(review.account, review.action);
      if (!mounted.current) return;
      setCommand({ ...result, state: "queued", kind: review.action.kind });
      setMessage("Command queued. Waiting for the worker's answer; no completed trade or reset is confirmed yet.");
      refresh();
    } catch (error) { if (mounted.current) setMessage(errorText(error)); }
    finally { inFlight.current = false; if (mounted.current) { setSending(false); setReview(null); } }
  }
  const actionsBlocked = sending || command?.state === "queued" || command?.state === "running";
  // Never label the last historical candle as a current executable quote.
  const chart = data.chart?.market === market && data.chart.window === windowKey ? data.chart : null;
  const summary = marketSummary(chart);
  const symbol = market.replace(/-PERP$/, "");
  const windowLabel = windowKey === "24h" ? "24H" : windowKey === "7d" ? "7D" : "30D";

  // What each part of the desk has to say, checked in the order the old one did.
  const phase = loading ? "checking" : error ? "unread" : hasAccount ? "connected" : signedIn ? "needs-setup" : "signed-out";
  const chartPhase = data.chartError ? "failed" : chart ? "shown" : error ? "unavailable" : "loading";
  /** Not said and not readable are both "unknown", never an empty book. */
  const bookPhase = !response ? "loading" : response.report.state === "not-said" ? "not-said" : !report ? "unreadable" : report.positions.length === 0 ? "empty" : "positions";
  const activityPhase = data.activityError ? "failed" : !data.activity ? "loading" : data.activity.state !== "ok" ? "unreadable" : data.activity.items.length === 0 ? "empty" : "items";

  // From inside the drawing, with the same bodies. Each only opens the review; confirm() sends.
  const askCloseAll = () => setReview({ account: account!, action: { kind: "close-all", unread: !report } });
  const askReset = () => setReview({ account: account!, action: { kind: "reset" } });
  const askClose = (positionMarket: string) => setReview({ account: account!, action: { kind: "close", market: positionMarket } });
  const cancelReview = () => setReview(null);

  return {
    account, response, busy, error, refresh, market, setMarket, ledgerView, setLedgerView, windowKey, setWindow, data,
    setData, review, setReview, sending, setSending, reviewPanel, command, setCommand, message, setMessage, inFlight,
    mounted, accountKey, owner, signedIn, hasAccount, report, loading, confirm, actionsBlocked, chart, summary,
    symbol, windowLabel, phase, chartPhase, bookPhase, activityPhase, askClose, askCloseAll, askReset, cancelReview,
  };
}
