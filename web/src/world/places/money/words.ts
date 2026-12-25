/** EVERY WORD OF THE MONEY PLACE. Plain and short; "I" is the agent; what is not known is said to be not known. What Home says in the same case is said in Home's own words. */
export const MONEY = {
  title: "Money", back: "Back", reading: "One moment.", retry: "Try again", yours: "your agent",

  // ── the front ──
  worth: "{usd}. What {name} looks after.", under: "what {name} looks after",
  dollars: "Dollars", fees: "ETH for fees",
  add: "Add money", out: "Take money out",
  belt: "{used} of {limit} in the last 24 hours", beltLeast: "At least {used} of {limit} in the last 24 hours", beltThen: "{used} of {limit}, counted {when}",
  beltComing: "{more} more is on its way.", beltOnly: "{limit} at most in 24 hours", beltNoLimit: "I couldn't read the day's limit.",
  beltEnd: "I've spent the day's limit. I can still sell.", beltEases: "I've spent the day's limit. It gives a little at {time}. I can still sell.",
  wall: "{each} at most on one buy, until {day}", wallNoDay: "{each} at most on one buy", wallUnread: "I couldn't read what the account allows.",
  account: "My account", more: "More", rest: "Everything else",
  empty: "There is no money in here yet.",
  noFee: "I can't pay the network fee without a little ETH. Dollars won't do.", noFeeAct: "Add a little",
  left: "I noticed at {time} that {usd} left the account. If that wasn't you, {stop} and look now.", leftStop: "stop me",
  unread: "We can't reach your account. Your money hasn't moved.",
  signedOut: "Sign in and I'll show you your money.", connect: "Connect", haveKey: "I have a recovery key",
  nothing: "Nothing here yet. Meet yours first.", meet: "Meet yours", hadOne: "I had one before", myPerps: "My Perps",
  stopped: "{name} is stopped. The money is still here.", startAgain: "Start again",
  // during a money check
  where: "Your money is in your account, and in any vaults it owns.", whereTest: "Your account is on the test network. Test money is not money.", address: "The account",
  onChain: "See it on the chain", checkOut: "We haven't checked that taking money out works during a check. You can still look.", look: "Take a look", lastSeen: "Last heard from {when}.",

  // ── add money ──
  addOut: "Sign in first, then add money.", addStopped: "Start {name} again first, then add money.", noAddress: "I can't see the address of your account just now, so there is nowhere to send it.",
  wait: "Wait with the money.", anyway: "Send it anyway", cantSay: "Money can be sent, but nobody can say yet when I start.",
  doYou: "Do you have crypto already?", whatHave: "What do you have?", orDollars: "Or more dollars:",
  usdg: "USDG", eth: "ETH", sol: "SOL", usdgIs: "digital dollars", ethIs: "Ethereum", solIs: "Solana", turns: "ETH and SOL turn into dollars on the way.",
  noneYet: "No, none yet", noneNow: "None just now", onlyFees: "ETH for fees", forThinking: "$MERRYMEN for my thinking", otherWay: "Another way",
  // the address
  usdgHere: "Send USDG here.", addressOf: "{name}'s address", qr: "Picture code of {name}'s address", qrLarger: "Picture code of {name}'s address. Make it larger.", qrSmaller: "Picture code of {name}'s address. Make it smaller.", copyAddress: "Copy the address", copied: "Copied. Paste it where you send from.", copyNo: "Not copied. Select the address above instead.",
  usdgOnly: "USDG only, on {network}.", usdgTest: "Test dollars only, on {network}.", usdgOther: "USDC and USDT are different coins.", stuck: "On any other network it is not my address. What is sent there is stuck, and no new permission brings it back.",
  // on its way, and in
  watching: "Watching for it.", afterSign: "It usually takes a minute after you sign on Relay.", notSigned: "I didn't sign", onRelay: "Look on Relay",
  part: "Some came: {usd}.", partWhy: "That is less than promised.", notYet: "Nothing yet.", late: "If you signed, find your request on Relay. One that didn't work is paid back.", lateStraight: "If you sent it, look whether it left.",
  cantTell: "I can't tell yet.", lateTraded: "I have traded since, and that moves the same number.", unreadCash: "I can't read the balance just now.", unreadCashWhy: "That is our gap, not your money.", blind: "I couldn't read the balance before, so I don't know when it lands.", blindNow: "Now it is {usd}.",
  isIn: "{usd} is in.", justIn: "just came in", inChest: "It is in the chest.", tradesIt: "I trade with it inside the limits you signed. What I buy can be lost.", liesThere: "It lies there until I may trade.",
  rose: "Cash went up by {usd}.", maybe: "I look once more whether that was a sale.", moreCash: "more cash than before", roseSay: "Cash went up.", roseWhy: "I traded meanwhile, so I can't say how much of it you sent.",
  road: "Now about $2 of ETH, for the road. Every trade pays a small fee in ETH, and dollars can't pay it.", roadToo: "Then about $2 of ETH, for the network fees.", takeHome: "Take me home", addMore: "Add more",
  // ETH and SOL through Relay
  whereIsIt: "Where is your {coin}?", turnsToo: "It turns into dollars on the way.", howMuch: "How much {coin}?", howMuchFrom: "How much {coin} from {network}?", otherNetwork: "Another network", likeEth: "0.05", likeSol: "0.5",
  amountOdd: "Write an amount like 0.05.", amountMuch: "That is more than this wallet holds.", amountRest: "That leaves less than {rest} {coin} in this wallet for its next fee.",
  sendAll: "Send all of it", whichWallet: "The wallet your {coin} is in", likeWallet: "0x…", likeSolWallet: "Its address", max: "Max", asking: "Asking Relay for a price.",
  deal: "What arrives", arrives: "About {usd} arrives.", least: "At least {usd}, or Relay pays you back.", usually: "Usually {eta} after you sign.", compare: "Relay shows you an address too. Compare the whole of it with this one.", slip: "Set Max Slippage there to {n}% or less.",
  goRelay: "Go to Relay to sign", relayIs: "Relay is another company. You sign there, with your own wallet. Merrymen never holds or moves this money.",
  costs: "What it costs", youSend: "You send", amountOn: "{n} {coin} on {network}", slipCap: "Slippage at most", impact: "Price impact, fees included", route: "Way", askAgain: "Ask again",
  // no crypto yet
  noneSay: "Ask someone who has some.", noneWhy: "We don't sell it and take no cards. A friend can send a little, or you buy some in an app that is allowed where you live.", askSome: "Write to them", askText: "Could you send a little USDG to {name}, my trading agent? On Robinhood Chain only: {address}", askCopied: "Copied. Paste it into a message.", asked: "Good. When it comes, you see it here.",
  noneRisk: "It is used for real trades and can be lost.", haveSome: "I have some now",
  // the second pocket
  etherSay: "A little ETH, for the road.", etherWhy: "Every trade pays a small fee in ETH, not dollars. About $2 is enough to start.", etherNow: "There is {eth} ETH here now.", etherIn: "The ETH is in.", feePaidShort: "The fee for my trades is paid.", feePaidWhy: "Merrymen pays it. Renewing and taking money out still need a little ETH.", feePaid: "Merrymen pays the fee for my trades. Renewing and taking money out still need a little ETH.",
  feeUnread: "I can't read whether there is ETH for the fees. Without any I can't trade.", onlySol: "I only have SOL", elsewhere: "It is somewhere else", etherHere: "Send ETH here.", etherOnly: "ETH only, on {network}.", etherAbout: "About $2 is enough to start.", etherSend: "Send {n} {coin} from {network}.", etherTurns: "That is about $2. It arrives as ETH for the fees.", noPrice: "Relay gave no price just now.", moreDollars: "Add dollars",

  // ── more ──
  keys: "Keys", keysUnder: "What opens your account",
  token: "$MERRYMEN", tokenUnder: "What yours give you today",
  lookup: "Look up an address", lookupUnder: "Whose is it, and is it ours?",
  oldWallet: "Bring back an old wallet", oldWalletUnder: "With its recovery key",
  end: "End or throw away", endUnder: "Four ways, and what each one leaves",
  perps: "Perps", perpsUnder: "The other hut: practice money",
  perpsOut: "Get money out of Perps", perpsOutUnder: "Always open, also where Perps is off",
  solana: "Solana", solanaUnder: "The far hut",
} as const;
