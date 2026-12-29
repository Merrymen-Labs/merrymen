/**
 * THE FLAT PRICE, ITS SETTINGS: one price per agent for a number of days, paid by the owner's own hand.
 *
 * HOUSE settings, never an owner's, and OFF until somebody sets them (docs/hosted-deploy.md, "The flat price").
 * web and orchestrator read the same names, here. A worker is given none of them: the house tells it in one word
 * whether its agent is paid for (gate.ts), as with every other switch of the house.
 *
 *   off    nothing is read, asked, said or stored
 *   watch  payments are read and counted; no owner sees or feels anything, and the operator can read who would
 *          be paid until when
 *   on     owners see the price, and an agent nobody has paid for opens nothing new
 *
 * A VALUE NOBODY CAN READ TURNS THE PLAN OFF, it is never guessed: a slip of the finger must not ask people for
 * money, nor send their money to a wrong address. `on` without a start day counts as `watch`.
 *
 * SELF-HOSTED IS OFF, whatever is set: whoever runs their own pays nobody.
 */
import { isAddress } from "viem";
import { CASH } from "../../../packages/core/src/index";

export type PlanMode = "off" | "watch" | "on";

export const DAY = 86_400;
/** Robinhood Chain. Payments are read there and nowhere else, in its dollar token. */
export const PLAN_CHAIN_ID = 4663;
export const PLAN_TOKEN = CASH.USDG.toLowerCase() as `0x${string}`;

/** Every name the plan is set by. No worker is started with any of them (orchestrator.ts childEnv). */
export const PLAN_ENV = [
  "MERRYMEN_PLAN", "MERRYMEN_PLAN_USD", "MERRYMEN_PLAN_DAYS", "MERRYMEN_PLAN_FREE_DAYS",
  "MERRYMEN_PLAN_NOTICE_DAYS", "MERRYMEN_PLAN_SINCE", "MERRYMEN_PLAN_ADDRESS",
] as const;

export interface PlanSettings {
  mode: PlanMode;
  /** Why the plan is not in the mode MERRYMEN_PLAN names, for the log; null when it is, or when nothing is set. */
  why: string | null;
  /** The price of one period, in the token's own units (six decimals). */
  priceUsd6: bigint;
  /** How many days one payment lasts. */
  days: number;
  /** Days that cost nothing, counted from the first real buy. */
  freeDays: number;
  /** An agent that existed before the start day is free until the start day and this many days. */
  noticeDays: number;
  /** 00:00 UTC of the start day, in unix seconds; null when none is set. */
  since: number | null;
  /** Where payments go, lowercase. The first is where new ones are sent; money sent to the others still counts. */
  addresses: readonly `0x${string}`[];
}

const OFF: PlanSettings = Object.freeze({
  mode: "off", why: null, priceUsd6: 15_000_000n, days: 30, freeDays: 7, noticeDays: 30, since: null, addresses: Object.freeze([]) as readonly `0x${string}`[],
}) as PlanSettings;

const yes = (v: string | undefined): boolean => ["1", "true", "yes"].includes((v ?? "").trim().toLowerCase());

/** Dollars as somebody types them ("15", "19.99") in the token's units; null when it is no price between one cent and 1,000 dollars. */
export function usd6Of(raw: string): bigint | null {
  const m = /^(\d{1,4})(?:\.(\d{1,6}))?$/.exec(raw.trim());
  if (!m) return null;
  const v = BigInt(m[1]!) * 1_000_000n + BigInt((m[2] ?? "").padEnd(6, "0"));
  return v >= 10_000n && v <= 1_000_000_000n ? v : null;
}

/** A number of whole days within these two, or null. */
function daysOf(raw: string, least: number): number | null {
  const v = raw.trim();
  if (!/^\d{1,3}$/.test(v)) return null;
  const n = Number(v);
  return n >= least && n <= 366 ? n : null;
}

/** `2027-02-01` as unix seconds of its 00:00 UTC, or null for anything that is no day of the calendar. */
export function dayOf(raw: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(ms).toISOString().slice(0, 10) === raw.trim() ? ms / 1000 : null;
}

/** The addresses named, lowercase; null when one of them is none, or one that cannot be ours. */
function addressesOf(raw: string): `0x${string}`[] | null {
  const all = raw.split(",").map((a) => a.trim()).filter(Boolean);
  // isAddress also holds a mixed-case address to its checksum, so one wrong letter is seen here.
  if (all.length === 0 || all.some((a) => !isAddress(a) || /^0x0{40}$/.test(a) || a.toLowerCase() === PLAN_TOKEN)) return null;
  return [...new Set(all.map((a) => a.toLowerCase() as `0x${string}`))];
}

export function planSettingsOf(env: Record<string, string | undefined>): PlanSettings {
  const asked = (env.MERRYMEN_PLAN ?? "").trim().toLowerCase();
  if (asked !== "watch" && asked !== "on") {
    return asked === "" || asked === "off" ? OFF : { ...OFF, why: "MERRYMEN_PLAN is none of off, watch, on" };
  }
  if (!yes(env.MERRYMEN_HOSTED) || !(env.DATABASE_URL ?? "").trim()) return { ...OFF, why: "the plan is for the hosted service only" };
  const off = (why: string): PlanSettings => ({ ...OFF, why });
  const given = (name: string): string | null => ((env[name] ?? "").trim() ? env[name]! : null);

  const usd = given("MERRYMEN_PLAN_USD");
  const priceUsd6 = usd === null ? OFF.priceUsd6 : usd6Of(usd);
  if (priceUsd6 === null) return off("MERRYMEN_PLAN_USD is no price in dollars");
  const count = (name: string, usual: number, least: number): number | null => {
    const raw = given(name);
    return raw === null ? usual : daysOf(raw, least);
  };
  const days = count("MERRYMEN_PLAN_DAYS", OFF.days, 1);
  if (days === null) return off("MERRYMEN_PLAN_DAYS is no number of days");
  const freeDays = count("MERRYMEN_PLAN_FREE_DAYS", OFF.freeDays, 0);
  if (freeDays === null) return off("MERRYMEN_PLAN_FREE_DAYS is no number of days");
  const noticeDays = count("MERRYMEN_PLAN_NOTICE_DAYS", OFF.noticeDays, 0);
  if (noticeDays === null) return off("MERRYMEN_PLAN_NOTICE_DAYS is no number of days");
  const addresses = addressesOf(env.MERRYMEN_PLAN_ADDRESS ?? "");
  if (!addresses) return off("MERRYMEN_PLAN_ADDRESS is no address money can be sent to");

  const start = given("MERRYMEN_PLAN_SINCE");
  const since = start === null ? null : dayOf(start);
  const all = { priceUsd6, days, freeDays, noticeDays, since, addresses };
  if (asked === "on" && since === null) {
    return { mode: "watch", why: start === null ? "on needs a start day (MERRYMEN_PLAN_SINCE)" : "MERRYMEN_PLAN_SINCE is no day like 2027-02-01", ...all };
  }
  return { mode: asked, why: null, ...all };
}

/** The one line the log gets at the start, or null when nothing was asked for: what is set, never what is wrong with anybody. */
export function planBootLine(s: PlanSettings): string | null {
  if (s.mode === "off") return s.why ? `plan: off — ${s.why}` : null;
  const at = s.since === null ? "no start day" : `from ${new Date(s.since * 1000).toISOString().slice(0, 10)}`;
  return `plan: ${s.mode}${s.why ? ` (${s.why})` : ""} — ${Number(s.priceUsd6) / 1e6} dollars for ${s.days} days, ${at}, first ${s.freeDays} days free, ` +
    `notice of ${s.noticeDays} days, paid to ${s.addresses[0]}${s.addresses.length > 1 ? ` (and ${s.addresses.length - 1} earlier)` : ""}`;
}
