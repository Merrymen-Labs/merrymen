/**
 * THE FIRST REAL MONEY, WHILE ITS RECEIPTS ARE STILL BEING READ.
 *
 * A hosted account's first deposits are booked once, from the chain's own
 * receipts, and only while the account holds nothing but cash
 * (initial-capital.ts). Any buy before that ends the one chance to do it: the
 * account is no longer cash only, so the proof can never finish, and it trades
 * for good with nobody knowing what was put in. No profit figure, no fee, and a
 * Brain told the capital is unknown.
 *
 * AND THE TWO WERE A RACE. The proof wants a quiet minute after the deposit
 * (BOOKING_CONFIRMATIONS) and a chain that answers every read, and the first
 * strategy buy went out in the same tick as a proof that had just failed. A
 * deposit seconds before a tick was enough, or one refused log read on the day
 * real trading is opened for many accounts at once.
 *
 * So a buy waits for the proof (policy.ts `funding-unproved`). Not for ever: a
 * proof that cannot be made, because money also left the account, must not
 * leave an agent that never buys. The wait ends FIRST_FUNDING_WAIT_MS after
 * this process first saw the money, whatever the proof then says.
 *
 * THE LOSS LIMIT DOES NOT WAIT FOR ANY OF THIS. Nothing is booked yet, so the
 * lifetime peak is zero and a drawdown measured from it is no drawdown at all.
 * index.ts lets the breaker's own peak see the money from the first look, and
 * starts it again from the booked amount once the receipts are in.
 */

/** How long a buy may wait for the first deposits' receipts, from when this process first saw the money. */
export const FIRST_FUNDING_WAIT_MS = 30 * 60_000;

export interface FirstFundingLook {
  /** This account's first funding may still be proved, and has not been (index.ts firstFundingOpen). */
  open: boolean;
  /** This look was held: the proof was tried and did not finish. */
  held: boolean;
  cashUsdg: bigint;
  equityUsdg: bigint;
  nowMs: number;
}

export interface FirstFundingWait {
  /** When this process first saw the unproved money; null before it has, and once it is proved. */
  sinceMs: number | null;
  /** Whether a new trade waits on this look. */
  waits: boolean;
}

/**
 * Does a new trade wait, after this look? `sinceMs` is the last look's answer.
 *
 * ONLY WHILE THE PROOF COULD STILL FINISH: an account that holds anything
 * besides cash is past it, so waiting would buy nothing. The clock is kept
 * across such looks, never restarted by them, so the wait has one end.
 */
export function firstFundingWait(sinceMs: number | null, look: FirstFundingLook): FirstFundingWait {
  if (!look.open) return { sinceMs: null, waits: false };
  const provable = look.held && look.cashUsdg > 0n && look.cashUsdg === look.equityUsdg;
  const since = sinceMs ?? (provable ? look.nowMs : null);
  return { sinceMs: since, waits: provable && since !== null && look.nowMs - since < FIRST_FUNDING_WAIT_MS };
}
