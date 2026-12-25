"use client";

/** "The app updated, your trading permission did not": drawn from world/logic/useResignPrompt.ts, which holds the reasons and signs nothing. */
import { useResignPrompt } from "@/world/logic/useResignPrompt";

export function ResignPrompt(props: Parameters<typeof useResignPrompt>[0]) {
  const { phase: shown, dialog, dismiss, go } = useResignPrompt(props);

  if (shown === "hidden") return null;

  return (
    <>
      <dialog ref={dialog} className="portfolio-dialog resign-dialog" aria-labelledby="resign-prompt-title"
        onCancel={(event) => { event.preventDefault(); dismiss(); }}>
        <div className="portfolio-dialog-header">
          <div>
            <h2 id="resign-prompt-title">Your trading permission is out of date</h2>
            <p>It was signed before the last update, so your agent may refuse trades it looks able to make.</p>
          </div>
          <button type="button" className="mm-btn" onClick={dismiss} aria-label="Close">✕</button>
        </div>
        <div className="portfolio-body">
          {/* WHAT IT COSTS AND WHAT IT CHANGES, because re-signing is not
              nothing: it re-seals the permission around today's settings and
              today's wall. The grant screen shows the diff before signing —
              this says enough to decide to go there, and no more. */}
          <p>Renewal first revokes the old permissions on-chain, which requires network fees, then asks you to sign the replacement. Your account address stays the same.</p>
          <p className="mm-hint">The new permission is sealed around today’s settings, so anything you have changed since you last signed takes effect at the same time. You will see what changes before you sign.</p>
          <div className="resign-actions">
            <button type="button" className="mm-btn primary" onClick={go}>Re-sign my permission →</button>
            <button type="button" className="mm-btn" onClick={dismiss}>Not now</button>
          </div>
        </div>
      </dialog>

      {/* THE PART THAT DOES NOT GO AWAY.
          Proposals.tsx refuses a dismiss button outright, on the grounds that
          "a banner somebody closed is a fact nobody ever acts on" — and it is
          right, for a condition the owner has to act on before the agent works.
          The dialog can be closed, because a modal that reopens every visit is
          one people learn to click through. What is left behind is this: quiet,
          inline, and present for as long as the permission is actually old. */}
      {shown === "strip" && (
        <aside className="desk-notice resign-strip" aria-label="Trading permission out of date">
          <strong>Trading permission is out of date</strong>
          <p>Signed before the last update. Your agent may refuse trades it looks able to make.</p>
          <button type="button" className="mm-btn" onClick={go}>Review renewal and fees →</button>
        </aside>
      )}
    </>
  );
}
