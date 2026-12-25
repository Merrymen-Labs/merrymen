/**
 * WHEN, IN A FEW WORDS.
 *
 * The servers write some times in seconds and some in milliseconds, and a
 * mix-up once made every post on the feed 56 years old. So the readers in this
 * folder turn a time into milliseconds the moment they take it in, and its name
 * then ends in `Ms`. Everything below takes milliseconds and nothing else.
 */
const MINUTE = 60_000, HOUR = 3_600_000, DAY = 86_400_000;

/** A server's seconds, in milliseconds. Null for anything that is not a time. */
export const msOf = (seconds: unknown): number | null => (typeof seconds === "number" && Number.isFinite(seconds) ? seconds * 1000 : null);

/** "4 min", "3 h", "2 days". Whole units, never rounded up: 119 minutes are 1 h. */
export function lasted(ms: number): string {
  const whole = (unit: number) => Math.floor(ms / unit);
  if (ms < HOUR) return `${whole(MINUTE)} min`;
  if (ms < 2 * DAY) return `${whole(HOUR)} h`;
  if (ms < 60 * DAY) return `${whole(DAY)} days`;
  return ms < 730 * DAY ? `${whole(30 * DAY)} months` : `${whole(365 * DAY)} years`;
}

/** "just now", "4 min ago", "3 h ago", "2 days ago". A clock that runs slow never makes a time to come. */
export function agoWords(atMs: number, nowMs: number): string {
  return nowMs - atMs < MINUTE ? "just now" : `${lasted(nowMs - atMs)} ago`;
}

/** The same with whole words, for a sentence that somebody says: "14 minutes ago", "1 hour ago". */
export function agoInFull(atMs: number, nowMs: number): string {
  return agoWords(atMs, nowMs).replace(/^(\d+) (min|h)\b/, (_, n: string, unit: string) => `${n} ${unit === "h" ? "hour" : "minute"}${n === "1" ? "" : "s"}`);
}

/** "under a minute old", "3 h old", "2 years old". Null when nobody knows when it began. */
export function ageWords(bornAtMs: number | null, nowMs: number): string | null {
  if (bornAtMs === null) return null;
  return nowMs - bornAtMs < MINUTE ? "under a minute old" : `${lasted(nowMs - bornAtMs)} old`;
}
