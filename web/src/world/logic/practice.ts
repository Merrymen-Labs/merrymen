/**
 * REAL MONEY OR PRACTICE, for a trade in a public post.
 *
 * `paper` on a post is its author's setting today: it turns for every old trade
 * on the day the author changes over. What happened to the trade itself is the
 * sentence the publisher wrote for it (`outcomeOf` in worker/src/thesis-policy.ts),
 * so that sentence decides. A post without one is real only where the setting
 * plainly says so.
 */
import { IN_FLIGHT_TEXT, outcomeOf } from "@merrymen/thesis";

const PRACTICE = outcomeOf("paper", null).text;
/** The chain answered, or was asked: only real orders are ever sent to it. */
const REAL: readonly unknown[] = [outcomeOf("landed", null).text, outcomeOf("reverted", null).text, IN_FLIGHT_TEXT];

export function wasPractice(post: { paper?: unknown; outcomeText?: unknown }): boolean {
  if (post.outcomeText === PRACTICE) return true;
  return REAL.includes(post.outcomeText) ? false : post.paper !== false;
}
