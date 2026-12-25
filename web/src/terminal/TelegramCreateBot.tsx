"use client";

import { useTelegramCreate, type TelegramCreateProps } from "@/world/logic/useTelegramCreate";
export type { TelegramCreateIntent } from "@/world/logic/useTelegramCreate";

interface Props extends TelegramCreateProps {
  /**
   * HOME'S ONE BUTTON: the same flow, drawn as a single primary control whose
   * label and action follow the setup (create, open Telegram, connect this
   * bot), with cancel as a quiet link beside it. The logic is
   * useTelegramCreate's, unchanged; only the drawing differs. When creation
   * can't start here it becomes a way to the manual path in Settings instead of
   * a dead button.
   */
  compact?: boolean;
}

export function TelegramCreateBot({ compact = false, ...props }: Props) {
  const { hasBot, disabled = false } = props;
  const {
    current, until, intent, begin, confirm, cancel, ended, phase, tryAgain, checkSetup,
  } = useTelegramCreate(props);

  if (phase === "signed-out") return <p className="mm-hint">Sign in to create a Telegram bot.</p>;
  if (phase === "has-bot") return null;
  if (compact) {
    const quietCancel = <button type="button" className="tg-one-cancel" disabled={disabled || current.busy} onClick={() => void cancel()}>Cancel</button>;
    let primary: React.ReactNode;
    let note: string | null = null;
    let secondary: React.ReactNode = null;
    if (phase === "checking") primary = <button type="button" className="mm-btn primary" disabled>Checking Telegram…</button>;
    else if (phase === "failed") { note = current.error; primary = <button type="button" className="mm-btn primary" disabled={disabled || current.busy} onClick={tryAgain}>Try again</button>; }
    else if (phase === "unsure") { note = "Checking whether your bot was saved."; primary = <button type="button" className="mm-btn primary" disabled={disabled || current.busy} onClick={checkSetup}>Check setup</button>; secondary = quietCancel; }
    else if (phase === "waiting" && intent) {
      note = intent.status === "waiting_bot" ? "Pick a name for your bot in Telegram. This updates by itself." : "Approve the new bot in Telegram, then come back here.";
      primary = current.telegramUrl ? <a className="mm-btn primary" href={current.telegramUrl} target="_blank" rel="noopener noreferrer">Open Telegram</a> : <button type="button" className="mm-btn primary" disabled>Waiting for Telegram…</button>;
      secondary = quietCancel;
    } else if (phase === "confirm" && intent) {
      note = "Telegram made your bot. Connect it to your agent.";
      primary = <button type="button" className="mm-btn primary" disabled={disabled || current.busy || until(intent) <= Date.now() || hasBot} onClick={() => void confirm()}>{current.busy ? "Connecting…" : `Connect @${intent.botUsername}`}</button>;
      secondary = quietCancel;
    } else if (phase === "connected") primary = <button type="button" className="mm-btn primary" disabled>Bot saved, starting it…</button>;
    else if (phase === "ready") {
      if (ended) note = intent?.status === "expired" ? "That setup expired. Start again when you're ready." : "That setup didn't finish. You can start again.";
      primary = <button type="button" className="mm-btn primary" disabled={disabled || current.busy} onClick={() => void begin()}>{current.busy ? "Opening Telegram…" : "Set up Telegram"}</button>;
    } else primary = <a className="mm-btn primary" href="/settings#telegram">Connect Telegram</a>;
    return <div className="tg-one" aria-label="Set up Telegram" aria-busy={current.loading || current.busy}>
      {primary}{secondary}
      {note ? <p className={current.error ? "mm-danger" : "mm-hint"} role={current.error ? "alert" : "status"}>{note}</p> : null}
    </div>;
  }
  return <div className="mm-field" aria-label="Create Telegram bot" aria-busy={current.loading || current.busy}>
    {current.loading ? <p className="mm-hint" role="status">Checking Telegram setup…</p> : null}
    {current.error ? <p className="mm-danger" role="alert">{current.error}</p> : null}
    {!current.loading && current.available === false && (!intent || ended) && !current.needsReconciliation && !hasBot ? <p className="mm-hint">Bot creation isn&apos;t available right now. You can connect an existing bot below.</p> : null}
    {!current.loading && current.available === true && (!intent || ended) && !current.needsReconciliation && !current.confirmationAttempted && !hasBot ? <>
      {ended ? <p className="mm-hint" role="status">{intent?.status === "expired" ? "This Telegram setup expired. Start again when you're ready." : "This Telegram setup didn't finish. You can start again."}</p> : null}
      <p className="mm-hint">Create your bot in Telegram, then confirm its username here. No bot token to copy.</p>
      <button type="button" className="mm-btn primary" disabled={disabled || current.busy} onClick={() => void begin()}>{current.busy ? "Preparing Telegram…" : "Create Telegram bot"}</button>
    </> : null}
    {intent && ["waiting_telegram", "waiting_bot"].includes(intent.status) ? <>
      <p className="mm-hint" role="status">{intent.status === "waiting_bot" ? "Choose a name and username for your bot in Telegram. This page will update automatically." : "Open Telegram and approve bot creation. Then come back here to confirm your bot."}</p>
      {current.telegramUrl ? <a className="mm-btn primary" href={current.telegramUrl} target="_blank" rel="noopener noreferrer">Open Telegram</a> : <p className="mm-hint">Continue in the Telegram chat you opened, or cancel this setup and start again.</p>}
      <button type="button" className="mm-btn" disabled={disabled || current.busy} onClick={() => void cancel()}>Cancel setup</button>
    </> : null}
    {intent?.status === "confirm" ? <>
      <p className="mm-hint">Telegram created <strong>@{intent.botUsername}</strong>. Check that this is the bot you just created.</p>
      <button type="button" className="mm-btn primary" disabled={disabled || current.busy || until(intent) <= Date.now() || hasBot} onClick={() => void confirm()}>{current.busy ? "Connecting…" : "Connect this bot"}</button>
      <button type="button" className="mm-btn" disabled={disabled || current.busy} onClick={() => void cancel()}>Cancel setup</button>
    </> : null}
    {/* SAVED, NOT LISTENING. The token is in Settings; the bot answers only
        once this agent's worker runs and picks it up, and only that worker
        mints the link code "Open my bot" needs. A new agent can wait for
        that, so nothing here says the bot is live. */}
    {intent?.status === "connected" ? <p className="mm-hint" role="status">{current.refreshed ? <>Bot saved as <strong>@{intent.botUsername}</strong>. It answers once your agent is running; its link to open it appears below then.</> : "Bot saved. Refreshing Settings…"}</p> : null}
    {ended && (current.confirmationAttempted || current.needsReconciliation) ? <>
      <p className="mm-hint" role="status">The connection hasn&apos;t been checked yet. Check setup or cancel before saving other settings.</p>
      <button type="button" className="mm-btn" disabled={disabled || current.busy} onClick={checkSetup}>Check setup</button>
      <button type="button" className="mm-btn" disabled={disabled || current.busy} onClick={() => void cancel()}>Cancel setup</button>
    </> : null}
    {current.error ? <button type="button" className="mm-btn" disabled={disabled || current.busy} onClick={tryAgain}>{intent?.status === "connected" ? "Refresh Settings" : "Try again"}</button> : null}
  </div>;
}
