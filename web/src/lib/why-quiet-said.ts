/**
 * WHAT THE WORKER ITSELF SAID WHEN IT BOUGHT NOTHING, read back as a reason.
 *
 * The worker writes one line per CHANGE of reason (idle-notice.ts) and nothing
 * when the reason passes. So the newest line may be old and still true, or old
 * and over, and each kind below says how to tell. The text itself is never
 * shown: only the reason it stands for.
 *
 * The openings are the worker's (strategies/reasons.ts, trencher-brain.ts,
 * index.ts); why-quiet-said.test.ts holds them against the real ones, so a
 * changed sentence there fails a test here instead of going unrecognised.
 */
import type { WhyCode } from "./why-quiet";

/** What must still be so for an old line to count. */
export interface StillSo {
  now: number;
  /** The owner's choice of stocks or coins now; undefined when the settings could not be read. */
  assetMode: string | null | undefined;
  /** The newest reading of the dollars in the account. */
  cash: { at: number; usdg: number } | null;
}

export interface Said {
  at: number;
  message: string;
}

const HOUR = 3600;
const DAY = 24 * HOUR;

/**
 * The same hours the worker calls shut (snapshot.ts marketShut): weekdays from
 * 13:30 to 20:00 UTC are open, and no holidays are known.
 */
export function stocksShut(now: number): boolean {
  const d = new Date(now * 1000);
  const day = d.getUTCDay();
  if (day === 0 || day === 6) return true;
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  return minutes < 13 * 60 + 30 || minutes >= 20 * 60;
}

const within = (seconds: number) => (line: Said, still: StillSo) => still.now - line.at <= seconds;
const today = within(DAY);

/** A deposit since then, or a smaller buy, ends it without a word: the cash is read, the cost is in the line. */
function stillShort(line: Said, still: StillSo): boolean {
  const cost = Number(/one buy costs ([\d,]+(?:\.\d+)?)/.exec(line.message)?.[1]?.replace(/,/g, "") ?? NaN);
  if (!still.cash || still.cash.at < line.at || !Number.isFinite(cost)) return true;
  return still.cash.usdg < cost;
}

function sameChoice(line: Said, still: StillSo): boolean {
  if (still.assetMode === undefined) return true;
  return still.assetMode === (/Stocks only/.test(line.message) ? "stocks" : "crypto");
}

const FEEDS = String.raw`^nothing bought\W+(?:the price feed for the only leg is|all \d+ legs' price feeds are) stale\b`;

const LINES: ReadonlyArray<{ is: RegExp; code: WhyCode; stands(line: Said, still: StillSo): boolean }> = [
  { is: new RegExp(`${FEEDS}.*\\bThe US market is closed right now`, "s"), code: "market-shut", stands: (_, still) => stocksShut(still.now) },
  { is: new RegExp(`${FEEDS}.*\\bThe market is OPEN`, "s"), code: "prices-stuck", stands: (line, still) => today(line, still) && !stocksShut(still.now) },
  { is: new RegExp(FEEDS), code: "prices-old", stands: today },
  // Both count a trailing day, so a day after the last buy they cannot be true.
  { is: /^nothing bought\W+(?:today's buying budget is spent|too little of today's buying budget is left)/, code: "day-spent", stands: today },
  { is: /^nothing bought\W+the number of trades (?:allowed|the signed key allows) in 24 hours is used up/, code: "trades-spent", stands: today },
  // The hunt's savings (worker thrift.ts): the day's buys are done, or the trade itself costs too much.
  { is: /^nothing bought\W+I buy at most (?:one coin|\d+ coins) in 24 hours/, code: "savings-day", stands: today },
  { is: /^nothing bought\W+the network takes too much of a small trade/, code: "savings-network", stands: today },
  { is: /^nothing bought\W+I can't (?:count what I bought in the last 24 hours|read what the network charges)/, code: "savings-unread", stands: today },
  { is: /^nothing bought\W+the coins that passed my other checks are too new or cost too much/, code: "savings-coins", stands: today },
  { is: /^nothing bought\W+(?:I|it) can't read the balance of /, code: "coin-unread", stands: today },
  { is: /^nothing bought yet\W+(?:my|its) first deposit is still being checked/, code: "first-money-checked", stands: within(HOUR) },
  // The permission is what it is until a new one is signed, and only lines since then are read.
  { is: /^nothing bought\W+the signed key can't sell back /, code: "coins-locked", stands: () => true },
  { is: /^nothing bought\W+(?:[\d.,]+ USDG on hand and one buy costs|the cash on hand is short of one buy).*in the vault I can pull back/s, code: "fetching-cash", stands: today },
  { is: /^nothing bought\W+(?:[\d.,]+ USDG on hand and one buy costs|the cash on hand is short of one buy)/, code: "too-little-cash", stands: stillShort },
  { is: /^nothing bought\W+I put \d+ ideas? up and my key's limits refused/, code: "turned-back", stands: today },
  { is: /^nothing bought\W+I looked at \d+ names? and held /, code: "looked-and-held", stands: today },
  { is: /^nothing in your basket is a (?:stock|coin), and your asset mode is /, code: "nothing-fits", stands: sameChoice },
  { is: /^Trencher: No permitted, freshly priced high-volume pool passes the entry checks/, code: "no-coin-passed", stands: today },
  { is: /^Trencher: Candle and trade reads are failing for some candidates/, code: "some-coins-unread", stands: today },
  { is: /^Trencher: (?:Market data for coins cannot be read|Autonomous discovery could not verify)/, code: "coins-unread", stands: today },
  { is: /^Trencher: Brain is not connected/, code: "thinking-failed", stands: today },
  { is: /^Trencher: Reading autonomous Trencher holdings/, code: "getting-ready", stands: within(HOUR) },
];

/** For SQL: every line above begins with one of these. */
export const OPENINGS = ["nothing bought", "nothing in your basket", "Trencher: "] as const;

/** The reason a line stands for, whether or not it still holds. */
export function reasonIn(message: string): WhyCode | null {
  return LINES.find((l) => l.is.test(message))?.code ?? null;
}

/** The reason the newest line gives, when it still holds. The loss limit is not here: attention.ts judges it with its reset. */
export function standing(line: Said | null, still: StillSo): { code: WhyCode; at: number } | null {
  if (!line) return null;
  const known = LINES.find((l) => l.is.test(line.message));
  return known && known.stands(line, still) ? { code: known.code, at: line.at } : null;
}
