/**
 * IS A PERMISSION OLD ENOUGH TO SAY SO TO ITS OWNER, as a function.
 *
 * Home's note about old rules asks this (world/places/home/notes.tsx). Three
 * inputs, and two of them have a third state that is not a `false`:
 *
 *   - `exists` is the SERVER's answer about whether there is an agent at all.
 *     `null` is "we have not asked yet" — distinct from "there is no agent",
 *     and collapsing the two is what makes a note flash on for an existing
 *     owner halfway through their first paint.
 *   - `grantedAt` is `null` when unread, never 0. A grant whose timestamp did
 *     not arrive is not a grant signed in 1970.
 *   - `canSign` says whether this browser could act on the advice. Offering a
 *     signature to a browser that cannot make one sends the owner to a form
 *     asking for a secret they have never had.
 */

import { wallAgeOfGrant } from "@merrymen/core";

export interface ResignPromptInput {
  /** The server's answer. `null` = unread. */
  exists: boolean | null;
  /** From the public grant, in seconds. `null` = unread. */
  grantedAt: number | null;
  /** Does this browser hold an owner key, or a usable Privy owner? */
  canSign: boolean;
}

export function resignPromptApplies(input: ResignPromptInput): boolean {
  // THE SERVER'S YES, NOT THE ABSENCE OF A NO. `exists === true` is the only
  // arm that proceeds; `false` (no agent) and `null` (unread) both stop here.
  // An owner who has not created an agent has nothing to re-sign, and /grant
  // would meet them with a form asking for a key that does not exist for them.
  if (input.exists !== true) return false;
  // A browser that cannot sign cannot follow the advice.
  if (!input.canSign) return false;
  // "unknown" is not "stale". Only a grant we have actually read, and read as
  // older than the current wall, is one we may interrupt somebody about.
  return wallAgeOfGrant(input.grantedAt === null ? null : { grantedAt: input.grantedAt }) === "predates-change";
}
