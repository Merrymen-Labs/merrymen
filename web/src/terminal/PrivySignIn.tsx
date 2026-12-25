"use client";

/**
 * CONTINUE TO SIGN IN — the first thing a tester sees.
 *
 * This is the drawing. The wallet, the proof and their deadlines are in
 * world/logic/usePrivySignIn.ts.
 */

import { startReason, usePrivySignIn } from "@/world/logic/usePrivySignIn";

export { PRIVY_PROOF_TIMEOUT_MS, PRIVY_START_TIMEOUT_MS, PRIVY_WALLET_TIMEOUT_MS } from "@/world/logic/usePrivySignIn";

export function PrivySignIn({ onDone, directX = false }: { onDone: () => void; directX?: boolean }) {
  const {
    start, authenticated, startError, restarting, tryAgain, resetSignIn, phase, error, choosing, label, waiting,
    signInWithEmail, signInWithX, continueSignIn, canStartOver, startOver,
  } = usePrivySignIn({ onDone, directX });

  if (start === "loading") return <div className="hosted-auth"><button className="flow-primary" disabled>Loading…</button></div>;
  if (start === "stuck") {
    return (
      <div className="hosted-auth">
        {startError
          ? <p role="alert" className="flow-error">Sign-in couldn’t start: {startReason(startError)}</p>
          : <p role="status" className="hosted-auth-note">Sign-in is taking longer than usual.</p>}
        <p className="hosted-auth-note">A browser extension or network filter may be blocking the sign-in service. Try again, open this page in a private window, or reset sign-in on this browser.</p>
        <div className="hosted-signin-methods" role="group" aria-label="Sign-in recovery">
          <button className="flow-primary" disabled={restarting} onClick={tryAgain}>Try again</button>
          <button className="flow-secondary" disabled={restarting} onClick={resetSignIn}>Reset sign-in</button>
        </div>
        <p className="hosted-auth-note">Reset signs this browser out of the sign-in service only. Your agents and their saved keys stay.</p>
      </div>
    );
  }

  return (
    <div className="hosted-auth">
      {choosing ? <>
        <div className="hosted-signin-methods" role="group" aria-label="Sign-in options">
          <button className="flow-primary" onClick={signInWithEmail}>Continue with email</button>
          <button className="flow-secondary" onClick={signInWithX}>Continue with X</button>
        </div>
        <p className="hosted-auth-note">Use the same email or X account when you return.</p>
      </> :
      <button
        className="flow-primary"
        disabled={waiting}
        onClick={continueSignIn}
      >
        {label}
      </button>}
      <div role="status" aria-live="polite">
        {phase === "authorising" && <p className="hosted-auth-note">Complete verification in the sign-in dialog to continue.</p>}
        {phase === "provisioning" && <p className="hosted-auth-note">Connecting your account’s wallet. If you’re new, Merrymen creates it once.</p>}
        {phase === "proving" && <p className="hosted-auth-note">Approve the sign-in signature if prompted. It proves you own this account and does not allow trading.</p>}
      </div>
      {error && <p role="alert" className="flow-error">{error}</p>}
      {canStartOver && (
        <button className="flow-secondary" disabled={phase === "resetting"} onClick={() => void startOver()}>Start over</button>
      )}
    </div>
  );
}
