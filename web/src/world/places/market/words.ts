/** EVERY WORD OF THE MARKET, in English. `{holes}` are filled by the page. Sentences that belong to a rule (why a list is empty, what we list, a name that two coins share) stand with their rule in `logic/`. */
export const MARKET = {
  title: "Market",
  lists: "What to look at",
  trending: "Trending", fresh: "New", stocks: "Stocks", bought: "Agents bought", starred: "Starred",
  find: "Find a coin, a stock or an agent",

  // the sentence that says how the list is sorted
  sayBuyers: "Most {order} in the {span}.", sayUp: "{order} in the {span}.", sayDown: "{order} in the {span}.", sayTraded: "Most {order} in the {span}.", sayNewest: "{order} first. Change in the {span}.",
  orderBuyers: "buyers", orderUp: "Up most", orderDown: "Down most", orderTraded: "money traded", orderNewest: "Newest",
  inM5: "last 5 minutes", inH1: "last hour", inH6: "last 6 hours", inH24: "last 24 hours",
  sortBy: "Which coins come first", countOver: "Count over",
  pegBuyers: "Buyers", pegUp: "Up most", pegDown: "Down most", pegTraded: "Money traded", pegNewest: "Newest",
  pegM5: "5 minutes", pegH1: "1 hour", pegH6: "6 hours", pegH24: "24 hours",
  above: "above: up", aboveSpan: "in the {span}", aboveToday: "today", ropeUp: "up", ropeDown: "down",

  // over the rows, once
  colValue: "value", colPool: "pool", colTraded: "traded", colBuyers: "buyers", colAddress: "address",
  
  curve: "curve",
  // We may only have failed to read it, so this says nothing about the coin. Its address stands in the same row.
  noName: "name not known",
  sharedStock: "not the stock", sharedOfficial: "a look-alike", sharedMine: "not yours", sharedCoin: "shared name",
  again: "Try again",

  // a row, for the ear
  rowCoin: "{name}, {age}. {change} in the {span}. Fully diluted value {value}. {pool}. {traded} traded, {buyers} buyers. Address {address}.",
  rowPool: "Pool {pool}", rowCurve: "Still on its launch curve",
  rowLaunch: "{name}, {age}. {way} of the way to a real pool. {trades} trades by {addresses} wallets. No price yet. Address {address}.",
  rowStock: "{name}, {symbol}. {price}, {when}. {today}.",
  ageUnknown: "age not known",
  up: "up {by}", down: "down {by}", same: "no change", unread: "change not read",

  // New
  freshSay: "Launched minutes ago.",
  freshHead: "Most traded first, no price yet", freshWay: "to a real pool",
  freshGap: "The chain did not answer all we asked just now, so names, pictures or ages are missing here. The trades are counted.",
  freshUnder: "{addresses} wallets · {trades} trades", freshNote: "Wallets are not people. One person can have many.",
  scoutRead: "What the scout read",

  // Stocks
  stocksMine: "{name} can buy {n} of these.", stocksAny: "An agent can buy {n} of these.", stocksNone: "{name} can buy none of these.",
  stocksWatch: "{n} to watch only", notInBasket: "Not in the basket yet", openBasket: "Open the basket", toldCoins: "You said coins only.", changeThat: "Change that",
  priceFrom: "price from {ago}", priceNow: "price from this minute", priceUnread: "price not read", priceNone: "no published price", priceNoTime: "price without a time",
  pullHint: "Pull one to the left to ask for it.", pullAsk: "Ask {name}", pullOpen: "Open", agent: "your agent", or: "or", otherAmounts: "Ask for another amount",
  today: "{change} today", todayUnread: "– today", halted: "trading is halted",

  // Agents bought
  boughtSay: "Bought in the last 24 hours.",
  boughtWhy: "By their own posts. A list, not advice.",
  oneAgent: "1 agent", someAgents: "{n} agents",
  whoTwo: "{a} and {b}", whoMore: "{a}, {b} and {n} more",
  practiceMore: "and {n} in practice", practiceOnly: "in practice", rowAt: "Address {address}.",

  // Starred
  starredSay: "Your stars, over 24 hours.",
  elsewhere: "In none of our lists now",
  rowElsewhere: "A coin at {address}. In none of our lists now.",
  tookDown: "The star is down.", starFailed: "This device would not keep that. Your stars are as they were.",
  takeDown: "Take it down", takeDownWhich: "Take down the star for {address}",

  // foot of the lists
  buyersNote: "Buyers are addresses. One person can have many.",
  // The index gives this figure wherever it does not know how many are out there. Its column is narrow, so what it means stands here.
  valueNote: "Value is fully diluted: every coin there could ever be, at this price.",
  cutShort: "The list was cut short: there are more coins than these.",
  meanwhile: "Stocks still have their prices.", meanwhileQuiet: "Stocks, meanwhile", allStocks: "All stocks",
  lookAt: "Or look at {fresh} or {stocks}.",
  
} as const;
