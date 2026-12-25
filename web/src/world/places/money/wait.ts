/**
 * WHAT MONEY CANNOT MEND, said before anybody is shown an address. Owners once sent dollars exactly as they were told and
 * got no trade, because the missing thing was never money. The page can still be opened: it is their money.
 */
import type { Kind } from "../../logic/sentence";
import { standOf, type Stand } from "./stand";

export type First =
  /** "Wait with the money.", and why. */ | { kind: "wait"; why: "held" | "not-open" | "sells-only" | "no-executor" | "switched-off" | "check" }
  /** The permission has to be renewed first. */ | { kind: "stand"; stand: Stand }
  /** Nothing to wait for, but worth knowing. */ | { kind: "line"; why: "picked" | "picked-late" | "silent" }
  | null;
export function firstOf(kind: Kind, rule: string | null | undefined): First {
  if (kind === "check" || kind === "held" || kind === "not-open" || kind === "no-executor" || kind === "switched-off") return { kind: "wait", why: kind };
  if (rule === "sells-only") return { kind: "wait", why: "sells-only" }; const stand = standOf(kind); if (stand?.act) return { kind: "stand", stand };
  return kind === "picked" || kind === "picked-late" || kind === "silent" ? { kind: "line", why: kind } : null;
}
