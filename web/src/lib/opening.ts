/**
 * WHAT A NEW AGENT IS ALLOWED TODAY, AND NEVER A GUESS.
 *
 * The rule lives with the orchestrator (worker/src/fleet-rollout.ts), and so do
 * the two values it is made of. This server has neither. What it can read is
 * the orchestrator's own word: once a minute it writes down which rollout is in
 * force, in the row the operator's check reads too (fleet-heartbeat.ts). So the
 * answer here is that word, no older than ten minutes. Silence, an old word or
 * one we do not know is "unknown", because telling somebody "real trading is
 * open" when it is not would cost them a deposit made for nothing.
 *
 * Only the level leaves this file. How many agents are named, whether the fleet
 * was stopped by hand, who else is running: none of it is a visitor's business.
 */
import { ADMISSION_LEVELS, admissionFrom, type AdmissionLevel } from "../../../worker/src/worker-admission";
import type { PublicHeartbeat } from "../../../worker/src/fleet-heartbeat";

/** An admitted level, `held` (nothing is started for a new agent), or `unknown`. */
export type OpeningLevel = AdmissionLevel | "held" | "unknown";

export interface Opening {
  level: OpeningLevel;
  /** Unix seconds: when the orchestrator last said so. Null when nobody has, or on an owner's own machine. */
  asOf: number | null;
  /** Only with `unknown`: nothing was said lately, it could not be read, or it said something new to us. */
  why: "no-word" | "unread" | "not-understood" | null;
}

/** What an outside check allows before it calls a beat stale (fleet-heartbeat.ts). */
export const OPENING_FRESH_SEC = 10 * 60;

const NEW_AT = new RegExp(`^\\d+ named \\(new at (${ADMISSION_LEVELS.join("|")})\\)$`);

/** The rollout's own name for itself (fleet-rollout.ts scopeName), as the level a new agent gets under it. */
function levelOf(scope: string): AdmissionLevel | "held" | null {
  if (scope === "all" || scope === "all (unset off Railway)") return "trade";
  if (scope === "none" || scope === "REFUSED" || /^\d+ named$/.test(scope)) return "held";
  return (NEW_AT.exec(scope)?.[1] as AdmissionLevel | undefined) ?? null;
}

export const openingUnread: Opening = Object.freeze({ level: "unknown", asOf: null, why: "unread" });

/** Hosted: from what the orchestrator last wrote. */
export function openingFrom(beats: readonly PublicHeartbeat[]): Opening {
  const beat = beats.find((b) => b.role === "orchestrator");
  if (!beat || beat.beatAgeSec > OPENING_FRESH_SEC) return { level: "unknown", asOf: beat?.beatAt ?? null, why: "no-word" };
  // Stopped by hand: nothing is started for anybody, whatever the rollout says.
  if (beat.halted) return { level: "held", asOf: beat.beatAt, why: null };
  const level = beat.rollout && levelOf(beat.rollout.scope);
  return level ? { level, asOf: beat.beatAt, why: null } : { level: "unknown", asOf: beat.beatAt, why: "not-understood" };
}

/** An owner's own machine: the one worker's own level, read the way the worker reads it. */
export function openingHere(env: Record<string, string | undefined>): Opening {
  return { level: admissionFrom(env.MERRYMEN_ADMISSION_LEVEL, false).level, asOf: null, why: null };
}
