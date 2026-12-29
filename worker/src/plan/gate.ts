/**
 * IS THIS AGENT PAID FOR? What the worker makes of the house's one word, and what follows from it.
 *
 * AT REST IT OPENS NOTHING NEW, and that is all. No new buy of its own, and no question to a model about one. Every
 * sale, stop and sell rule, the look at a coin it holds, the owner's own order (a buy by word too: that is the
 * owner's hand), a renewal and a withdrawal never ask here: they do not read the energy plan either (index.ts), and
 * this is one more reason in it, not a second gate somewhere else. What is on its way goes to its end.
 *
 * WHAT COULD NOT BE READ COUNTS AS PAID: no file, half a file, a word nobody knows, a word that is an hour old, an
 * end that has not come. An agent rests only on a fresh, whole sentence that says so.
 *
 * NOT ASKED UNLESS THE HOUSE SAYS THERE IS A PLAN (PLAN_WORD_ENV): without it no file is looked for.
 *
 * Pure, but for the one read of the file, which is handed in by the tests.
 */
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { EnergyPlan } from "../energy";

export type PlanGate = "paid" | "free" | "resting";

/** Set by the orchestrator for the workers it starts while the plan is on, and never inherited (orchestrator.ts childEnv). */
export const PLAN_WORD_ENV = "MERRYMEN_PLAN_WORD";
/** Older than this, the house's word is no word: the fleet writes it every few minutes. */
export const PLAN_WORD_MAX_AGE_SEC = 3_600;

export interface PlanWord {
  state: PlanGate;
  /** Up to when nothing more has to be paid; null while the free days have not begun. */
  until: number | null;
  /** When the house wrote this, unix seconds. */
  at: number;
}

export const planWordFile = (home: string): string => path.join(home, "plan.json");

/** Written by the orchestrator only: temp, then rename, so that nobody reads half of it. */
export function writePlanWord(home: string, word: PlanWord): void {
  mkdirSync(home, { recursive: true });
  const tmp = path.join(home, ".plan.json.tmp");
  writeFileSync(tmp, JSON.stringify(word), { encoding: "utf8", mode: 0o600 });
  renameSync(tmp, planWordFile(home));
}
export function dropPlanWord(home: string): void {
  rmSync(planWordFile(home), { force: true });
}

/** The table: what this text says about the agent at this moment. */
export function planGateOf(raw: string | null, nowSec: number): PlanGate {
  if (raw === null) return "paid";
  let w: Partial<Record<keyof PlanWord, unknown>>;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return "paid";
    w = parsed as typeof w;
  } catch {
    return "paid";
  }
  const fresh = typeof w.at === "number" && nowSec - w.at <= PLAN_WORD_MAX_AGE_SEC && w.at <= nowSec + 300;
  if (!fresh) return "paid";
  if (w.state === "free") return "free";
  return w.state === "resting" && typeof w.until === "number" && w.until <= nowSec ? "resting" : "paid";
}

function readWord(home: string): string | null {
  try {
    return readFileSync(planWordFile(home), "utf8");
  } catch {
    return null;
  }
}

/** The gate as it stands now. Without the house's switch it is `paid`, and nothing is read. */
export function planGateNow(
  home: string, env: Record<string, string | undefined> = process.env, nowSec = Math.floor(Date.now() / 1000), read = readWord,
): PlanGate {
  return env[PLAN_WORD_ENV] === "1" ? planGateOf(read(home), nowSec) : "paid";
}

/** The room for new trades of an agent at rest: none, and below zero, so that whoever says why does not say "energy" (strategies/types.ts). */
export const AT_REST = -1;

/**
 * THE TICK'S PLAN WITH THE GATE IN IT. Paid or free: the plan as it was, the same object. At rest: no room for a new
 * trade, the reviews exactly as the agent's own energy has them, and no notice about energy, which is not the reason.
 * The plan from before is kept in it (`awake`), so that a payment ends the rest also in a tick whose energy could not
 * be read again.
 */
export function atRest(plan: EnergyPlan, gate: PlanGate): EnergyPlan {
  const awake = plan.awake ?? plan;
  if (gate !== "resting") return awake;
  return { ...awake, mode: "enforce", throttled: true, enforce: true, entries: { used: null, allowed: 0, left: AT_REST, open: false }, told: true, awake };
}
