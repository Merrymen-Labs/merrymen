/**
 * WHAT STOPS HIS ARM when an order was turned back, by the rule that stopped it
 * (`REJECT_RULES` in worker/src/thesis-policy.ts). It picks a picture and
 * nothing else: the words are always the rule's own sentence.
 *
 *   wall   the permission the owner signed      belt   a limit of ours or the owner's, for a day or a loss
 *   smoke  the market went away                 nail   it could have been bought and not sold again
 *   bag    not enough in the pocket             mist   something could not be read, so nothing was risked
 *   gate   Merrymen, or the owner's own switch, holds it
 */
import type { Pose, Stopper } from "../engine/api";

const BY: Record<Stopper, string> = {
  wall: "per-trade-cap asset-allowlist target-allowlist transfer-recipient-allowlist no-exit not-armed dead-policy grant-too-wide wrong-chain no-curve-adapter energy-not-granted enable-too-wide enable-replayed enable-redundant nonce-changed perps-wallet-spot perp-not-granted perp-grant-expiring perp-per-trade-cap perp-market-not-allowed",
  belt: "deposit-cap daily-cap ops-cap drawdown-breaker energy-too-small would-exhaust-contributions perp-open-notional-cap perp-collateral-cap perp-max-opens perp-entries-halted",
  smoke: "no-route no-quote no-liquidity slippage curve-graduated energy-no-quote energy-tax would-not-land burns-too-much gas-absurd gas-unstable perp-market-inactive perp-below-min perp-no-position",
  nail: "sell-locked cannot-be-sold comes-back-short perp-stop-inside-liquidation",
  bag: "no-gas no-cash insufficient-balance prefund-short",
  mist: "holding-unread funding-unproved sell-unverified rehearsal-unread route-unread curve-provenance gas-unreadable gas-paymaster-unexpected prefund-unverified enable-unverified energy-tax-unreadable energy-unreadable energy-in-flight perp-unpriced perp-venue-unready perp-venue-incident perp-close-in-flight perp-side-mismatch perp-leverage-unset perp-leverage-mismatch perp-stop-required perp-order-malformed perp-add-to-position",
  gate: "rollout-hold real-trading-not-open sells-only no-executor live-not-enabled asked-in-practice energy-needs-live draining perp-not-enabled perp-live-not-enabled perp-operator-off perp-live-not-yet",
};
const STOPPERS: ReadonlyMap<string, Stopper> = new Map((Object.keys(BY) as Stopper[]).flatMap((by) => BY[by].split(" ").map((rule) => [rule, by] as const)));

/** A rule nobody here knows is a wall: something said no. */
export const stopperOf = (rule: string | null | undefined): Stopper => (rule && STOPPERS.get(rule)) || "wall";
/** Every rule with a place in the table, for the test that holds it to the worker's list. */
export const PLACED: ReadonlySet<string> = new Set(STOPPERS.keys());

const AFTER: Record<Stopper, Pose> = { wall: "wall", belt: "belt", smoke: "empty", nail: "empty", bag: "bag", mist: "shrug", gate: "gate" };
/** How he stands afterwards. */
export const poseAfter = (rule: string | null | undefined): Pose => AFTER[stopperOf(rule)];
