/**
 * WHAT THE PAGES ARE TOLD ABOUT THE FLAT PRICE (worker/src/plan).
 *
 * Nothing at all, unless it is switched on. Then an owner's own status says where they stand, and the answer about new
 * agents says what one costs. While it is off no field is added, no table is read and nobody is asked, so every page
 * reads exactly what it read before there was a price.
 */
import { ownPlan, type OwnPlan } from "../../../worker/src/plan/answers";
import { planSettingsOf, type PlanSettings } from "../../../worker/src/plan/settings";
import { withReadDb } from "./ledger";

export type { OwnPlan };
/** What a new owner is told before they sign anything. */
export interface PlanOffer { price: number; days: number; freeDays: number }

/** The settings, once owners are meant to know of them. Null: it is off, or the house only watches. */
export function planInForce(env: Record<string, string | undefined> = process.env): PlanSettings | null {
  const s = planSettingsOf(env);
  return s.mode === "on" ? s : null;
}

export function offerPart(env: Record<string, string | undefined> = process.env): { plan?: PlanOffer } {
  const s = planInForce(env);
  return s ? { plan: { price: Number(s.priceUsd6) / 1e6, days: s.days, freeDays: s.freeDays } } : {};
}

type Limit = (work: Promise<OwnPlan>, late: () => Promise<OwnPlan>) => Promise<OwnPlan>;
/** The part of an owner's status. What could not be read, or not in time, is said as that and never as "not paid". */
export async function ownPart(owner: string, limit: Limit, env: Record<string, string | undefined> = process.env, read: typeof withReadDb = withReadDb): Promise<{ plan?: OwnPlan }> {
  const s = planInForce(env);
  if (!s) return {};
  const now = Math.floor(Date.now() / 1000), unread = () => ownPlan(null, s, owner, now);
  return { plan: await limit(read((db) => ownPlan(db, s, owner, now), "spot").catch(unread), unread) };
}
