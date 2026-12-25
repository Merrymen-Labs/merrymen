/** EVERY WORD OF ONE COIN'S PAGE. `{holes}` are filled by the page. "I" is the owner's agent; everybody else has a name. */
export const COIN = {
  label: "{name}, up close", lost: "A coin", noName: "A coin with no name", yourAgent: "your agent",
  ours: "a stock on our own list",
  star: "Star {coin}", unstar: "Take the star off {coin}", starOn: "{coin} has your star.", starOff: "The star is off.", starFailed: "This device would not keep that.",

  // the price and its age
  up: "up {by}", down: "down {by}", same: "no change", unread: "change not read",
  changeIn: "{change} in {span}", changeToday: "{change} today", readAgo: "read {ago}", priceFrom: "price from {ago}", priceAge: "price {age}", priceNoTime: "nobody says from when", oldPrice: "an old price, from {ago}",
  closeOf: "closed at that, {when}", noPrice: "no price", noPriceYet: "No price yet", priceNotRead: "Price not read", priceSaid: "{price}, {caption}",
  halted: "trading is halted",
  s1H: "1 hour", s4H: "4 hours", s1D: "1 day", s5D: "5 days", s1M: "1 month", sALL: "all its time", s24: "24 hours",

  // the land
  windows: "How far back", w1H: "1 h", w4H: "4 h", w1D: "1 day", w5D: "5 days", w1M: "1 month", wALL: "all",
  candles: "Show candles", candlesNow: "Candles over the land",
  walk: "The price of {coin} over {span}. The arrow keys go along it.", walkAt: "{when}: {price}", moving: "still moving", now: "now",
  bar: "opened {open} · high {high} · low {low}", barSaid: "{when}. Opened {open}, highest {high}, lowest {low}, closed {close}.",
  landSaid: "Over {span} it went from {first} to {last}, {change}. Highest {high}, lowest {low}.", gap: "Once nobody traded, and there is a hole in the land.", gaps: "{n} times nobody traded, and there are holes in the land.",
  highest: "highest close", lowest: "lowest close", between: "high {high} · low {low}", opened: "opened {open}",
  landReading: "I'm looking how it went.", landLimited: "The price index asks us to wait. That is our trouble, not this coin's. Give it a minute.", landUnreadable: "The price index said something we could not read. That is ours to fix.", landUnreached: "We could not reach the price index just now. That is our trouble, not this coin's.", landMismatch: "This pool counts its price for the other side of the pair, so there is no picture of it as {coin}.", landQuiet: "Nobody traded in this time. Look further back.", landNone: "No prices have been written down for this one yet.",
  staleChart: "These are the last prices we could read. The index is not answering right now.",
  gotIn: "{name} got in at {price}", gotInAt: "got in at {price}", practice: "practice", estimate: "an estimate", visit: "Visit {name}",

  // the facts
  fdv: "fully diluted value", pool: "in the pool", poolUnread: "pool not read", curveLabel: "still on its launch curve", curve: "curve", traded: "traded in {span}", old: "old", oldUnread: "age not known",
  buyersBare: "buyers", sellersBare: "sellers", inSpan: "in {span}", tug: "In {span}: {buyers} buyers and {sellers} sellers.", tugUnread: "Buyers and sellers were not read.",
  buyersNote: "Buyers are addresses. One person can have many.",
  launchWay: "{way} of the way to a real pool", launchUnread: "How far it is to a real pool was not read.", wallets: "wallets traded it", tradesMade: "trades so far",
  today: "today", priceOf: "price from", kindFund: "a fund", kindStock: "a company", agentsHold: "agents hold it", session: "Changes since the last session closed.",
  address: "Its address", whole: "Its maker calls it “{name}”.", share: "Share", shareCoin: "Share {coin}",
  notStock: "This is not the {symbol} stock. It only uses its name.", notStockAny: "A stock has this name. This is not it.", notOfficial: "One of the official coins has this name. This is not it.", notMine: "You hold another coin of this name. This is not that one.", notOnly: "Another coin has this name too. The address tells them apart.",
  listsUnread: "We could not read our lists just now, so we cannot say whether it is in them.",
  unlisted: "This one is in none of our lists. We cannot say what it is, or whether anybody could sell it again.",

  // mine
  mine: "I hold {usd} of it.", mineP: "In practice I hold {usd} of it.", mineUnread: "I hold some of it. What it is worth was not read.",
  cost: "It cost {usd}.", costAbout: "It cost about {usd}.", costUnread: "What it cost is not known.", more: "{usd} more than it cost, {by}.", less: "{usd} less than it cost, {by}.", even: "Worth what it cost.", oldWorth: "That is by an old price.",

  // may my agent buy it
  can: "Can {name} buy it?", canAny: "Can an agent buy it?",
  looking: "I'm looking.", onAsk: "I check when you ask.", notChecked: "I couldn't check just now.", again: "Try again",
  out: "An agent of your own could tell you, and buy it when you ask.", connect: "Make one", noAgent: "You have no agent yet. One of your own could buy it when you ask.",
  whyEnergy: "That is my energy, not a coin to trade.", whyDollars: "Those are the dollars I buy with.", whyUnlisted: "It is in none of our lists, so I can't buy it on your word.", whyOld: "Our prices are old right now, and I don't ask with an old price.", whyPrice: "It has no price yet, so I can't buy it on your word.", whyTicker: "Its name has signs an order can't carry, so I can't buy it on your word.", whyWatch: "This one is only to watch.", whyHalted: "Trading in it is halted.",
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
  entry: "in at {price}, {when}", entryAt: "in at {price}", backUnread: "what it made of it was not read", backOf: "it is {change} on it", holderSaid: "{name} holds {much} of it, {back}. {entry}.", entryNo: "nobody knows when it got in", notRead: "not read", boughtDay: "Bought by {who} in the last 24 hours.", boughtDayP: "Bought by {who} in practice, in the last 24 hours.", two: "{a} and {b}", many: "{a}, {b} and {n} more",
  moreOf: "and {n} more", seeAll: "See all {n}", seeFew: "See fewer",

  // the last trades
  trades: "The last trades", tradesReading: "I'm looking at the pool.", tradesNone: "No matching trades were returned in this sample.", tradesFailed: "Recent trades are temporarily unavailable.", poolNone: "Pool activity is unavailable for this token.",
  bought: "bought", sold: "sold", tradesOld: "An older list, from {ago}.", tradesOldNo: "An older list. Nobody says from when.", tradeAt: "at {price}", tradeSaid: "{side} {usd} at {price}, {ago}. Proof on the chain.",
  tradesNote: "Trades of everybody in the pool, not my own. Some may be missing.", poolNote: "What the index says is in the pool is no promise of the price you get.", curveNote: "On a launch curve part of the reserve is only on paper. It is no price you could sell at.",

  // the scout
  scout: "The scout's opinion", scoutSure: "{n} of 10", scoutSureSaid: "The scout is {n} of 10 sure.", scoutNote: "An opinion, not a trade.",

  // on from here
  next: "Next: {coin}", before: "Before: {coin}", list: "The list", near: "Others in this list", back: "Back",
  reading: "I'm looking for it.", failed: "We could not read our lists. That is our trouble, not this coin's.", none: "Token not found. Check the address.", noneWhy: "An address starts with 0x and has 40 letters and numbers after it.", find: "Look for another one",
} as const;
