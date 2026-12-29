/**
 * WHO STANDS BEFORE THE CHEST. One answer, in this order. Whoever could only not be read is never sent away as a
 * newcomer, and whoever has stopped their agent still finds the way to their money.
 */
import type { Shell } from "../../logic/useShell";

export type Who =
  /** Nobody knows yet. */ | "reading" /** The account did not answer. */ | "unread" /** Nobody is signed in. */ | "out"
  /** The books are held for a check. */ | "check" /** An agent with a permission, also an ended one. */ | "own"
  /** An agent without one. */ | "stopped" /** Signed in, and no agent. */ | "none" /** Only a Perps wallet. */ | "perps";

export function whoOf(s: Pick<Shell, "account" | "accountFailed" | "recovery" | "ownerChecking" | "stoppedAgent"> & { owner: { kind: string } }): Who {
  const a = s.account; if (!a) return s.accountFailed ? "unread" : "reading";
  if (a.session.hosted && !a.session.address) return "out"; if (s.recovery) return "check"; if (a.status.exists) return "own";
  if (s.stoppedAgent) return "stopped"; if (s.ownerChecking) return "reading"; return s.owner.kind === "perps-only" ? "perps" : "none";
}
