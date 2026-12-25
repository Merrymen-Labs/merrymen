/** EVERY WORD OF ONE COIN'S PAGE. `{holes}` are filled by the page. "I" is the owner's agent; everybody else has a name. */
export const COIN = {
  label: "{name}, up close", lost: "A coin", noName: "Name not known", thisCoin: "this coin", yourAgent: "your agent",
  ours: "a stock on our own list",
  star: "Star {coin}", unstar: "Take the star off {coin}", starOn: "Your star is on {coin}.", starOff: "The star is off.", starFailed: "This device would not keep that.",

  // the price and its age
  up: "up {by}", down: "down {by}", same: "no change", unread: "change not read",
  changeIn: "{change} in {span}", changeToday: "{change} today", readAgo: "read {ago}", priceFrom: "price from {ago}", priceAge: "price {age}", priceNoTime: "nobody says from when", oldPrice: "price {age}",
  closeOf: "closed at that, {when}", noPriceYet: "No price yet", priceNotRead: "Price not read", priceNone: "No published price", priceSaid: "{price}, {caption}",
  halted: "trading is halted",
  s5Min: "5 minutes", s1H: "1 hour", s4H: "4 hours", s6H: "6 hours", s1D: "1 day", s5D: "5 days", s1M: "1 month", sALL: "all its time", s24: "24 hours",

  // the land
  windows: "How far back", w1H: "1 h", w4H: "4 h", w1D: "1 day", w5D: "5 days", w1M: "1 month", wALL: "all",
  candles: "Show candles", candlesBy: "Candles drawn by {maker}.",
  walk: "The price of {coin} over {span}. The arrow keys go along it.", moving: "still moving", movingSaid: "It is still moving.", now: "now",
  barSaid: "{when}. Opened {open}, highest {high}, lowest {low}, closed {close}.",
  landSaid: "Over {span} it went from {first} to {last}, {change}. Highest {high}, lowest {low}.", gap: "Once nobody traded, and there is a hole in the land.", gaps: "{n} times nobody traded, and there are holes in the land.",
  highest: "highest close", lowest: "lowest close", opened: "opened", high: "high", low: "low",
  landReading: "I'm looking how it went.", landNoPool: "It has no real pool yet, so there are no prices to walk along.", landLimited: "Too many prices were asked for at once. That is our trouble, not this coin's. Give it a minute.", landUnreadable: "The price index said something we could not read. That is ours to fix.", landUnreached: "We could not reach the price index just now. That is our trouble, not this coin's.", landMismatch: "This pool counts its price for the other side of the pair, so there is no picture of it as {coin}.", landQuiet: "Nobody traded in this time. Look further back.", landNone: "No prices have been written down for this one yet.",
  staleChart: "These are the last prices we could read. The index is not answering right now.",
  gotIn: "{name} got in at {price}", gotInAt: "got in at {price}", practice: "practice", estimate: "an estimate", visit: "Visit {name}",

  // the facts
  fdv: "fully diluted value", pool: "in the pool", poolUnread: "pool not read", curveLabel: "still on its launch curve", curve: "curve", traded: "traded in {span}", old: "old", oldUnread: "age not known",
  buyersBare: "buyers", sellersBare: "sellers", inSpan: "in {span}", tug: "In {span}: {buyers} buyers and {sellers} sellers.", 
  buyersNote: "Buyers are addresses. One person can have many.", spans: "From 5 minutes to 24 hours", spanChange: "price", spanTraded: "traded", spanBuyers: "buyers", spanSellers: "sellers", venue: "Its pool is on {venue}.",
  launchWay: "{way} of the way to a real pool", launchUnread: "How far it is to a real pool was not read.", wallets: "wallets traded it", tradesMade: "trades so far",
  today: "today", kindFund: "Fund", kindStock: "Stock", kindOf: "on our own list", agentsHold: "agents hold it", agentHolds: "agent holds it", session: "Changes since the last session closed.",
  // A token of a stock need not be one share. Without this a split reads as a leap of the price.
  split: "Since a split, or something like it, one token stands for {n} shares. The price here is for one token, so that can be why it jumped.", dividends: "One token stands for {n} shares: dividends, or something like them, are counted in.",
  onChain: "{n} addresses hold it on the chain.", thin: "Only {n} addresses hold it on the chain, so even a small order can move its price.", thinOne: "Only one address holds it on the chain, so even a small order can move its price.", tradedDay: "{usd} of it traded in 24 hours.",
  address: "Its address", whole: "Its maker calls it “{name}”.",
  // what whoever launched it wrote into it
  makerSays: "In its maker's words", makerNote: "Whoever launched it wrote this. Nobody here has checked it.", makerLinks: "It leads to", makerOut: "Its maker chose where these lead. They open outside of the app, so give nobody there a key or a password.", x: "X", telegram: "Telegram", site: "a site", linkSaid: "{kind}: {address}. Opens outside of the app.",
  makerSilent: "Its maker wrote nothing about it.", makerUnread: "What its maker wrote about it was not read just now.", share: "Share", shareCoin: "Share {coin}",
  notStock: "This is not the {symbol} stock. It only uses its name.", notStockAny: "A stock has this name. This is not it.", notOfficial: "One of the official coins has this name. This is not it.", notMine: "You hold another coin of this name. This is not that one.", notOnly: "Another coin has this name too. The address tells them apart.",
  listsUnread: "Our lists could not be read just now. It may well be in them.",
  unlisted: "This one is in none of our lists. We can't say what it is, or if anybody could sell it again.",

  // mine
  mine: "I hold {usd} of it.", mineP: "In practice I hold {usd} of it.", mineUnread: "I hold some of it. What it is worth was not read.",
  cost: "It cost {usd}.", costAbout: "It cost about {usd}.", costUnread: "What it cost is not known.", more: "{usd} more than it cost, {by}.", less: "{usd} less than it cost, {by}.", even: "Worth what it cost.", oldWorth: "That is by an old price.",

  // may my agent buy it
  can: "Can {name} buy it?", canAny: "Can an agent buy it?",
  looking: "I'm looking.", onAsk: "I check when you ask.", notChecked: "I couldn't check just now.", again: "Try again",
  out: "An agent of your own could tell you, and buy it when you ask.", connect: "Make one", noAgent: "You have no agent yet. One of your own could buy it when you ask.",
  // Why there is no ask, said by the agent.
  whyEnergy: "That is my energy, not a coin to trade.", whyDollars: "Those are the dollars I buy with.", whyStopped: "I'm stopped, so I buy nothing.",
  whyUnlisted: "Not on your word: it is in none of our lists.", whyLists: "Not right now: we can't read the market, and I don't ask blind.", whyOld: "Not right now: our prices are old, and I don't ask with an old price.", whyPrice: "Not on your word: it has no price yet.", whyTicker: "Not on your word: an order needs a ticker, and this name is none.", whyWatch: "No. This one is only to watch.", whyHalted: "Not now: trading in it is halted.", whyCurve: "Not yet: it is still on its launch curve, and my permission only reaches real pools. Putting it on my list would not change that.", whyCurveP: "Not in practice: it is still on its launch curve, and I can only practise with coins that have a real pool.",
  fixSign: "Sign a new permission", fixMoney: "Add money", fixEther: "Add a little ether for fees", fixAssets: "Change what I trade", fixReal: "Turn on real trading", fixTelegram: "Look at Telegram", fixBreaker: "Look at my breaker", fixOwnList: "Put it on my list",
  allow: "Put it on my list", allowBasket: "Put it in my basket", allowing: "One moment",
  allowNote: "Signing covers every coin on your list and costs a small network fee.", allowed: "It's on my list now. Sign, and my permission covers it.", allowedList: "It's on my list now.", allowedBasket: "It's in my basket now.", notAllowed: "That was not saved. Nothing has changed.",
  tokenUnread: "I couldn't read its own name from the chain, so it can't go on my list yet.",

  // the ask
  howMuch: "How much", ask: "Ask {name} to buy {usd}", askNone: "Ask {name} to buy", askSaid: "Nothing is bought before you say yes once more.", noAmount: "Say how much first.",
  about: "Ask {name} about it", aboutText: "What do you think of {coin}? Its address is {address}.", aboutNoName: "What do you think of the coin at {address}?",

  // who holds it
  who: "Who holds it", publish: "{published} of {total} agents publish their positions.", publishNone: "None of the {total} agents that hold it publish their positions.", publishOne: "The one agent that holds it does not publish.",
  whoReading: "I'm looking who holds it.", whoFailed: "Public holdings are unavailable right now.", whoNone: "No public agent holdings reported yet.", clash: "Two names for this one do not agree, so what agents wrote about it is left out.",
  sortSay: "By {what}, the {order} first.", bySize: "size", byReturn: "return", toReturn: "Sort by return instead", toSize: "Sort by size instead", turnRound: "The other way round", largest: "largest", best: "best", smallest: "smallest", worst: "worst",
  entry: "in at {price}, {when}", entryAt: "in at {price}", backUnread: "what it made of it was not read", backOf: "it is {change} on it", holderSaid: "{name} holds {much} of it, {back}. {entry}.", entryNo: "nobody knows when it got in", boughtDay: "Bought by {who} within the last day.", boughtDayP: "Bought by {who} in practice, within the last day.", two: "{a} and {b}", many: "{a}, {b} and {n} more",
  seeAll: "See all {n}", seeFew: "See fewer",

  // the last trades
  trades: "The last trades", tradesReading: "I'm looking at the pool.", tradesNone: "No matching trades were returned in this sample.", tradesFailed: "Recent trades are temporarily unavailable.", poolNone: "I can't see this coin's trades here.",
  bought: "bought", sold: "sold", tradesOld: "An older list, from {ago}.", tradesOldNo: "An older list. Nobody says from when.", tradeAt: "at {price}", tradeSaid: "{side} {usd} at {price}, {ago}. Proof on the chain.",
  tradesNote: "Trades of everybody in the pool, not my own. Some may be missing.", poolNote: "What the index says is in the pool is no promise of the price you get.", curveNote: "On a launch curve part of the reserve is only on paper. It is no price you could sell at.",

  // the scout
  scout: "The scout's opinion", scoutSureSaid: "The scout is {n} of 5 sure.", scoutNote: "An opinion, not a trade. 5 of 5 means look here first, not buy more.",

  // on from here
  next: "Next: {coin}", before: "Before: {coin}", list: "The list", near: "Others in this list", back: "Back",
  reading: "I'm looking for it.", failed: "We could not read our lists. That is our trouble, not this coin's.", none: "Token not found. Check the address.", noneWhy: "An address starts with 0x and has 40 letters and numbers after it.", find: "Look for another one",
} as const;
