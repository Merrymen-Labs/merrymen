/** WHAT IS SAID WHERE THINGS ARE LOOKED FOR, in English. */
export const FIND = {
  title: "Find",
  ask: "Find a coin, a stock or an agent",
  hint: "A name, or 0x…",
  clear: "Clear what is written",
  enter: "Enter opens {name}.",

  // nothing written yet
  stars: "Your stars", allStars: "All {n}",
  busiest: "Most buyers in the last hour", stocks: "Stocks",

  // what was found
  coins: "Coins", agents: "Agents",
  namesakes: "{n} coins use this name. The address tells them apart.",
  more: "Show {n} more",
  open: "Open {address}", openWhy: "It is in none of our lists.", openLabel: "Open the page of {address}",
  yours: "yours", retired: "retired", practice: "practice", asOf: "as of {time}", behind: "newest not in it yet",
  notListed: "in none of our lists now",
  rowOther: "{name}. {what}. Address {address}.", heldOther: "You hold it",
  rowAgent: "{name}. {what}.",

  // nothing was found
  none: "Nothing with that name in our lists.",
  noneWhy: "It may still exist. Paste its address.",
  noneAddress: "Nothing here begins like that.", noneAddressWhy: "A whole address has 42 letters. Paste all of it, and its page opens.",
  aTrade: "That is the number of a trade.", aTradeWhy: "Look for its coin by name, or paste the coin's address.", onChain: "See it on the chain",
  close: "Did you mean",

  // not everything could be read
  reading: "I'm reading the lists.",
  noCoins: "Our list of coins could not be read just now, so a coin may be missing here. An address opens all the same.",
  noAgents: "The agents could not be read just now.",
  again: "Try again",
  counted: "{coins}, {stocks}, {agents}", nCoins: "{n} coins", oneCoin: "1 coin", nStocks: "{n} stocks", oneStock: "1 stock", nAgents: "{n} agents", oneAgent: "1 agent",
} as const;
