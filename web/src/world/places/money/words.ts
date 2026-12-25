/** EVERY WORD OF THE MONEY PLACE. Plain and short; "I" is the agent; what is not known is said to be not known. What Home says in the same case is said in Home's own words. */
export const MONEY = {
  title: "Money", back: "Back", reading: "One moment.", retry: "Try again",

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
