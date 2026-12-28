"use client";
/**
 * SIGNING IN on a page outside the app. Which of the two ways it is was decided when the app was built. It stays where
 * it stands from the first press until it is done: taking it off the page while a window is open would cancel it.
 */
import { privyEnabled } from "@/lib/privy-client";
import { announceSignedIn } from "@/lib/resign-anchor";
import { Aside, Plate } from "../../kit/plate";
import { plainly } from "../../logic/plainly";
import { startReason, usePrivySignIn } from "../../logic/usePrivySignIn";
import { useWalletSignIn } from "../../logic/useWalletSignIn";

/** Pages that were opened signed out hear of it first, then this one goes on. */
export function SignIn({ onDone }: { onDone: () => void }) {
  const done = () => { announceSignedIn(); onDone(); };
  return privyEnabled() ? <KnownSignIn onDone={done} /> : <WalletSignIn onDone={done} />;
}

const Line = ({ children }: { children: string }) => <p className="o-sign-line">{children}</p>;

/** By email or by X. Inside the Android app only X is offered, and it opens at once. */
export function KnownSignIn({ onDone, directX = false }: { onDone: () => void; directX?: boolean }) {
  const s = usePrivySignIn({ onDone, directX });
  if (s.start === "loading") return <div className="o-sign"><Plate busy>Loading…</Plate></div>;
  if (s.start === "stuck") return <div className="o-sign">
    {s.startError ? <p role="alert" className="o-oops">Sign-in couldn’t start: {startReason(s.startError)}</p> : <p role="status">Sign-in is taking longer than usual.</p>}
    <Line>A browser extension or network filter may be blocking the sign-in service. Try again, open this page in a private window, or reset sign-in on this browser.</Line>
    <div className="o-acts" role="group" aria-label="Sign-in recovery"><Plate busy={s.restarting} onPress={s.tryAgain}>Try again</Plate><Aside busy={s.restarting} onPress={s.resetSignIn}>Reset sign-in</Aside></div>
    <Line>Reset signs this browser out of the sign-in service only. Your agents and their saved keys stay.</Line>
  </div>;
  return <div className="o-sign">
    {s.choosing
      ? <><div className="o-acts" role="group" aria-label="Sign-in options"><Plate onPress={s.signInWithEmail}>Continue with email</Plate><Plate onPress={s.signInWithX}>Continue with X</Plate></div><Line>Use the same email or X account when you return.</Line></>
      : <div className="o-acts"><Plate busy={s.waiting} onPress={s.continueSignIn}>{s.label}</Plate></div>}
    <div role="status" aria-live="polite">
      {s.phase === "authorising" && <Line>Complete verification in the sign-in dialog to continue.</Line>}
      {s.phase === "provisioning" && <Line>Connecting your account’s wallet. If you’re new, Merrymen creates it once.</Line>}
      {s.phase === "proving" && <Line>Approve the sign-in signature if prompted. It proves you own this account and does not allow trading.</Line>}
    </div>
    {s.error && <p role="alert" className="o-oops">{plainly(s.error)}</p>}
    {s.canStartOver && <Aside busy={s.phase === "resetting"} onPress={() => void s.startOver()}>Start over</Aside>}
  </div>;
}

/** With the wallet in this browser: still the only way an owner from before proves that the agent is theirs. */
export function WalletSignIn({ onDone }: { onDone: () => void }) {
  const { busy, error, signIn } = useWalletSignIn({ onDone });
  return <div className="o-sign"><div className="o-acts"><Plate busy={busy} onPress={() => void signIn()}>{busy ? "Waiting for wallet…" : "Sign in with wallet"}</Plate></div>{error && <p role="alert" className="o-oops">{plainly(error)}</p>}</div>;
}
