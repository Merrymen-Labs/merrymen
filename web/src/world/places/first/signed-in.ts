"use client";
/**
 * WHO IS SIGNED IN, as they know themselves: their mail or their name on X. Null where nobody can say; then the page
 * speaks of "your sign-in". And whether the wallet that comes with the sign-in may still be on its way.
 */
import { usePrivy, useWallets } from "@privy-io/react-auth";
import { privyEnabled } from "@/lib/privy-client";

export interface SignedIn { way: "email" | "x"; who: string }
function useWithPrivy(): SignedIn | null {
  const { authenticated, user } = usePrivy(); if (!authenticated || !user) return null;
  return user.twitter?.username ? { way: "x", who: `@${user.twitter.username}` } : user.email?.address ? { way: "email", who: user.email.address } : null;
}
function useComing(): boolean { const { ready, authenticated } = usePrivy(), { ready: wallets } = useWallets(); return !ready || (authenticated && !wallets); }
/** Which of the two this build needs is known when it is built, so no render ever changes it. */
const ON = privyEnabled();
export const useSignedIn = ON ? useWithPrivy : (): SignedIn | null => null;
export const useWalletComing = ON ? useComing : (): boolean => false;
