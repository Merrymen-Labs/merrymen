/**
 * THE RULES OF THE THREE RECORDS: every number that decides something stands in this file, written down before the first
 * trade. Pretend money at the venue's real order books, all costs in, losses shown like gains.
 *
 * NOTHING IN HERE MAY BE CHANGED UNDER A NUMBER THAT HAS BEGUN. The fingerprint of a record's rules is in its first line;
 * with other rules the program does not go on with it. A changed rule begins a new record: count its NUMBER up, and put
 * the new fingerprint into rules.test.ts. The old record stays and is shown.
 *
 *   patient  the average of 600 ways of writing down the same five ideas (moving with a market that rises, buying the
 *            stronger and selling the weaker, being paid for the unpopular side), never one of them. NOT PROVEN.
 *   results  a share jumps on its company's results: go with it for three sessions, the index on the other side. NOT PROVEN.
 *   day      a rule for the day on five markets. Kept only to compare: asked of 26 markets it lost 1.1 % a year.
 */
import { createHash } from "node:crypto";

export const KEYS = ["patient", "results", "day"] as const;
export type Key = (typeof KEYS)[number];
/** The number under which each record runs now. */
export const NUMBER: Record<Key, number> = { patient: 1, results: 1, day: 1 };

/** What holds for all three. */
export const SHARED = {
  /** Two accounts of its own for each record, and beside them the index and bitcoin, bought once and held. Dollars. */
  accounts: { big: 1_000, small: 300, spy: 1_000, btc: 1_000 },
  spy: 26,
  btc: 1,
  /** Dollars at rest, a year. */
  rest: 0.035,
  /** An order fills against a book that was asked for at least this long after its size was fixed, 100 orders a side, nothing more than 2 % worse than the best price. The venue takes no fee today; one that it names later is paid. */
  waitMs: 400,
  depth: 100,
  worse: 0.02,
  /** Its server hands on a stored book: one that counts was made after the size was fixed, and no longer ago than this when it was asked for. */
  storedMs: 3_000,
  /** A new one whose time is further than this from our own clock is none: either it is old, or our clock is wrong. */
  clockMs: 5_000,
  /** Questions to the venue, at most. */
  asks: { minute: 11, hour: 340 },
  /** A market the venue has closed for this long is settled at its last price. */
  closedHours: 48,
  /** New York's exchange: closed, and closed at one o'clock. Written down to the end of 2028. */
  closed: (
    "2026-01-01 2026-01-19 2026-02-16 2026-04-03 2026-05-25 2026-06-19 2026-07-03 2026-09-07 2026-11-26 2026-12-25 " +
    "2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24 " +
    "2028-01-17 2028-02-21 2028-04-14 2028-05-29 2028-06-19 2028-07-04 2028-09-04 2028-11-23 2028-12-25"
  ).split(" "),
  half: "2026-11-27 2026-12-24 2027-11-26 2028-07-03 2028-11-24".split(" "),
  lastDay: "2028-12-31",
};

/** The look-backs, in days, that one way may average over. */
const LOOKS = {
  break: { long8: [5, 10, 20, 30, 60, 90, 150, 250], long7: [5, 10, 20, 40, 80, 160, 250], four: [10, 20, 50, 100], three: [20, 55, 120], slow4: [20, 50, 100, 200], one: [50] },
  rise: { five: [7, 14, 28, 56, 112], mid: [14, 28, 56], month: [28], slow: [30, 90, 180], wide: [20, 60, 120, 250] },
  rank: { weeks: [7, 14, 28], month: [28], mid: [14, 28, 56], week: [7], slow: [30, 60, 90] },
};

const PATIENT = {
  /** Coin, its name and number at the venue, and what a trade in it was reckoned to cost in the study, in hundredths of a percent. The order decides between equals. A coin the venue lists later waits for a new number. */
  coins: [
    ["AAVE", "AAVE", 4097, 6], ["BNB", "BNB", 4117, 6], ["BTC", "BTC", 1, 1.5], ["DOGE", "DOGE", 4121, 6], ["ENA", "ENA", 4104, 6], ["ETH", "ETH", 0, 1.5], ["LINK", "LINK", 4096, 6],
    ["NEAR", "NEAR", 7, 6], ["PEPE", "1000PEPE", 4120, 6], ["SOL", "SOL", 3, 1.5], ["SUI", "SUI", 9, 6], ["TRX", "TRX", 4099, 6], ["UNI", "UNI", 4095, 6], ["WLD", "WLD", 4107, 6],
    ["XRP", "XRP", 6, 6], ["ZEC", "ZEC", 4, 6], ["ASTER", "ASTER", 4119, 10], ["HYPE", "HYPE", 2, 10], ["ZRO", "ZRO", 4100, 10], ["PUMP", "PUMP", 4105, 10], ["XPL", "XPL", 4106, 10],
  ] as [coin: string, name: string, id: number, cost: number][],
  /** Two indexes, two metals, oil and gas. */
  six: [["SPY", 26, 2], ["QQQ", 25, 2], ["XAU", 40, 2], ["XAG", 41, 2], ["WTI", 4114, 2], ["NATGAS", 4112, 6]] as [name: string, id: number, cost: number][],
  /** What the 600 remembered when this number was made: the fingerprint of seed.json.br. */
  seed: "478705082e13d2fb8f04dba430f560a941ae2a8e64feb917df3dbecdbdf42b8e",
  everyHours: 4,
  sixHour: 22,
  /** What was not done within this is missed. While "day" looks at the same moment this one goes later. */
  openMinutes: 20,
  afterDaySeconds: 75,
  /** A change smaller than this part of the position is left alone; all positions together are at most this many times the money. */
  band: 0.1,
  most: 2,
  /** With more prices missing than this the round is missed. */
  missing: 5,
  ways: 600,
  draw: 20261227,
  looks: LOOKS,
  /** Every option equally likely, none thrown away. The order of the lines decides what is drawn. */
  options: {
    lookA: Object.keys(LOOKS.break), lookE: Object.keys(LOOKS.break), entry: ["close", "high"], exit: ["middle", "low", "half"], lookB: Object.keys(LOOKS.rise), formB: ["sign", "strength"],
    lookC: Object.keys(LOOKS.rank), formC: ["plain", "swing"], ends: ["third", "fifth", "rank"], fundDays: [3, 7, 14, 28], fundHow: ["sum", "newest"], top: [5, 8, 10, 15, 20], pickDays: [30, 90],
    pickWhen: ["month", "week"], age: [60, 120, 250], size: ["equal", "swing"], swing: ["hl10", "hl20", "hl40", "sd30", "sd60", "sd90"], paceA: ["4h", "day", "week"], paceO: ["4h", "day", "week"],
    hour: Array.from({ length: 24 }, (_, i) => i), weekday: [0, 1, 2, 3, 4, 5, 6], gap: ["last", "none", "keep"], noFund: ["nought", "out"], wA: [0.5, 1, 1.5], wB: [0.5, 1, 1.5], wC: [0.5, 1, 1.5],
    wD: [0.5, 1, 1.5], wE: [0.5, 1, 1.5], past: ["all", "365", "180", "newest"], band: [0, 0.1, 0.2, 0.3], basket: ["five", "no oil", "with gas"],
  },
  baskets: { five: [0, 1, 2, 3, 4], "no oil": [0, 1, 2, 3], "with gas": [0, 1, 2, 3, 4, 5] } as Record<string, number[]>,
  /** The swing a year every part and the whole are sized to, the least and the most of a size, and how many days are needed before a swing counts. */
  aim: 0.15,
  coinAim: 0.8, coinLeast: 0.3, sixAim: 0.18, sixLeast: 0.08, sizeMost: 2,
  partDays: 90, mixDays: 60, swingDays: 10,
  /** A coin without a price for this many hours is given up, with a loss of this part of it. */
  staleHours: 72, staleLoss: 0.05,
  /** What a dollar in the six cost a year before the venue had them. */
  carry: 0.05,
};

const RESULTS = {
  /** Of the 36 most traded US shares of 2026 those our venue lists: its number there, and its number at the SEC. */
  shares: [
    ["MU", 31, 723125], ["NVDA", 15, 1045810], ["TSLA", 16, 1318605], ["AMD", 29, 2488], ["AAPL", 10, 320193], ["SNDK", 4110, 2023554], ["MSFT", 14, 789019], ["AMZN", 11, 1018724],
    ["INTC", 30, 50863], ["META", 13, 1326801], ["GOOGL", 12, 1652044], ["PLTR", 34, 1321655], ["ORCL", 17, 1341439], ["BE", 20, 1664703],
  ] as [name: string, id: number, cik: number][],
  /** A jump of at least three usual days against the index, on the first close after the filing. A usual day is the swing of the 63 before; four fifths of them must be known. */
  far: 3, usual: 63, known: 0.8,
  /** In at the next opening, out at the opening three sessions later, a quarter of the money a share. */
  sessions: 3, part: 0.25,
  /** A second filing within ten sessions belongs to the first. */
  again: 10,
  /** A payment this large counts as part of the price. */
  largeDividend: 0.08,
  openMinutes: 15, exitMinutes: 20,
};

const DAY = {
  /** A fifth of the money each. The last is the share's name where dividends and splits are asked for. */
  five: [["SPY", 26, "SPY"], ["QQQ", 25, "QQQ"], ["XAU", 40, null], ["NVDA", 15, "NVDA"], ["TSLA", 16, "TSLA"]] as [name: string, id: number, share: string | null][],
  /** Looks from 10:00 to 15:30, every half hour. Minutes after the opening. */
  first: 30, every: 30, last: 360,
  /** The lines lie as far from the opening and yesterday's close as the price usually was at that minute in 14 days. The size: 2 % by the usual daily swing, at most four times. */
  days: 14, aim: 0.02, most: 4,
  /** A look later than this is missed. The close begins ten seconds early and may take ten minutes. */
  lookMinutes: 4, lookAfterMs: 2_500, closeEarlyMs: 10_000, closeMinutes: 10,
};

export const RULES = { patient: PATIENT, results: RESULTS, day: DAY };

/** When a record is dead: at this fall of the $1,000 account from its highest point; or when, after so much, it has brought less than it would in 95 of 100 worlds in which the tested figure (`want` a year or a jump, with that swing) is true. */
export const DEAD: Record<Key, { fall: number; want: number; swing: number; years?: number; trades?: number; jumps?: number }> = {
  patient: { fall: 0.18, want: 0.12, swing: 0.12, years: 1, trades: 1_000 },
  results: { fall: 0.1, want: 0.0018, swing: 0.0093, jumps: 40 },
  day: { fall: 0.15, want: 0.04, swing: 0.085, years: 1, trades: 500 },
};
/** One in twenty. */
export const ONE_IN_TWENTY = 1.645;

export const sha = (text: string | Uint8Array): string => createHash("sha256").update(text).digest("hex");
export const fingerprint = (key: Key): string => sha(JSON.stringify([key, NUMBER[key], SHARED, RULES[key], DEAD[key], ONE_IN_TWENTY]));
