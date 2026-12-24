/**
 * WHAT SIGNS A ONE-TIME CHALLENGE AND A RECOVERY TICKET.
 *
 * Hosted: MERRYMEN_SESSION_SECRET, required. Every replica has to agree on it,
 * and a guessable one is a forged ticket, so its absence stays a refusal.
 *
 * Self-hosted: nothing in the CLI has ever set that variable, so asking for it
 * made both throw. That was not a harmless 500. A renewal stops the agent, then
 * asks for a ticket so the old permission can be cancelled — the owner was left
 * with a stopped agent and no way to finish. One process serves the whole
 * dashboard there, and both of these are worthless within fifteen minutes, so
 * the process makes its own secret and forgets it when it exits. An owner who
 * restarts halfway signs the challenge once more.
 *
 * NOT FOR SESSIONS. A sign-in cookie lives for a week and belongs to hosted
 * mode; lib/auth keeps refusing to mint one without the real secret.
 */
import { randomBytes } from "node:crypto";
import { isHostedMode, sessionSecret } from "@merrymen/core";

// On globalThis because Next may load this module once per route: a ticket
// minted by one route has to read as genuine in the other.
const HOLDER = Symbol.for("merrymen.selfHostedRelaySecret");

export function relaySecret(): string {
  const configured = sessionSecret();
  if (configured) return configured;
  if (isHostedMode()) throw new Error("MERRYMEN_SESSION_SECRET is not set (hosted mode requires a 32+ char secret)");
  const holder = globalThis as { [HOLDER]?: string };
  return (holder[HOLDER] ??= randomBytes(32).toString("base64url"));
}
