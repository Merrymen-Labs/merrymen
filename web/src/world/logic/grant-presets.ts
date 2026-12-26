/**
 * The limits a permission may be signed with: the three presets, the smallest
 * and largest each limit may be, and how each one is typed. Moved word for word
 * out of terminal/screens/Wallet.tsx, which reads them from here.
 */
import { DEFAULT_PERMISSION_DAYS, MAX_USDG_UI } from "@merrymen/core";
import type { AmountField } from "@/lib/parse-amount";
import type { GrantCaps } from "@/lib/session";

/**
 * The outlaw's caps. Its lifetime is the shared monthly default
 * (`DEFAULT_PERMISSION_DAYS`) like every preset's: a temperament here is about
 * how much MONEY the agent may move, not about how often its owner must sign.
 * Fourteen days used to sit here under the words "the sensible default" while
 * the form actually opened on the scout's seven.
 */
export const DEFAULTS: GrantCaps = {
  perTradeUsdg: 50,
  dailyUsdg: 500,
  expiryDays: DEFAULT_PERMISSION_DAYS,
  maxDrawdownPct: 10,
  maxOpsPerDay: 48,
};

/**
 * THE SMALLEST EACH CAP MAY BE SEALED AT, and why a floor exists at all.
 *
 * Every one of these is a number that, at zero, makes the agent permanently
 * unable to act — and a signature cannot be edited afterwards. `maxDrawdownPct:
 * 0` is the sharpest: policy.ts then computes `0bps >= 0bps` and refuses every
 * non-exit intent for the life of the grant.
 *
 * The ceiling is deliberately absent. A cap is the owner's own limit on their
 * own money and they may set it as high as they like; the floor exists only to
 * stop them signing a permission that permits nothing.
 */
export const CAP_FLOOR: Record<keyof GrantCaps, number> = {
  perTradeUsdg: 1,
  dailyUsdg: 1,
  expiryDays: 1,
  maxDrawdownPct: 1,
  maxOpsPerDay: 1,
};

/**
 * THE SHAPE OF EACH CAP AS A TYPED FIELD: precision, floor, ceiling.
 *
 * This replaces `clampCap`, which did `Number(raw)` and fell back to the
 * floor on anything unreadable. Two things were wrong with that, and both cost
 * money rather than convenience:
 *
 *   `Number("")` is 0, and 0 IS finite — so the `!Number.isFinite` guard never
 *   fired on an empty field. `Math.max(1, Math.floor(0))` then sealed a cap of
 *   ONE USDG into a signature that cannot be edited for the life of the grant,
 *   with no error and nothing on screen to notice.
 *
 *   `Math.floor` applied to every cap, so a 10.50 per-trade limit was signed
 *   as 10 — an edit to a number the owner was in the middle of reading.
 *
 * Money keeps its cents; days, trades and percent are whole by construction.
 *
 * THE 90-DAY CEILING IS THIS FORM'S CHOICE, NOT THE SIGNER'S. Nothing that
 * signs or stores a grant caps its lifetime that low: the web signer and
 * /api/grants require only at least one day, and the SDK and partner path allow
 * up to 365. Ninety is where an owner typing a lifetime stops on this screen —
 * three monthly renewals' worth — and because it sits below every limit
 * downstream, a value that parses here cannot be refused later by the thing
 * being signed.
 */
export const CAP_FIELDS: Record<keyof GrantCaps, AmountField> = {
  perTradeUsdg: { maxDecimals: 2, min: CAP_FLOOR.perTradeUsdg, max: MAX_USDG_UI, dollars: true },
  dailyUsdg: { maxDecimals: 2, min: CAP_FLOOR.dailyUsdg, max: MAX_USDG_UI, dollars: true },
  expiryDays: { maxDecimals: 0, min: CAP_FLOOR.expiryDays, max: 90 },
  maxDrawdownPct: { maxDecimals: 0, min: CAP_FLOOR.maxDrawdownPct, max: 50 },
  maxOpsPerDay: { maxDecimals: 0, min: CAP_FLOOR.maxOpsPerDay, max: 10_000 },
};

/** One-click cap presets — pick a temperament, tweak if you like, ride. */
export const PRESETS: { id: string; icon: string; label: string; blurb: string; caps: GrantCaps }[] = [
  {
    id: "scout",
    icon: "shield",
    label: "cautious · the scout",
    // "The default" lives HERE, on the preset the form actually opens on
    // (GrantPage's first state, and what "start over" resets to) — it used to
    // label the outlaw, which nothing ever opened on.
    blurb: "the default — tiny trades, tight leash",
    caps: { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: DEFAULT_PERMISSION_DAYS, maxDrawdownPct: 5, maxOpsPerDay: 24 },
  },
  {
    id: "outlaw",
    icon: "target",
    label: "balanced · the outlaw",
    blurb: "more room, once you've watched it trade",
    caps: DEFAULTS,
  },
  {
    id: "warlord",
    icon: "bolt",
    label: "bold · the warlord",
    blurb: "bigger arrows, wider walls",
    caps: { perTradeUsdg: 200, dailyUsdg: 2000, expiryDays: DEFAULT_PERMISSION_DAYS, maxDrawdownPct: 15, maxOpsPerDay: 96 },
  },
];

export const sameCaps = (a: GrantCaps, b: GrantCaps) =>
  (Object.keys(a) as (keyof GrantCaps)[]).every((k) => a[k] === b[k]);
