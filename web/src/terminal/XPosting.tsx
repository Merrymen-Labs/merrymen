"use client";

/**
 * POSTING ON X, DRAWN: the section on Settings. What it may say and do, and the
 * rules it keeps (the warning names the account, the switch never shows a state
 * the server has not confirmed), are useXPosting's.
 */
import { shortDateTime } from "@/lib/format";
import {
  ACTIVE_WARNING_BODY, ANSWER_WARNING_BODY, COPY, KIND_LABEL, REPLY_WARNING_BODY, STATUS_URL, WARNING_BODY,
  commentUrl, connectedAs, disconnectAsk, postingFrom, replyHint, replyWarningLead, replyWarningTitle,
  replyWarningYes, skipLabel, warningLead, warningTitle, warningYes, useXPosting, type XPostingProps,
} from "@/world/logic/useXPosting";
import { Switch } from "./ui";

export function XPosting(props: XPostingProps) {
  const x = useXPosting(props);
  const { root, dialog, lead, busy, note, asking, confirmingDisconnect, load } = x;

  if (x.phase === "off") return null;

  if (x.phase === "checking") {
    return <div className="xpost" ref={root}><p className="mm-hint" role="status">Checking your X connection…</p></div>;
  }
  if (x.phase === "signed-out") {
    return <div className="xpost" ref={root}><p className="mm-hint">{COPY.signedOut}</p></div>;
  }
  if (x.phase === "failed") {
    return (
      <div className="xpost" ref={root}>
        <p className="mm-hint" role="alert">{COPY.unread}</p>
        <div className="xpost-row">
          <button type="button" className="mm-btn" onClick={() => void load()}>Try again</button>
        </div>
      </div>
    );
  }

  const {
    account, handle, connect, onSwitch, onReplySwitch, closeWarning, confirmWarning, skip, disconnect, askDisconnect,
    keepConnected, chooseBuys, chooseCasual, choosePerDay,
  } = x;

  const noteLine = note && (
    <p className={note.alert ? "mm-danger" : "mm-hint"} role={note.alert ? "alert" : "status"}>{note.text}</p>
  );

  const connectButton = (label: string) => (
    <div className="xpost-connect">
      <button type="button" className="mm-btn primary" disabled={busy} onClick={() => void connect()}>{label}</button>
      <p className="mm-hint">{COPY.caption}</p>
    </div>
  );

  const connectedRow = handle && (
    <div className="xpost-row">
      <span className="xpost-account">{connectedAs(handle)}</span>
      {!confirmingDisconnect && (
        <button type="button" className="mm-btn" disabled={busy} onClick={askDisconnect}>Disconnect</button>
      )}
    </div>
  );

  const disconnectConfirm = confirmingDisconnect && handle && (
    <div className="xpost-confirm" role="group" aria-label="Disconnect X">
      <p>{disconnectAsk(handle)}</p>
      <div className="xpost-row">
        <button type="button" className="mm-btn" disabled={busy} onClick={() => void disconnect()}>Yes, disconnect</button>
        <button type="button" className="mm-btn" disabled={busy} onClick={keepConnected}>Keep it</button>
      </div>
    </div>
  );

  // ── nothing connected ──
  // Nothing to stop, and nothing can be started here: one line.
  if (x.phase === "unavailable") {
    return (
      <div className="xpost" ref={root}>
        <p className="mm-hint">{COPY.unavailable}</p>
        {noteLine}
      </div>
    );
  }
  if (x.phase === "not-connected") {
    return (
      <div className="xpost" ref={root}>
        <p className="mm-hint" style={{ marginTop: 0 }}>{account.repliesActive ? COPY.blurbActive : COPY.blurb}</p>
        {connectButton(COPY.connect)}
        {noteLine}
      </div>
    );
  }

  // ── connected, but to an account this screen cannot name ──
  // The warning must name the account, so without a handle there is no switch —
  // and it is still CONNECTED, never offered as "Connect X account".
  if (x.phase === "unnamed" || !handle) {
    return (
      <div className="xpost" ref={root}>
        <div className="xpost-row">
          <span className="xpost-account">An X account is connected, but merrymen can&apos;t show which one. Disconnect it and connect again.</span>
          <button type="button" className="mm-btn" disabled={busy} onClick={() => void disconnect()}>Disconnect</button>
        </div>
        {noteLine}
      </div>
    );
  }

  // ── connected, but X stopped honouring it ──
  if (x.phase === "revoked") {
    return (
      <div className="xpost" ref={root}>
        {connectedRow}
        {disconnectConfirm}
        <p className="mm-danger" role="status">{COPY.revoked}</p>
        {account.available ? connectButton(COPY.reconnect) : <p className="mm-hint">{COPY.unavailable}</p>}
        {noteLine}
      </div>
    );
  }

  return (
    <div className="xpost" ref={root}>
      {connectedRow}
      {disconnectConfirm}
      <div className="xpost-switch">
        <div>
          <strong>{COPY.toggle}</strong>
          <small className="mm-hint">
            {account.postingEnabled ? postingFrom(handle) : "Off. Nothing is posted until you turn this on."}
          </small>
        </div>
        <Switch on={account.postingEnabled} onChange={onSwitch} label={COPY.toggle} />
      </div>
      {account.repliesAvailable || account.replyEnabled ? (
        <div className="xpost-switch">
          <div>
            <strong>{COPY.replyToggle}</strong>
            <small className="mm-hint">{account.postingEnabled
              ? replyHint(handle, account.repliesActive)
              : "Turn posting on to allow selected comment replies."}</small>
          </div>
          <Switch on={account.replyEnabled} onChange={onReplySwitch} label={COPY.replyToggle} />
        </div>
      ) : null}
      {!account.repliesAvailable && <p className="mm-hint">{COPY.repliesUnavailable}</p>}
      {noteLine}

      {account.prefs && (
        <section className="xpost-list-block" aria-label={COPY.whatItPosts}>
          <h3 className="xpost-list-title">{COPY.whatItPosts}</h3>
          <p className="mm-hint">{COPY.helloAlways}</p>
          <div className="xpost-switch">
            <div>
              <strong>{COPY.buys}</strong>
              <small className="mm-hint">
                {COPY.buysHint} <a href="/settings#trencher-mode">{COPY.trencher}</a>.
              </small>
            </div>
            <Switch on={account.prefs.buys} onChange={chooseBuys} label={COPY.buys} />
          </div>
          <div className="xpost-switch">
            <div>
              <strong>{COPY.casual}</strong>
              <small className="mm-hint">{account.repliesActive ? COPY.casualHintActive : COPY.casualHint}</small>
            </div>
            <Switch on={account.prefs.casual} onChange={chooseCasual} label={COPY.casual} />
          </div>
          <div className="xpost-row" role="group" aria-label={COPY.perDay}>
            <span>{COPY.perDay}</span>
            {[null, ...Array.from({ length: account.perDayMax }, (_, i) => i + 1)].map((n) => {
              const chosen = (account.prefs?.perDay ?? null) === n;
              return (
                <button
                  key={n ?? "usual"}
                  type="button"
                  aria-pressed={chosen}
                  className={chosen ? "mm-btn primary" : "mm-btn"}
                  disabled={busy}
                  onClick={() => choosePerDay(n)}
                >
                  {n ?? COPY.perDayUsual}
                </button>
              );
            })}
          </div>
          <small className="mm-hint">{COPY.perDayHint}</small>
        </section>
      )}

      {account.postingEnabled && (
        <section className="xpost-list-block" aria-label={COPY.comingUp}>
          <h3 className="xpost-list-title">{COPY.comingUp}</h3>
          {account.upcoming.length === 0 ? (
            <p className="mm-hint">{COPY.nothingWaiting}</p>
          ) : (
            <ul className="xpost-list">
              {account.upcoming.map((p) => (
                <li key={p.id} className="xpost-post">
                  <p>{p.body}</p>
                  {commentUrl(p) && <a href={commentUrl(p)!} target="_blank" rel="noreferrer noopener">View comment</a>}
                  <div className="xpost-meta">
                    <span>
                      {KIND_LABEL[p.kind] ?? "Post"} · {p.dueAt <= Date.now() ? "going out soon" : `goes out around ${shortDateTime(p.dueAt)}`}
                    </span>
                    <button type="button" className="mm-btn" disabled={busy} aria-label={skipLabel(p)} onClick={() => void skip(p.id)}>
                      {COPY.skip}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {account.recent.length > 0 && (
        <section className="xpost-list-block" aria-label={COPY.posted}>
          <h3 className="xpost-list-title">{COPY.posted}</h3>
          <ul className="xpost-list">
            {account.recent.map((p) => (
              <li key={p.id} className="xpost-post">
                <p>{p.body}</p>
                {commentUrl(p) && <a href={commentUrl(p)!} target="_blank" rel="noreferrer noopener">View comment</a>}
                <div className="xpost-meta">
                  <span>{p.kind === "reply" ? "Comment reply · " : p.kind === "answer" ? "Answer to a tag · " : ""}{shortDateTime(p.sentAt)}</span>
                  {STATUS_URL.test(p.url) && (
                    <a href={p.url} target="_blank" rel="noreferrer noopener">{COPY.viewOnX}</a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {asking && (
        <dialog
          ref={dialog}
          className="portfolio-dialog xpost-dialog"
          aria-labelledby="xpost-warning-title"
          aria-describedby="xpost-warning-lead"
          onCancel={(event) => {
            event.preventDefault();
            closeWarning();
          }}
        >
          <div className="portfolio-dialog-header">
            <h2 id="xpost-warning-title">{asking.replies ? replyWarningTitle(asking.handle) : warningTitle(asking.handle)}</h2>
          </div>
          <div className="portfolio-body">
            <p id="xpost-warning-lead" ref={lead} tabIndex={-1}>
              <strong>{asking.replies ? replyWarningLead(asking.handle, asking.active === true) : warningLead(asking.handle)}</strong>
            </p>
            {(asking.replies ? (asking.active ? ANSWER_WARNING_BODY : REPLY_WARNING_BODY) : asking.active ? ACTIVE_WARNING_BODY : WARNING_BODY).map((line) => <p key={line}>{line}</p>)}
            <div className="resign-actions">
              <button type="button" className="mm-btn primary" disabled={busy} onClick={() => void confirmWarning()}>
                {asking.replies ? replyWarningYes(asking.handle) : warningYes(asking.handle)}
              </button>
              <button type="button" className="mm-btn" disabled={busy} onClick={closeWarning}>{COPY.notNow}</button>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
