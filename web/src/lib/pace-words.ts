/**
 * WHAT IS SAID WHEN SOMEBODY ASKS FASTER THAN A PERSON DOES (lib/pace.ts).
 *
 * The server answers with one of these and the pages show it as it came, so
 * both take it from here. Each says what happened and when to ask again, and
 * the one for an order says first of all that nothing was ordered.
 */
/** The `code` of every such answer; its status is 429. */
export const SLOW_DOWN = "slow-down";
/** In the talk, where the agent itself answers. */
export const SLOW_TALK = "That was a lot at once. Ask me again in a minute.";
/** A buy, a sale, or the search for the coin that one of them names. */
export const SLOW_ORDER = "That was a lot at once. Nothing was ordered. Ask me again in a minute.";
/** Everywhere else, where nobody in particular is speaking. */
export const SLOW_PAGE = "That was a lot at once. Try again in a minute.";
