"use client";

/**
 * SIGNING OUT HAS TO END BOTH SESSIONS, OR IT ENDS NEITHER.
 *
 * The button used to POST `/api/auth/logout` and stop there. That clears the
 * SERVER cookie and leaves Privy authenticated in the browser — and
 * `PrivySignIn`'s prove-on-authenticated effect then fires immediately,
 * re-signs, and mints a fresh session. The owner's words: "I signed out and it
 * forcefully signed me back in." There is no way out of that loop from the UI,
 * which also means no way to sign in as a different wallet.
 *
 * ORDER MATTERS AND IS THE WHOLE FIX. Privy goes first, so `authenticated` is
 * already false by the time the cookie is cleared; the effect's guard then
 * holds and nothing re-proves. Clearing the cookie first leaves a window in
 * which the effect can win the race, which is exactly the bug.
 *
 * The Privy logout is best-effort: if it throws, the server session is still
 * cleared. A half-signed-out state that forgets the server is recoverable —
 * the browser one is not, because a stale Privy session just re-proves.
 *
 * TWO HOOKS, NOT A CONDITIONAL ONE. `Providers` renders NO PrivyProvider
 * when Privy is disabled for a deployment, so `usePrivy()` would throw there.
 * The branch is on a build-time flag and each of the two calls its hooks
 * unconditionally. `useSignOut` is the one this build needs, chosen once.
 *
 * Moved word for word out of the old button.
 */
import { usePrivy } from "@privy-io/react-auth";
import { useState } from "react";
import { privyEnabled } from "@/lib/privy-client";
import { requestJson } from "@/terminal/request-json";

async function clearServerSession(): Promise<void> {
  await requestJson("/api/auth/logout", { method: "POST" });
}

export interface SignOutOptions {
  after: () => void;
  onStart?: () => void;
  /** Account switching requires complete logout: report failure instead of calling after. */
  onError?: (message: string) => void;
}

export type SignOutState = ReturnType<typeof useSignOut>;

export function useSignOutWithPrivy({ after, onStart, onError }: SignOutOptions) {
  const { logout } = usePrivy();
  const [busy, setBusy] = useState(false);
  const signOut = () => {
    setBusy(true);
    onStart?.();
    void (async () => {
      let failed = false;
      try {
        // FIRST. This is what stops the prove-on-authenticated effect.
        await logout();
      } catch {
        failed = true;
      }
      try {
        // Still clear the server even if the browser logout failed.
        await clearServerSession();
      } catch {
        failed = true;
      }
      setBusy(false);
      if (failed && onError) onError("Sign-out did not finish. Retry to end both sessions before using another account.");
      else after();
    })();
  };
  return { busy, signOut };
}

export function useSignOutServerOnly({ after, onStart, onError }: SignOutOptions) {
  const [busy, setBusy] = useState(false);
  const signOut = () => {
    setBusy(true);
    onStart?.();
    void (async () => {
      let failed = false;
      try { await clearServerSession(); } catch { failed = true; }
      setBusy(false);
      if (failed && onError) onError("Sign-out did not finish. Retry before using another account.");
      else after();
    })();
  };
  return { busy, signOut };
}

/** Which of the two this build needs. A build-time fact, so no render ever changes it. */
export const useSignOut = privyEnabled() ? useSignOutWithPrivy : useSignOutServerOnly;
