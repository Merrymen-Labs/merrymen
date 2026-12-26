/** The chart, in the agent's own voice. It says how it reads the prices and how often the same reading was right. It never promises and never advises. */
export const CHART = {
  label: "Chart", here: "Here is {name}.", there: "Here you go.",
  shown: "{name} is at {price}.", month: "{pct} in {days} days.", monthEven: "The same as {days} days ago.",
  ask: "Where would you go long or short?", again: "Ask me about another one",
  long: "I'd lean long on {name}.", short: "I'd lean short on {name}.", wait: "I'd wait with {name}.", waitWhy: "The last weeks don't agree with each other.",
  longAt: "Long from {a} to {b}. Below {c} I was wrong.", shortAt: "Short from {a} to {b}. Above {c} I was wrong.",
  noLong: "I see no good place for a long.", noShort: "I see no good place for a short.",
  record: "In this chart, reading it this way was right on {right} of {of} days.", coin: "That is no better than tossing a coin.", noRecord: "There is no day in this chart to check this against.",
  only: "This is how I read it. Nothing is bought or sold here.", old: "These prices are a while old.", few: "There are too few prices to read anything in them yet.",
  isLong: "Long", isShort: "Short", isNow: "Now",
  picture: "{name}, the last {days} days. Lowest {low}, highest {high}.",
  none: "I have no chart of that.", noneWhy: "I can show the coins, stocks, gold and oil that trade as perps.", unread: "I can't read the prices right now.",
};
/** What people call a market. A name is the same in every language. */
const NAMES: Record<string, string> = { BTC: "Bitcoin", ETH: "Ether", SOL: "Solana", HYPE: "Hyperliquid", DOGE: "Dogecoin", ZEC: "Zcash", LINK: "Chainlink", NEAR: "Near", AAVE: "Aave", SUI: "Sui", WLD: "Worldcoin", XAU: "Gold", XAG: "Silver", WTI: "Oil", SPY: "S&P 500", QQQ: "Nasdaq 100", NVDA: "Nvidia", AAPL: "Apple", TSLA: "Tesla", GOOGL: "Google", AMZN: "Amazon", MSFT: "Microsoft", META: "Meta" };
export const nameOf = (market: string) => NAMES[market] ?? market;
