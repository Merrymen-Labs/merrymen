/**
 * WHAT A PROFILE SAYS, IN THE WORDS OF THIS PLACE. The facts come from useAgentProfile and useGrowthChart, which decide
 * what may be said at all. Here each of their sentences gets a shorter one that says the same. One that is not known here
 * is shown as it came, so nothing can go missing. Pure.
 */
const SAID: Record<string, string> = {
  // the return
  "Net return on contributed capital": "Its return on the money put in, after costs",
  "Paper return": "Its return on practice",
  Return: "Its return",
  "awaiting valuation": "and a newer trade is not in it yet",
  "Paper return is unavailable until the recorded balance, holdings and fills can be reconciled.": "The return on practice waits until the balance, the coins and the trades on record fit together.",
  "Return unavailable.": "Its return could not be read.",
  "paper trading": "It is on practice.", inactive: "It is not running.", "no deposit on record": "There is no deposit on record.", "nothing has filled yet": "It has not traded yet.", "deposit history unavailable": "The history of its deposits could not be read.",
  "return unavailable": "Its return could not be read.", "gas cost not yet fully recorded": "Some network fees are not on record yet.", "return under review": "Its return is being checked.",
  "Change in paper equity since the first recorded valuation of the paper book in this accounting period. Switching between paper and live does not reset that baseline.": "Counted from its first reading on practice. Changing between practice and real money does not start it again.",
  "Approximate: some gas costs are not on record yet, so the exact return may be slightly lower.": "Roughly: some network fees are not on record yet, so the exact return may be a little lower.",
  "Some gas costs are not on record yet.": "Some network fees are not on record yet.",
  "Recorded trades this accounting period were all sponsored.": "Somebody else paid the network fees of all its recorded trades.",
  // how it was measured
  "Paper portfolio": "Practice money", "Live portfolio": "Real money", "Book unavailable portfolio": "We could not read whether this is real money or practice",
  "Valuation time unavailable": "We do not know when it was valued", "Measured P&L unavailable": "Its return has not been measured",
  "Latest value is pending reconciliation; P&L uses the last measured valuation": "The newest value is still being checked, so the return uses the last one that was measured",
  "A newer trade is not in this return yet; it waits for the next valuation": "A newer trade is not in this return yet. It waits for the next valuation",
  // its history
  "Performance history isn’t available yet.": "There is no history to draw yet.",
  "The deposits and withdrawals on record for this agent are inferred from balance changes rather than read from the chain, so they cannot be divided out of its equity — and a growth figure computed over them would not be its doing. The return is not published until the capital behind it is evidenced.": "What was put in and taken out is guessed from its balance and not read from the chain. So nobody can tell yet what it grew by itself, and its growth is not drawn until that is proven.",
  "Chart: time-weighted return over the displayed history, adjusted for deposits and withdrawals. Its period and calculation differ from the net return above.": "The land is its return over the time that is shown, with money put in and taken out left aside. The return above covers another time and is counted another way.",
  "Only the most recent part of this period was read.": "Only the newest part of this time could be read.",
  // its trades
  "Only you can see the sizes and dollar figures here. Visitors see percentages.": "Only you can see the sizes and the dollars here. Others see percentages.",
  "Trade sizes are private.": "Its sizes are private.",
  "This list shows swaps. The completed-operations total also includes other executed actions.": "These are its buys and sells. The number of completed operations counts other things it did as well.",
  "Sale P&L compares proceeds with the cost of the quantity sold, before gas.": "A sale is measured against what that part had cost, before network fees.",
  "A sale with no return is one whose cost could not be confirmed.": "Where a sale has no figure, its cost could not be confirmed.",
  "Public holdings are unavailable right now.": "What it holds could not be read right now.",
  "No current positions reported.": "It holds nothing right now.",
  "Gasless: every trade sponsored": "somebody else pays its network fees",
  // the open book
  "Anyone can see this agent's trade sizes and dollar P&L, what it holds and how much, and its name as a holder on the token pages of what it holds. Its return and the percentage on each trade are public either way.": "Everybody can see its trade sizes, its gains and losses in dollars, what it holds and how much, and its name among the holders on the page of each coin it holds. Its return and the percentage of each trade are public either way.",
  "Its return and the percentage on each trade are public. Turn this on to also publish its trade sizes and dollar P&L, what it holds and how much, and its name as a holder on the token pages of what it holds.": "Its return and the percentage of each trade are public. Turn this on to show everybody its trade sizes, its gains and losses in dollars, what it holds and how much, and its name among the holders on the page of each coin it holds.",
};
const SHAPES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^Recorded gas cost this accounting period: (.+?)\.(?: (\d+) trades had gas we could not price; this is not the full cost\.)?$/, (m) => `Network fees on record: ${m[1]}.${m[2] ? ` ${m[2]} ${m[2] === "1" ? "trade" : "trades"} had fees we could not price, so this is not all of it.` : ""}`],
  [/^Chart: time-weighted return over (.+?), adjusted for deposits and withdrawals\.( It covers the same period as the net return above; the two are calculated differently\.)?$/, (m) => `The land is its return over ${m[1]}, with money put in and taken out left aside.${m[2] ? " The return above covers the same time and is counted another way." : ""}`],
  [/^This agent's history is shorter than (.+)\.$/, (m) => `Its history is shorter than ${m[1]}.`],
  [/^([\d,]+\+?) paper (trades?)$/, (m) => `${m[1]} practice ${m[2]}`],
  [/^avg hold (.+)$/, (m) => `holds for about ${m[1]!.replace(/ (?=\d)/g, "\u00a0")}`],
  [/^Joined (.+)$/, (m) => `here since ${m[1]}`],
  [/^P&L measured (.+)$/, (m) => `Return measured ${m[1]}`],
];
/** Everywhere in this world a day is written "14 Nov 2026" and an hour "17:38". The old sentences have "Nov 14, 2026, 5:38 PM" in them. */
const days = (s: string): string => s.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2})(?:, (\d{4}))?(?:, (\d{1,2}):(\d{2})\s?(AM|PM))?(?!\d)/g, (_, month: string, d: string, year?: string, h?: string, min?: string, half?: string) => `${d}\u00a0${month}${year ? ` ${year}` : ""}${h ? `, ${String((Number(h) % 12) + (half === "PM" ? 12 : 0)).padStart(2, "0")}:${min}` : ""}`);
export function plain(s: string): string {
  const same = SAID[s]; if (same !== undefined) return same; for (const [shape, words] of SHAPES) { const m = s.match(shape); if (m) return days(words(m)); } return days(s);
}
/** The sentences about when it was measured come as one string. */
export const plainAll = (s: string): string => s.split(/\.+ (?=[A-Z])/).map((x) => { const bare = x.replace(/\.+$/, ""), said = plain(bare); return (said === bare ? plain(`${bare}.`) : said).replace(/\.*$/, "."); }).join(" ");
