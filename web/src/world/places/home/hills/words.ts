/** WHAT IS SAID ON THE FOUR HILLS THAT OPEN FROM HOME. Where Home has a sentence for something, Home's is used. `{holes}` are filled by the page. */
export const HILLS = {
  // ── what I hold ──────────────────────────────────────────────────
  label: "What I hold",
  coin1: "1 coin", coins: "{n} coins", stock1: "1 stock", stocks: "{n} stocks", noCoins: "no coins", inVaults: "{usd} in vaults",
  holds: "I hold {list}.", holdsNone: "I hold nothing yet.", holdsP: "In practice I hold {list}.", holdsPNone: "In practice I hold nothing yet.",
  was: "Last recorded: {list}.", wasNone: "Last recorded: nothing.", heldUnread: "What I hold can't be read right now.", wasP: "Last recorded, in practice: {list}.",
  state: "{name} · {word}", asOf: "That was {when}.",
  dayMore: "{usd} more than this time yesterday.", dayLess: "{usd} less than this time yesterday.", dayEven: "The same as this time yesterday.", dayNote: "Money you added or took out counts too.",
  costOf: "cost {usd}", costAbout: "cost about {usd}", costUnknown: "cost not known", worthUnread: "worth not read", oldPrice: "an old price", priceFrom: "price from {when}",
  noName: "A coin we can't name", kept: "Kept for thinking",
  sell: "Sell", sellOf: "Sell {coin}", held: "What I hold, one by one",

  // the rule that sells it: first what is said once for all of them, then what is said beside one
  ruleOff: "My sell rules are off now.", rulePractice: "My sell rules run on the practice money too.", ruleUnread: "I haven't read my sell rules yet.", ruleUnknown: "I can't tell from here what sells by itself.",
  ruleHuntSlow: "What I bought on the hunt, I try to sell when it doubles, when it has lost about a third, or after 3 days. No rule sells the rest.",
  ruleHuntFast: "What I bought on the hunt, I try to sell when it is up a fifth, when it is down a tenth, or after 30 minutes. No rule sells the rest.",
  ruleFall: "I try to sell all of it if it falls {fall} below cost.", ruleRise: "I try to sell all of it if it rises {rise} above cost.", ruleBoth: "I try to sell all of it {fall} below cost, or {rise} above.",
  ruleFallPast: "It is down {fall} or more, where I try to sell all of it. If it stays here, sell it yourself.", ruleRisePast: "It is up {rise} or more, where I try to sell all of it. If it stays here, sell it yourself.",
  ruleNone: "No rule sells this by itself.", ruleNoneMind: "No rule sells this by itself. I may still decide to.",
  ruleNoCost: "No rule can sell this: I don't know what it cost.", ruleOldPrice: "My sell rules wait until its price is fresh.", ruleCurve: "It is on its launch curve. I can't promise that a rule sells it.", ruleVenue: "I can't promise that a rule sells this.",
  ruleUncovered: "No rule can sell this either.", ruleOpen: "I try to sell it as soon as its market is open.", ruleTrim: "If it runs ahead of the others on my list, I sell only what is over.",

  // why there is no Sell, and what helps
  noUnlisted: "It isn't on my list of coins, so I can't sell it on your word.", noHunted: "I can't sell this one on your word. Only the hunt's own rules can.", noUncovered: "My permission doesn't cover it, so I can't sell it.",
  noWorth: "It is worth less than a cent, so there is nothing to sell.", noWeight: "I can't read its price just now, so I can't sell it on your word.",
  noCurvePractice: "In practice I can't sell a coin that is still on its launch curve.", noOddName: "An order can't carry its name, so I can't sell it on your word.", noThinking: "I keep this for thinking and don't sell it.",
  signNew: "Sign a new permission", addCoin: "Add it to my list", takeOut: "Take money out",

  // the money
  vaults: "In vaults", realHere: "Real money here", notRead: "not read", addMoney: "Add money", lastCash: "Last recorded cash", lastPaper: "Last recorded paper cash",

  // the way my worth went
  walk: "What it was all worth, from {from} to {to}: between {low} and {high}.", walkAt: "{usd}, {when}", now: "now", inPracticeAt: "practice, {when}", walkHint: "Drag me along",

  // ── all trades ───────────────────────────────────────────────────
  tradesLabel: "All trades", trade1: "1 trade", trades: "{n} trades", week: "{n} this week.", weekLeast: "At least {n} this week.", weekP: "{n} this week, in practice.", weekLeastP: "At least {n} this week, in practice.", weekNone: "No trades this week.", andP: "And {n} in practice.",
  // the list holds the last 30, whatever became of them: thirty turned back this morning say nothing about Monday
  lastNone: "My last 30, and no trade among them.", lastNoneWhy: "What came before them isn't on this list.", backLeast: "At least {n} did not go through.",
  // while the books are checked the list may be short: nothing is said to have never been
  noneSaved: "I have no saved trades to show right now.", noneSavedWhy: "My books are being checked. This doesn't mean that I never traded.", someSaved: "My books are being checked, so some may be missing here.",
  back1: "1 order", backs: "{n} orders", turnedBack: "{n} did not go through.", oneWay: "{n} still on the way.",
  show: "Show {all}, {done}, {bought}, {sold} or {turned}.", all: "all", done: "done", onlyBought: "bought", onlySold: "sold", turned: "turned back", noneDone: "None went through.", noneBought: "I bought nothing in these trades.", noneSold: "I sold nothing in these trades.", noneTurned: "None was turned back.",
  today: "Today", yesterday: "Yesterday", undated: "Time not known",
  bought: "Bought {coin}", sold: "Sold {coin}", triedBuy: "Tried to buy {coin}", triedSell: "Tried to sell {coin}", tried: "Tried to trade {coin}", sent: "{coin}: sent", onIts: "waiting on the chain", failed: "{coin} didn't go through", dropped: "{coin} never reached the chain", unknown: "{coin}: I don't know yet", traded: "Traded {coin}",
  aCoin: "a coin", aCoinFirst: "A coin", times: "{n} times", between: "{from} to {to}", inPractice: "practice",
  noProof: "Result not proven.",
  // what was no trade: the name says what it was for, and what became of it stands behind the hour
  vaultIn: "Into a vault", vaultOut: "Back from a vault", transfer: "Out of the account", energy: "For my thinking", other: "Something else",
  qRefused: "turned back", qReverted: "didn't go through", qDropped: "never reached the chain", qUnknown: "I don't know yet",
  end: "The last 7 days, 30 at most.", endFull: "The last 30, from the last 7 days.",

  // ── one trade ────────────────────────────────────────────────────
  tradeLabel: "One trade", before: "Written before the trade.", beforeOrder: "Written before the order.", gone: "That trade is not in my list any more.", goneWhy: "It goes back 7 days, 30 trades at most.",
  moved: "{what}: {usd}, {when}.", movedWhen: "{what}, {when}.",
  askedPaid: "I asked for {asked} and paid {paid}.", askedOnly: "I asked for {asked}.", askedSell: "I asked to sell {asked} of it.", askedGot: "I asked to sell {asked} of it and got {got}.", gotOnly: "I got {got}.", paidOnly: "I paid {paid}.",
  proof: "Its number on the chain", seeIt: "See it on the chain", noHash: "I have no link to it on the chain.",
  stackCost: "cost", stackGot: "came back",
  ask: "Ask me about it", askBought: "Why did you buy {coin} {when}?", askSold: "Why did you sell {coin} {when}?", askTurned: "Why was the {coin} trade turned back {when}?", askOther: "What happened with the {coin} trade {when}?",
  picture: "Make a picture", pictureOf: "A picture of the {coin} sale", pictureNote: "What this sale made or lost, in dollars. If only a part was sold, it shows only that part.", making: "Making the picture.", noPicGone: "I don't find that sale any more. Close this and open your trades again.", noPicProof: "I can't prove this sale's result down to the cent, so I make no picture of it.", noPicMade: "The picture didn't come out.", noPicSlow: "The picture didn't arrive. The line may be weak.", notShared: "That didn't go out. Save it and send it from there.", notCopied: "That can't be copied here. Save it instead.", copied: "Copied.", pictureAgain: "Try again", save: "Save it", share: "Share it", copyPicture: "Copy it", print: "Print it", shut: "Close",

  // ── coins I'd like ───────────────────────────────────────────────
  wantsLabel: "Coins I'd like", found: "I found {n} I'd like to trade.", foundWhy: "Say yes, sign once, and I can.",
  foundNone: "I have no coin to ask you for.", foundNoneWhy: "When I find one that I may not trade yet, I ask you here.", unreadWants: "I can't read what I found just now.",
  ownMachine: "On your own machine you add coins yourself.", addOne: "Add a coin", stoppedAsk: "I ask you for coins again when I trade again.",
  sure: "How sure I am: {n} of 5", sureShort: "how sure", tradedDay: "{usd} traded in 24 hours", tradedUnread: "trading not read", buyers1: "1 buyer", buyers: "{n} buyers", buyersUnread: "buyers not read", unreadFigures: "How it is traded was not read.", allOfIt: "{usd} fully diluted value", allOfItAlone: "{usd} fully diluted value.",
  noPool: "It is still on its launch curve and has no pool. A signature won't change that.", sharedName: "Another coin has this name. I will not risk the wrong one.",
  yes: "Yes, this one", yesTo: "Yes, this one: {coin}", notNow: "Not now", notNowOf: "Not now: {coin}", yesAll: "Yes to all", yesThese: "Yes to these {n}", lookAgain: "Look again", lookAt: "Look at {coin} again", notAdded: "I couldn't put it on your list.", listFull: "Your list is full. It holds {n}. Take one out first.", openList: "Open the list", too1: "I'd like this one too.", too: "I'd like these too.",
  // said yes to, and not signed yet
  cant: "I can't trade {coins} until you sign.", addedCant: "Added. I can't trade {coins} until you sign.", signWhy: "Signing ends my old permission first and costs a small network fee.", signCovers: "The new one covers every coin on your list.", signCoversN: "The new one covers every coin on your list. The old one covers {n}.", sign: "Sign once for all",
  stocksOnly: "You told me stocks only, so I buy no coin, signed or not.", change: "Change that",
  // signed, and the new permission is in use
  canTrade: "I can trade {coins} now.", canTradeWhy: "The new permission is in use. Size, the day's limit and the price are checked each time.",

  // ── for everybody ────────────────────────────────────────────────
  signIn: "Sign in", closedVisitor: "Sign in, and I show you this.", closedNone: "You have no agent yet.", make: "Make an agent", back: "Back",
} as const;
