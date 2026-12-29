/**
 * WHAT A PROFILE SAYS, IN THE WORDS OF THIS PLACE. The facts come from useAgentProfile and useGrowthChart, which decide
 * what may be said at all. Here each of their sentences gets a shorter one that says the same. One that is not known here
 * is shown as it came, so nothing can go missing. Pure.
 */
import { displayLocale } from "@/lib/format";
import { yearBare } from "../../logic/at";
import type { Say } from "../../words";
import type { AGENTS } from "./words";

type Speak = Say<typeof AGENTS>;
const SAID: Record<string, keyof typeof AGENTS> = {
  // the return
  "Net return on contributed capital": "pItsReturnOn",
  "Paper return": "pItsReturnOnPractice",
  Return: "pItsReturn",
  "awaiting valuation": "pAndANewer",
  "Paper return is unavailable until the recorded balance, holdings and fills can be reconciled.": "pTheReturnOn",
  "Return unavailable.": "pItsReturnCould",
  "paper trading": "pItIsOn", inactive: "pItIsNot", "no deposit on record": "pThereIsNo", "nothing has filled yet": "pItHasNot", "deposit history unavailable": "pTheHistoryOf",
  "return unavailable": "pItsReturnCould", "gas cost not yet fully recorded": "pSomeNetworkFees", "return under review": "pItsReturnIs",
  "Change in paper equity since the first recorded valuation of the paper book in this accounting period. Switching between paper and live does not reset that baseline.": "pCountedFromIts",
  "Approximate: some gas costs are not on record yet, so the exact return may be slightly lower.": "pRoughlySomeNetwork",
  "Some gas costs are not on record yet.": "pSomeNetworkFees", "Gas costs could not be read just now.": "pfeesUnread",
  "Recorded trades this accounting period were all sponsored.": "pSomebodyElsePaid",
  // how it was measured
  "Paper portfolio": "pPracticeMoney", "Live portfolio": "pRealMoney", "Book unavailable portfolio": "pWeCouldNot",
  "Valuation time unavailable": "pWeDoNot", "Measured P&L unavailable": "pItsReturnHas",
  "Latest value is pending reconciliation; P&L uses the last measured valuation": "pTheNewestValue",
  "A newer trade is not in this return yet; it waits for the next valuation": "pANewerTrade",
  // its history
  "Performance history isn’t available yet.": "pThereIsNoHistory",
  "The deposits and withdrawals on record for this agent are inferred from balance changes rather than read from the chain, so they cannot be divided out of its equity — and a growth figure computed over them would not be its doing. The return is not published until the capital behind it is evidenced.": "pWhatWasPut",
  "Chart: time-weighted return over the displayed history, adjusted for deposits and withdrawals. Its period and calculation differ from the net return above.": "pTheLandIs",
  "Only the most recent part of this period was read.": "pOnlyTheNewest",
  // its trades
  "Only you can see the sizes and dollar figures here. Visitors see percentages.": "pOnlyYouCan",
  "Trade sizes are private.": "pItsSizesAre",
  "This list shows swaps. The completed-operations total also includes other executed actions.": "pTheseAreIts",
  "Sale P&L compares proceeds with the cost of the quantity sold, before gas.": "pASaleIs",
  "A sale with no return is one whose cost could not be confirmed.": "pWhereASale",
  "Public holdings are unavailable right now.": "pWhatItHolds",
  "No current positions reported.": "pItHoldsNothing",
  "This agent keeps its positions private.": "pItKeepsWhat",
  // how it goes about it
  "Buys a little of a chosen basket on a schedule, rather than all at once.": "howSteady",
  "Buys stock tokens while their market is closed and sells when it reopens.": "howGap",
  "Keeps its basket evenly weighted, trimming whatever grows to dominate it.": "howEven",
  "Waits for a pullback in the names it follows before it buys.": "howDip",
  "Trades newly launched coins through a risk filter, and leaves the moment one condition breaks.": "howNew",
  "Reads the market and decides each trade with a language model.": "howModel",
  "Gasless: every trade sponsored": "pSomebodyElsePays",
  // the open book
  "Anyone can see this agent's trade sizes and dollar P&L, what it holds and how much, and its name as a holder on the token pages of what it holds. Its return and the percentage on each trade are public either way.": "pEverybodyCanSee",
  "Its return and the percentage on each trade are public. Turn this on to also publish its trade sizes and dollar P&L, what it holds and how much, and its name as a holder on the token pages of what it holds.": "pItsReturnAnd",
};
const OVER: Record<string, keyof typeof AGENTS> = { "the last 24 hours": "over24H", "the last 7 days": "over7D", "the last 30 days": "over30D", "this whole trading period": "overALL" };
const over = (time: string, say: Speak): string => (OVER[time] ? say(OVER[time]) : time);
const UNIT = { d: "day", h: "hour", m: "minute", s: "second" } as const;
/** "7h 12m" with the short words of the reader's language: "7 ч 12 мин". */
const units = (time: string): string => { const l = displayLocale(); return l === "en" ? time : time.replace(/(\d+)([dhms])\b/g, (_, n: string, u: keyof typeof UNIT) => new Intl.NumberFormat(l, { style: "unit", unit: UNIT[u], unitDisplay: "short", numberingSystem: "latn" }).format(Number(n))); };
const SHAPES: [RegExp, (m: RegExpMatchArray, say: Speak) => string][] = [
  [/^Recorded gas cost this accounting period: (.+?)\.(?: (\d+) trades had gas we could not price; this is not the full cost\.)?$/, (m, say) => `${say("pfees", { sum: m[1]! })}${m[2] ? ` ${m[2] === "1" ? say("pfeesNot1") : say("pfeesNot", { n: m[2] })}` : ""}`],
  [/^Chart: time-weighted return over (.+?), adjusted for deposits and withdrawals\.( It covers the same period as the net return above; the two are calculated differently\.)?$/, (m, say) => `${say("pland", { time: over(m[1]!, say) })}${m[2] ? ` ${say("plandSame")}` : ""}`],
  [/^This agent's history is shorter than (.+)\.$/, (m, say) => say("pshorter", { time: over(m[1]!, say) })],
  [/^([\d,]+\+?) paper (trades?)$/, (m, say) => say(m[2] === "trade" ? "ppractice1" : "ppractice", { n: m[1]! })],
  [/^avg hold (.+)$/, (m, say) => say("pholds", { time: units(m[1]!).replace(/ (?=\d)/g, "\u00a0") })],
  [/^Reads the market and decides each trade with (.+?)(?: via (.+))?\.$/, (m, say) => (m[2] ? say("howModelVia", { model: m[1] === "a language model" ? say("aModel") : m[1]!, provider: m[2] }) : say("howModelBy", { model: m[1]! }))],
  [/^Joined (.+)$/, (m, say) => say("psince", { day: m[1]! })],
  [/^as of (.+)$/, (m, say) => say("pasOf", { when: m[1]! })],
  [/^([\d.]+)% allocation$/, (m, say) => say("pshare", { n: new Intl.NumberFormat(displayLocale(), { style: "percent", maximumFractionDigits: 1, numberingSystem: "latn" }).format(Number(m[1]) / 100) })],
  [/^(.+%) return$/, (m, say) => say("preturn", { n: m[1]! })],
  [/^Held$/, (_, say) => say("pheld")],
  [/^P&L measured (.+)$/, (m, say) => say("pmeasured", { when: m[1]! })],
];
/** Everywhere in this world a day is written "14 Nov 2026" and an hour "17:38". The old sentences have "Nov 14, 2026, 5:38 PM" in them. */
const days = (s: string): string => yearBare(s.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2})(?:, (\d{4}))?(?:, (\d{1,2}):(\d{2})\s?(AM|PM))?(?!\d)/g, (_, month: string, d: string, year?: string, h?: string, min?: string, half?: string) => `${d}\u00a0${month}${year ? ` ${year}` : ""}${h ? `, ${String((Number(h) % 12) + (half === "PM" ? 12 : 0)).padStart(2, "0")}:${min}` : ""}`));
/** `say` is the camp's own (`useWords("agents", AGENTS)`): so the profile speaks the reader's language too. */
export function plain(s: string, say: Speak): string {
  const same = SAID[s]; if (same !== undefined) return say(same); for (const [shape, words] of SHAPES) { const m = s.match(shape); if (m) return days(words(m, say)); } return days(s);
}
/** The sentences about when it was measured come as one string. */
export const plainAll = (s: string, say: Speak): string => s.split(/\.+ (?=[A-Z])/).map((x) => { const bare = x.replace(/\.+$/, ""), said = plain(bare, say); return (said === bare ? plain(`${bare}.`, say) : said).replace(/\.*$/, "."); }).join(" ");
