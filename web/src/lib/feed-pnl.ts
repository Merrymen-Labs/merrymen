/**
 * WHAT THE OWNER'S RETURN IS MEASURED AT, out of /api/feed.
 *
 * The feed's `equity` series is the book's value as it was read — held marks
 * included (held-marks.ts), because "equity now", the curve and the daily
 * change are about the value, and a late booking cannot move a raw series.
 * A RETURN is not: it subtracts the booked contributions, and a mark taken
 * while flow inference was held can carry a top-up or withdrawal not booked
 * yet. So the feed also sends `measured`: the newest measured mark of that
 * book and the contributions booked by it, and the return pairs those two.
 *
 * NULL is a book with no measured mark yet: every mark since it began was
 * held, and there is no return. The page reads it in
 * world/logic/owner-feed.ts (moreOrLess).
 */
export interface FeedMeasured {
  equityUsdg: number;
  /** When the mark was taken, formatted as the feed formats every time. */
  at: string;
  /** Net contributions booked at or before it; null when none was. */
  netContributionsUsdg: number | null;
}
