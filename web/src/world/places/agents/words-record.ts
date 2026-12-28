/** EVERY WORD OF THE RECORD in the yard. A book of its own, so that nothing else there waits for its translation. That the money is pretend is said once, at the top. */
export const RECORD = {
  pretend: "All of this is pretend money at real prices, with every cost in it. A loss stands here just like a gain.",
  title: "Rules first, then the record", how: "These ways trade on the futures exchange. The rules of each were fixed before its first trade. Whoever changes one begins a new record, and the old one stays here.",
  coins: "They buy beside {n} coin-flippers, at the same moments with the same money. Real money may come only after four hoops.", coinsSome: "They buy beside coin-flippers, at the same moments with the same money. Real money may come only after four hoops.",
  // when there is little to say
  empty: "Nothing is written down yet. The first line comes with the first round.", unread: "The record of the futures exchange could not be read just now.", unreadWays: "The ways of trading coins could not be read just now.",
  old: "These figures are old: nobody has written in the record since {when}.", look: "Last written {when}.", noLife: "Nobody knows when the record was last written.",
  // the ways
  list: "What {usd} became, record by record", patient: "The patient mix", results: "After the results", day: "Within one day", numbered: "{name}, number {n}",
  patientIs: "It goes with slow moves in many coins and shares, averaged over 600 ways of writing the same idea.", resultsIs: "It goes with a share that jumped on its company's results, for three days.", dayIs: "It trades five markets and closes everything before the evening. It is kept only to compare: asked of 26 markets, this rule lost.",
  // the line under the name
  patientEarly: "too early to tell: day {n} of about 4 years", resultsEarly: "too early to tell: day {n} of about 6 years", dayEarly: "too early to tell: day {n} of about 18 years", late: "running since {day}", noSince: "nobody knows since when", ended: "ended on {day}", endedSome: "ended", taken: "stopped, number {n} took over", noWorth: "not valued yet", quiet: "last written {when}",
  // how long until luck is out of the question
  patientLuck: "Nobody can tell yet if this is more than luck. That takes 40 to 50 months, and even then a good way shows it only in one of two cases.", resultsLuck: "Nobody can tell yet if this is more than luck. That takes 6 years, and even then a good way shows it only in one of two cases.", dayLuck: "Nobody can tell yet if this is more than luck. That takes 18 years, and even then a good way shows it only in one of two cases.",
  lateLuck: "It has run long enough to ask if it is more than luck. A gain alone does not answer that.",
  roadFrom: "begun on {day}", patientRoad: "40 to 50 months", resultsRoad: "6 years", dayRoad: "18 years",
  // when it is over
  sFall: "It ended on {day}: it had fallen further from its highest point than its rules allow. It stays here.", sLittle: "It ended on {day}: after all that time it had brought too little. It stays here.", sEnded: "It has ended. It stays here.", sTaken: "It was stopped, and number {n} took over. It stays here.", keptTitle: "Over, and still here",
  // its days
  curve: "What {usd} became", told: "From {start} on {from} to {usd} on {to}.", toldBeside: "The same money in SPY became {spy}, in Bitcoin {btc}.", then: "{usd}, {when}", thenBeside: "{usd}, {when}. In SPY {spy}, in Bitcoin {btc}.", keySpy: "in SPY: {usd}", keyBtc: "in Bitcoin: {usd}", noCurve: "There is no day to draw yet.",
  // what became of the money
  became: "What became of it", here: "{usd} here", spy: "{usd} in SPY, the 500 largest US companies", btc: "{usd} in Bitcoin", rest: "{usd} at rest, at 3.5% a year", notRead: "not known",
  fall: "Its deepest fall was {pct} from its highest point.", noFall: "It has not been below its highest point yet.", fallNot: "Nobody knows how deep it fell.",
  trades0: "No trade yet.", trades1: "1 trade so far.", trades: "{n} trades so far.", jumps0: "No share has jumped on its results yet.", jumps1: "1 share jumped on its results.", jumps: "Shares jumped on their results {n} times.",
  rounds1: "It looked at the markets once.", rounds: "It looked at the markets {n} times.", missed0: "No look was missed.", missed1: "1 look was missed.", missed: "{n} looks were missed.",
  worse: "Together its orders were filled {usd} worse than the exchange's own price.", better: "Together its orders were filled {usd} better than the exchange's own price.", paid: "It paid {usd} for holding.", got: "It was paid {usd} for holding.",
  // what it holds
  holds: "What the {usd} is in now", up: "Gains when they rise: {list}.", down: "Gains when they fall: {list}.", some: "{n} smaller ones for {usd}", holdsNone: "It holds nothing now.", holdsNot: "What it holds could not be read.",
  // the fingerprints
  proof: "How to see if anybody changed it", why: "Each line carries the fingerprint of the line before it, so the last one stands for all. Keep a copy of it. If anybody changes an old line later, the record no longer leads to your copy.", rules: "the rules", line: "line {n}", take: "Copy both fingerprints", every: "Read every line", copy: "{name}, number {number}. Rules {rules}. Line {n}: {hash}",
} as const;
