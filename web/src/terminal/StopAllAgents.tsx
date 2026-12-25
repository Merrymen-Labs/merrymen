"use client";

import { useStopAll } from "@/world/logic/useStopAll";

export { currentStopFence, rememberStopped, resetStopFenceForTest, useStopFence, wasStopped, type StopAllSession, type StopFence } from "@/world/logic/useStopAll";

/** The drawing alone: everything it knows and does, and the tab's one stop fence, is world/logic/useStopAll.ts. */
export function StopAllAgents(props: Parameters<typeof useStopAll>[0]) {
  const {
    phase, ownFailed, review, sending, panel, stop, ready, shown,
    what, question, openReview, closeReview, checkLoginAgain,
  } = useStopAll(props);

  if (phase === "signed-out") return null;
  return <section className="perps-stop-all" aria-label="Stop all agents">
    <h2>Stop all agents</h2>
    <p>{what}</p>
    {!review && <button type="button" className="perps-stop-all-button" disabled={!ready || sending} onClick={openReview}>Stop all agents</button>}
    {!ready && (ownFailed
      ? <p role="status">Your login could not be confirmed, and the stop is bound to it. <button type="button" onClick={checkLoginAgain}>Check again</button></p>
      : <p role="status">Confirming your login…</p>)}
    {review && <section className="perps-confirm" ref={panel} tabIndex={-1} role="region" aria-label="Confirm stopping all agents">
      <h3>Stop all agents for this login?</h3>
      {review.hosted && <p>Signed in as <code>{review.address}</code></p>}
      <p>{question}</p>
      <button type="button" className="perps-stop-all-button" disabled={sending} onClick={() => void stop()}>{sending ? "Stopping…" : "Stop all agents now"}</button>
      <button type="button" disabled={sending} onClick={closeReview}>Cancel</button>
    </section>}
    {shown && <p className="perps-notice" role="status">{shown}</p>}
  </section>;
}
