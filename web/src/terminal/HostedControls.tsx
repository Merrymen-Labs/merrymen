"use client";

/**
 * THREE NAMES AND NOTHING ELSE. The old controls that were drawn here (sign-in,
 * deposit, take-out, limits, the risk question) are gone: today's pages stand in
 * world/places. What is left is what many files still ask for by this path.
 */
import { privyEnabled } from "@/lib/privy-client";

export type { AccountState } from "./account-state";
// Moved to its own module so it can be executed in a test; re-exported so no import moves.
export { requestJson } from "./request-json";
/**
 * WHICH SIGN-IN THE DEPLOYMENT OFFERS.
 *
 * Inlined at build time by Next. Present means Privy is configured, and X is
 * the primary route; absent means this deployment falls back to the injected
 * wallet login exactly as before. One flag, one fork, and the legacy path is
 * never removed — it is what an existing owner still uses to prove possession
 * of their tenant before linking a DID to it.
 */
export const PRIVY_BETA = privyEnabled();
