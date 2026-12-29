/**
 * WHAT THE FLAT PRICE MEANS FOR ONE OWNER, worked out from the server's own answer (lib/plan-answer.ts) and from nothing
 * else. Where the server says nothing about a price, there is none, and nothing here is ever asked.
 */
import type { OwnPlan, PlanOffer } from "@/lib/plan-answer";

export type { OwnPlan, PlanOffer };
const DAY = 86_400;

/** Where this owner stands, as their own status carries it. Null: there is no price, and nobody hears of one. */
export function planOf(status: unknown): OwnPlan | null {
  const p = (status as { plan?: OwnPlan | null } | null | undefined)?.plan;
  return p && typeof p === "object" && typeof p.price === "number" && p.price > 0 && /^0x[0-9a-f]{40}$/i.test(p.payTo) ? p : null;
}

/** Paying is offered when there is something to pay for: at rest, or when the end is near. Nobody is led to pay twice for the same days. */
const SOON_DAYS = 10;
export const mayPay = (p: OwnPlan, nowSec: number): boolean => p.state !== "unread" && p.until !== null && p.until - nowSec <= SOON_DAYS * DAY;

/** What it is that ends, or has ended: days somebody paid for, the free ones, or there never were any. */
export type PlanEnd = "paid" | "free" | "none";
export const endOf = (p: OwnPlan): PlanEnd => (p.state === "paid" || (p.state === "resting" && p.paid > 0) ? "paid" : p.freeDays > 0 ? "free" : "none");

/** In Home's words, wherever it is said that nothing new is bought: at Home, in the talk and beside the money. */
export const RESTS_SAID = { paid: "nRestsPaid", free: "nRestsFree", none: "nRestsNone" } as const satisfies Record<PlanEnd, string>;

/** What Home has to say about it: three days before the end, and when it is over. */
export type PlanNote = { rests: boolean; end: PlanEnd; until: number };
export function planNote(p: OwnPlan | null | undefined, nowSec: number): PlanNote | null {
  if (!p || p.until === null || p.state === "unread" || (p.state !== "resting" && p.until - nowSec > 3 * DAY)) return null;
  return { rests: p.state === "resting", end: endOf(p), until: p.until };
}

/** Which part of what is in there one payment takes, in whole percent. Null where that is not known, or too little lies there to pay. */
export const shareOf = (price: number, worth: number | null): number | null => (worth !== null && worth >= price && price > 0 ? Math.max(1, Math.round((price / worth) * 100)) : null);

/** The price as the answer about new agents carries it. Anything else is no price. */
export function readOffer(body: unknown): PlanOffer | null {
  const p = (body as { plan?: Partial<PlanOffer> } | null)?.plan, ok = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
  return p && ok(p.price) && p.price > 0 && ok(p.days) && p.days > 0 && ok(p.freeDays) ? { price: p.price, days: p.days, freeDays: p.freeDays } : null;
}
/** How the free days are said: a week is a week, and where there are none nobody speaks of them. */
export const freeAs = (freeDays: number): "week" | "days" | "none" => (freeDays === 7 ? "week" : freeDays > 0 ? "days" : "none");
