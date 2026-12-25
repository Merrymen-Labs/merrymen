"use client";

import { ArrowUpRight, ChartNoAxesCombined, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import { LIGHTER_MARKETS_V1 } from "@merrymen/core";
import { fullDateTime as when, marketPrice, pctPts } from "../lib/format";
import { usePerpsAccount } from "./usePerpsAccount";
import { perpsMoney } from "./perps-client";
import { SignIn } from "./HostedControls";
import { SkeletonRows } from "./Skeleton";
import { PerpsChart } from "./PerpsChart";
import { StopAllAgents } from "./StopAllAgents";
import { perpsDeskKey, usePerpsDesk } from "@/world/logic/usePerpsDesk";
import "./perps-desk.css";

export function PerpsModeBadge() {
  return <span className="perps-mode-badge" title="Simulated trading. No real funds are used.">Paper</span>;
}

export function PerpsLinks() {
  return <nav className="perps-actions" aria-label="Perps wallet navigation"><a href="/perps">Terminal</a><a href="/settings?wallet=perps">Settings</a><a href="/grant?wallet=perps">Wallet &amp; permission</a><a href="/withdraw?wallet=perps">Withdraw &amp; recover</a><a href="/perps/join">Request access</a></nav>;
}

export function PerpsScreen() {
  const state = usePerpsAccount();
  const identity = perpsDeskKey(state);
  // Outside the desk's identity key: the stop's answer must outlive the
  // remount its own refresh causes. Once the first read has answered, even
  // with a failure: the stop confirms the login itself when the wallet read
  // cannot (and shows nothing to a signed-out visitor).
  return <>
    <PerpsDesk key={identity} state={state}/>
    {(state.account || state.error) && <div className="perps-desk"><StopAllAgents session={state.account?.session ?? null} onDone={state.refresh}/></div>}
  </>;
}

function PerpsDesk({ state }: { state: ReturnType<typeof usePerpsAccount> }) {
  const {
    account, busy, error, refresh, market, setMarket, ledgerView, setLedgerView, windowKey, setWindow, data, review,
    sending, reviewPanel, command, message, accountKey, signedIn, hasAccount, report, loading, confirm,
    actionsBlocked, chart, summary, symbol, windowLabel, phase, chartPhase, bookPhase, activityPhase, askClose,
    askCloseAll, askReset, cancelReview,
  } = usePerpsDesk({ state });
  const noAccount = <div className="perps-empty-state"><Wallet size={28} aria-hidden="true"/><h3>Your positions will appear here</h3><p>{signedIn ? "Set up your approved account to start a trading session." : "Sign in to view your positions and activity."}</p></div>;
  return <section className="perps-desk perps-terminal">
    <header className="perps-terminal-header">
      <div><div className="perps-title-row"><h1>Perpetuals</h1><PerpsModeBadge/></div><p>Find your edge. Keep your limits.</p></div>
      <PerpsLinks/>
    </header>
    <nav className="perps-market-tabs" aria-label="Choose a market">
      {["BTC", "ETH", "SOL", "HYPE"].map(value => <button type="button" key={value} aria-pressed={market === `${value}-PERP`} onClick={() => setMarket(`${value}-PERP`)}>{value}<span> / USD</span></button>)}
      <label><span className="sr-only">All markets</span><select aria-label="All markets" value={market} onChange={event => setMarket(event.target.value)}>{LIGHTER_MARKETS_V1.map(item => <option key={item.key} value={item.key}>{item.symbol} / USD</option>)}</select></label>
    </nav>
    <div className="perps-workbench">
      <section className="perps-market-panel" aria-label="Market chart">
        <header className="perps-market-header">
          <div className="perps-market-title"><span className="perps-symbol" aria-hidden="true">{symbol.slice(0, 1)}</span><div><h2>{symbol}<span> / USD</span></h2><span className="perps-eyebrow">Perpetual · Lighter</span></div></div>
          <dl className="perps-market-stats">
            <div><dt>Last candle</dt><dd>{marketPrice(summary?.last ?? null)}</dd></div>
            <div><dt>{windowLabel} window change</dt><dd data-tone={summary && summary.changePct >= 0 ? "up" : summary ? "down" : undefined}>{pctPts(summary?.changePct ?? null)}</dd></div>
            <div><dt>Window high</dt><dd>{marketPrice(summary?.high ?? null)}</dd></div>
            <div><dt>Window low</dt><dd>{marketPrice(summary?.low ?? null)}</dd></div>
          </dl>
        </header>
        <div className="perps-chart-toolbar"><h3><ChartNoAxesCombined size={15} aria-hidden="true"/> Chart <span>MARK PRICE</span></h3><div className="perps-windows" aria-label="Chart history window">{(["24h", "7d", "30d"] as const).map(value => <button key={value} type="button" aria-pressed={windowKey === value} onClick={() => setWindow(value)}>{value.toUpperCase()}</button>)}</div></div>
        <div className="perps-chart-frame">{chartPhase === "failed" ? <div className="perps-empty-state" role="alert"><ChartNoAxesCombined size={28} aria-hidden="true"/><h3>Chart unavailable</h3><p>{data.chartError}</p></div> : chart ? <PerpsChart data={chart}/> : <div className="perps-empty-state" role="status"><ChartNoAxesCombined size={28} aria-hidden="true"/><p>{chartPhase === "unavailable" ? "Market history is unavailable while your account is being verified." : "Loading market history…"}</p></div>}</div>
      </section>
      <aside className="perps-account-panel" aria-label="Perps account">
        <div className="perps-panel-heading"><h2>Your account</h2><button type="button" aria-label="Refresh account" title="Refresh account" disabled={busy} onClick={refresh}><RefreshCw size={15} aria-hidden="true"/></button></div>
        <p className="perps-account-status">{phase === "checking" ? "Checking connection" : phase === "unread" ? "Connection unavailable" : phase === "connected" ? "Wallet connected" : phase === "needs-setup" ? "Setup required" : "Not connected"}</p>
        {loading && <SkeletonRows rows={3} label="Loading your Perps wallet"/>}
        {error && <p className="perps-notice" role="alert">{error}</p>}
        {account && !signedIn && <div className="perps-access"><div className="perps-access-icon"><Wallet size={26} aria-hidden="true"/></div><h3>Your next move starts here.</h3><p>Sign in to manage your account. Trading access is approved by an administrator.</p><SignIn onDone={refresh}/><a className="perps-text-link" href="/perps/join">Have an access code? <ArrowUpRight size={14} aria-hidden="true"/></a></div>}
        {signedIn && !hasAccount && <div className="perps-access"><div className="perps-access-icon"><ShieldCheck size={26} aria-hidden="true"/></div><h3>Make it your terminal.</h3><p>Request access with your code. Once approved, set up your separate Perps wallet.</p><a className="flow-primary" href="/perps/join">Request access <ArrowUpRight size={15} aria-hidden="true"/></a><a className="perps-text-link" href="/create?for=perps">Already approved? Set up wallet</a></div>}
        {hasAccount && <>
          <dl className="perps-account-metrics"><div><dt>Collateral</dt><dd>{report ? perpsMoney(report.collateralMicro) : "Not reported"}</dd></div><div><dt>Open notional</dt><dd>{report ? perpsMoney(report.openNotionalMicro) : "Not reported"}</dd></div><div><dt>Missing stops</dt><dd data-tone={report && report.stopsMissing > 0 ? "down" : undefined}>{report?.stopsMissing ?? "Not reported"}</dd></div></dl>
          {report?.entriesHalted && <p className="perps-notice" role="status">Close all has halted new entries. An explicit practice reset is required to start a new book.</p>}
          {report?.incident && <p className="perps-notice" role="alert">The worker reports an incident. Review its status before changing the book.</p>}
          {report?.blocker && <p className="perps-notice" role="status">Entry status: {report.blocker}.</p>}
          <a className="flow-primary" href="/settings?wallet=perps">Manage strategy <ArrowUpRight size={15} aria-hidden="true"/></a>
          <details className="perps-account-details"><summary>Wallet &amp; worker status</summary><p className="perps-address">Account <code>{accountKey}</code></p><p>Worker heartbeat: {account?.status.heartbeatUnread ? "could not be read" : account?.status.workerAliveAt == null ? "not reported" : when(account.status.workerAliveAt * 1000)}.</p>{report && <><p>Worker rail: {report.mode}.</p><p>Venue report: {report.venueReadAt === null ? "not reported" : when(report.venueReadAt)}.</p><p>Protection checked: {report.protectAt === null ? "not reported" : when(report.protectAt)}.</p></>}</details>
          {account?.status.workerStale === true && <p className="perps-notice" role="status">This worker is overdue; its report may be stale.</p>}
        </>}
        <div className="perps-guardrails"><ShieldCheck size={16} aria-hidden="true"/><div><strong>Risk controls, built in.</strong><p>Simulated funds. No deposit required. Approved accounts only.</p></div></div>
        <div className="perps-panel-links"><a href="/grant?wallet=perps">Wallet &amp; permission</a><a href="/withdraw?wallet=perps">Withdraw &amp; recover</a></div>
      </aside>
    </div>
    <section className="perps-ledger" aria-label="Positions and activity">
      <div className="perps-ledger-tabs"><div>{(["positions", "activity"] as const).map(value => <button type="button" key={value} aria-pressed={ledgerView === value} onClick={() => setLedgerView(value)}>{value === "positions" ? "Positions" : "Activity"}{value === "positions" && report && <span>{report.positions.length}</span>}</button>)}</div>{hasAccount && <div className="perps-ledger-actions"><button type="button" disabled={actionsBlocked} onClick={askCloseAll}>Close all &amp; halt entries</button><button type="button" disabled={actionsBlocked} onClick={askReset}>Reset practice book</button></div>}</div>
      {!hasAccount ? noAccount : ledgerView === "positions" ? <>
        {bookPhase === "loading" ? <p role="status">Loading the worker&apos;s report…</p> : bookPhase === "not-said" ? <p className="perps-notice">The worker has not reported its book yet. This does not mean there are no positions.</p> : bookPhase === "unreadable" || !report ? <p className="perps-notice" role="status">The book could not be read. Positions and balances are unknown.</p> : bookPhase === "empty" ? <div className="perps-empty-state"><ChartNoAxesCombined size={28} aria-hidden="true"/><h3>No positions in this report.</h3><p>New positions will appear here when your strategy opens them.</p></div> : <div className="perps-table-wrap"><table><thead><tr><th>Market</th><th>Side / size</th><th>Entry / mark</th><th>Margin / unrealized</th><th>Stop / liquidation</th><th>Action</th></tr></thead><tbody>{report.positions.map(position => <tr key={position.market}><th scope="row">{position.market}</th><td><span data-tone={position.side === "long" ? "up" : "down"}>{position.side} {position.baseAmount}</span><br/>{position.leverage ?? "Unknown"}×</td><td>{position.entryPrice}<br/>{position.markPrice ?? "Not reported"}</td><td>{perpsMoney(position.marginMicro)}<br/>{perpsMoney(position.unrealizedMicro)}</td><td>{position.stopTrigger ?? "Not reported"}<br/>{position.liqPrice ?? "Not reported"}</td><td><button type="button" disabled={actionsBlocked} onClick={() => askClose(position.market)}>Close {position.market}</button></td></tr>)}</tbody></table></div>}
      </> : <>{activityPhase === "failed" ? <p className="perps-notice" role="alert">{data.activityError}</p> : activityPhase === "loading" || !data.activity ? <p role="status">Loading recorded activity…</p> : activityPhase === "unreadable" || data.activity.state !== "ok" ? <p className="perps-notice">Activity could not be read. An empty list would not be evidence of no trades.</p> : <>{activityPhase === "empty" ? <div className="perps-empty-state"><ChartNoAxesCombined size={28} aria-hidden="true"/><h3>No recorded fills or funding in the last 30 days.</h3><p>Execution history will appear here.</p></div> : <ol className="perps-activity">{data.activity.items.map(item => <li key={item.id}><time dateTime={new Date(item.timeMs).toISOString()}>{when(item.timeMs)}</time> · {item.market} · {item.kind === "fill" ? <>{item.effect} {item.side} {item.sizeExact} at {item.priceExact}; fee {perpsMoney(item.feeMicro)}; realized {perpsMoney(item.realizedMicro)}</> : <>Funding {perpsMoney(item.paymentMicro)}</>}</li>)}</ol>}{data.activity.unknownRows > 0 && <p>{data.activity.unknownRows} rows could not be interpreted.</p>}{data.activity.truncated && <p>Only the latest activity is shown.</p>}</>}</>}
    </section>
    {review && <section className="perps-confirm" ref={reviewPanel} tabIndex={-1} role="region" aria-label="Confirm practice action"><h2>{review.action.kind === "reset" ? "Reset this practice book?" : review.action.kind === "close" ? `Close ${review.action.market}?` : "Close all practice positions and halt entries?"}</h2><p>Perps account <code>{review.account.status.grant?.smartAccount}</code></p><p>{review.action.kind === "reset" ? "This starts a new simulated accounting epoch, clears practice positions and lifts the Close-all entry halt. Recorded history remains. It does not change your Spot book or enable live trading." : "The worker attempts the exit using its current book and prices. This is a request, not a guaranteed fill."}</p>{review.action.kind === "close-all" && review.action.unread && <p>The report is unreadable. Close all asks the worker to close every book it holds; this build supports paper only.</p>}<button type="button" disabled={sending} onClick={() => void confirm()}>{sending ? "Sending…" : "Confirm practice action"}</button><button type="button" disabled={sending} onClick={cancelReview}>Cancel</button></section>}
    {message && <p className="perps-notice" role="status">{message}</p>}{command?.id && <p>Command reference: <code>{command.id}</code></p>}
    <footer className="perps-terminal-footer"><span>Robinhood Chain <span aria-hidden="true">/</span> Isolated Perps wallet</span><span>Market history refreshes every 30s</span></footer>
  </section>;
}
