"use client";
/**
 * TELL YOUR AGENT HOW TO WORK — AND APPROVE WHAT THAT CHANGES, IN ONE TAP.
 *
 * This is the drawing. Reading the owner's words or an agent's link, and saving
 * what they approve, are in world/logic/useTellHim.ts.
 */
import { riskWarning } from "@merrymen/core";
import { EXAMPLES, useTellHim, type SettingsProposalProps } from "@/world/logic/useTellHim";

export function SettingsProposal(props: SettingsProposalProps) {
  const { glance, text, setText, submit, proposed, rows, refused, fromLink, nothing, status, error, applied, saved, approve, dismiss } = useTellHim(props);

  return (
    <section className="mm-wrap" aria-labelledby="tell-your-agent" style={{ marginBottom: 16 }}>
      <div className="mm-section" id="tell-your-agent">Tell your agent how to work</div>
      <p className="mm-hint" style={{ marginTop: 0 }}>
        Say it in your own words and approve the changes in one tap. This works in Telegram and in Chat too — just tell
        your agent.
      </p>
      <ul className="mm-hint" aria-label="At a glance" style={{ margin: "0 0 10px", paddingLeft: 18 }}>
        {glance.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <form
        onSubmit={submit}
        style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
      >
        <input
          aria-label="Tell your agent how to work"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`e.g. “${EXAMPLES[0]}”`}
          style={{ flex: "1 1 260px", minWidth: 0 }}
        />
        <button className="mm-btn" type="submit" disabled={!text.trim()}>
          Show me the changes
        </button>
      </form>
      <div className="mm-chips" aria-label="Examples" style={{ marginTop: 8 }}>
        {EXAMPLES.slice(1).map((ex) => (
          <button key={ex} type="button" className="mm-chip" onClick={() => setText(ex)}>
            {ex}
          </button>
        ))}
      </div>

      {saved && (
        <p role="status" className="mm-note">
          ✓ Saved — {applied.join(" · ")}. It takes effect within a minute.
        </p>
      )}
      {saved && error && <p role="alert" className="mm-danger">{error}</p>}

      {nothing && (
        <p role="status" className="mm-note">
          I couldn&apos;t find a setting to change in that. Try something like “each buy $20, stop loss 8%”, or ask your
          agent in Chat.
        </p>
      )}

      {proposed && (
        <div className="mm-hint" role="region" aria-label="Proposed changes" style={{ border: "1px solid currentColor", borderRadius: 8, padding: 12 }}>
          <b>{fromLink ? "Your agent suggested these changes" : rows.length === 1 ? "Here's the change" : `Here are the ${rows.length} changes`}</b>
          {fromLink && (
            <p style={{ margin: "4px 0 0" }}>
              Check each one before approving — anyone can make a link like this, and nothing changes until you tap
              Approve.
            </p>
          )}
          {rows.length > 0 && (
            <ul style={{ margin: "8px 0", paddingLeft: 18 }}>
              {rows.map((r) => {
                const warn = riskWarning(r.risk, r.after);
                return (
                  <li key={r.key} data-key={r.key}>
                    <b>{r.label}</b>: {r.beforeText} → <b>{r.afterText}</b>
                    {warn && <div className="mm-danger">⚠️ {warn}</div>}
                  </li>
                );
              })}
            </ul>
          )}
          {refused.length > 0 && (
            <ul style={{ margin: "8px 0", paddingLeft: 18 }} aria-label="Not included">
              {refused.map((r, i) => (
                <li key={`${r.phrase}-${i}`}>
                  <b>{r.phrase}</b> — {r.reason}
                </li>
              ))}
            </ul>
          )}
          {error && (
            <p role="alert" className="mm-danger">
              {error}
            </p>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            {rows.length > 0 && (
              <button className="mm-btn" type="button" onClick={approve} disabled={status === "applying"}>
                {status === "applying" ? "Saving…" : rows.length === 1 ? "Approve" : `Approve all ${rows.length}`}
              </button>
            )}
            <button className="mm-btn" type="button" onClick={dismiss}>
              Dismiss
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
