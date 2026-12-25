/**
 * EVERY WORD OF THE TWO HUTS. "I" is the agent. What was not read is said to be not read, what was only asked for is
 * never said to have happened, and whether money is practice or real is said once per thing. Sentences that come from
 * the server, the worker or a hook stand where they are made.
 */
export const PERPS = {
  title: "Perps", back: "Back", reading: "One moment.", again: "Try again", refresh: "Look again",
  plank: "Practice money", plankUnread: "I can't tell yet",

  // ── the front: what is open ──
  worth: "{usd} of practice money in Perps.",
  rising: "{coin} rising", falling: "{coin} falling",
  ofOne: "{in} of it is on {a}.", ofTwo: "{in} of it is on {a} and {b}.", ofThree: "{in} of it is on {a}, {b} and {c}.", ofMany: "{in} of it is in {n} trades.",
  sumOne: "{in} is on {a}.", sumTwo: "{in} is on {a} and {b}.", sumThree: "{in} is on {a}, {b} and {c}.", sumMany: "{in} is in {n} trades.",
  bareOne: "I'm on {a}.", bareTwo: "I'm on {a} and {b}.", bareThree: "I'm on {a}, {b} and {c}.", bareMany: "I'm in {n} trades.",
  mostOne: "More than that it can't lose.", mostAll: "More than that they can't lose.",
  which: "Which trade", show: "Show {what}",

  // ── one trade, as land ──
  now: "now", putIn: "put in {in}", getOut: "I get out: {price}", gone: "gone: {price}", coinNow: "{coin} now: {price}",
  what: "if {coin} were {price}", whatStop: "I'd be out by {price}", whatGone: "it would be gone",
  pull: "Pull me along: what if the price moves?", pullLabel: "What if {coin} moves?",
  told: "At {price}: {worth}.", toldStop: "At {price} I would be out, with about {worth}.", toldStopBare: "At {price} I would be out.", toldGone: "At {price} it would be gone.", toldBare: "At {price}.",
  times: "It moves {times} times as much as {coin}, up and down.", timesSame: "It moves as much as {coin}, up and down.", timesUnread: "How much faster than {coin} it moves is not reported.",
  more: "{in} of practice money went in. It is worth {worth} now, {by} more.", less: "{in} of practice money went in. It is worth {worth} now, {by} less.", same: "{in} of practice money went in, and that is what it is worth now.",
  worthUnread: "{in} of practice money went in. I can't see the price right now, so I can't say what it is worth.", worthBare: "I can't see the price right now, so I can't say what it is worth.",
  endUp: "If {coin} falls {by}, to {stop}, I get out with about {left}.", endDown: "If {coin} rises {by}, to {stop}, I get out with about {left}.",
  endUpAt: "If {coin} falls to {stop}, I get out.", endDownAt: "If {coin} rises to {stop}, I get out.",
  endPast: "{coin} is already past {stop}, where I meant to get out.",
  noStop: "I see no stop on this one. Nothing gets me out before the end.", noStopRead: "I couldn't see whether it has a stop.",
  goneUp: "If it falls {by}, to {gone}, the trade is taken away and nearly all of it is lost.", goneDown: "If it rises {by}, to {gone}, the trade is taken away and nearly all of it is lost.",
  jumpUp: "It can jump past that. If it falls {by}, to {gone}, the trade is taken away and nearly all of it is lost.", jumpDown: "It can jump past that. If it rises {by}, to {gone}, the trade is taken away and nearly all of it is lost.",
  goneUpAt: "At {gone} or lower the trade is taken away and nearly all of it is lost.", goneDownAt: "At {gone} or higher the trade is taken away and nearly all of it is lost.",
  goneUnread: "Where it would be taken away is not reported.",
  closeOne: "Close this one",
  every: "Every number", notReported: "Not reported", nSide: "Which way", nLong: "Up (long)", nShort: "Down (short)", nTimes: "Times the price (leverage)", nSize: "Size", nEntry: "Price when it began", nMark: "Price now", nMargin: "Put in (margin)", nUnreal: "Made or lost so far", nFunding: "Funding", nStop: "I get out at (stop)", nLiq: "Taken away at (liquidation)",

  // ── stopping ──
  closeAll: "Close all & halt entries",
  halted: "The barrier is down. I open nothing new until you reset the practice book.",
  startOver: "Reset the practice book",
  openNew: "Open new trades", openOn: "On", openOff: "Off", openOffHint: "What is open keeps its stop.", offStill: "The worker's last report still has them off.",
  entriesOff: "Switch new trades off", entriesOffUnread: "I couldn't read whether new trades are on. You can switch them off all the same.",

  // ── the book, when there is less to see ──
  bookLoading: "One moment, I'm reading the book.",
  bookSilent: "I haven't heard from the Perps worker yet. That doesn't mean nothing is open.",
  bookUnread: "I couldn't read the book. What is open and what it is worth is not known.",
  empty: "Nothing is open.", emptyWhy: "When my rules find a trade, it stands here.", emptyOff: "New trades are switched off.",
  late: "I last heard from the Perps worker at {time}. This may be old, and nobody watches the stops while it is silent.", lateDay: "I last heard from the Perps worker on {day}. This is old, and nobody watches the stops while it is silent.",
  lateBare: "I haven't heard from the Perps worker for a while. This may be old, and nobody watches the stops while it is silent.",
  heartUnread: "I couldn't read when the Perps worker was last heard.",
  incident: "The worker reports that something is wrong. Look at it before you change anything.", lookAt: "Look",
  ended: "Its permission ended at {time}. Nobody trades here and nobody watches the stops until you sign again.", endedDay: "Its permission ended on {day}. Nobody trades here and nobody watches the stops until you sign again.", signAgain: "Sign again",

  // ── the questions ──
  askOne: "Close {coin}?", askAll: "Close every practice trade and halt entries?",
  askPrice: "I try to get out at the price I find then.", askPrices: "I try to get out of all of them at the prices I find then.",
  askNoPromise: "This is a request. I can't promise the price, or that it goes through.",
  askHalt: "After that I open nothing new until you reset the practice book.",
  askUnread: "I can't read the book right now. This asks to close every trade the worker holds. In this version all of them are practice.",
  askReset: "Reset the practice book?", askResetNew: "The simulated account starts anew, and the open practice trades are cleared.", askResetLift: "It lifts the halt that Close all put on new trades.", askResetKept: "What was recorded stays.", askResetElse: "Your other money is not touched, and real trading is not switched on.",
  yesOne: "Close it", yesAll: "Close all", yesReset: "Reset it", no: "Not now",
  account: "Its account",
  order: "Your order", orderId: "Order {id}", waits: "One order at a time. This one is still on its way.",

  // ── the way in ──
  what1: "In here I trade with several times what goes in. It wins faster and it loses faster.", what2: "It is all practice money.",
  outSay: "Perps is a hut of its own.", outWhy: "Sign in to see yours. You also need an invitation, and somebody at Merrymen has to say yes.",
  haveCode: "I have an access code",
  inviteSay: "You need an invitation for this hut.", inviteWhy: "A code asks for it. Somebody at Merrymen then has to say yes.",
  waitSay: "You asked. Somebody at Merrymen has to say yes.", waitWhy: "There is nothing to do until then. This page looks again by itself.",
  yesSay: "You're approved.", yesWhy: "Next comes a wallet of its own for Perps, with its own limits. Nothing opens until you switch it on.", setUp: "Set up wallet",
  nextSay: "You're approved. Launch is next.", nextWhy: "Practice Perps isn't open on this server yet.",
  offSay: "Your access to Perps was not approved, or it was taken back.", offWhy: "Another code doesn't change that. Getting money out still works.",
  inviteUnread: "I couldn't read whether you are invited.",
  accountUnread: "I couldn't read your Perps account.",
  notOffered: "Perps is not available here.", notOfferedWhy: "This server has it switched off. If money of yours ever reached a Perps account, you can still get it out.",

  // ── the ways on ──
  market: "The market", happened: "What happened", moreWays: "More", fewerWays: "Less",
  rules: "Its rules", rulesUnder: "how much, how many times, and where it gets out",
  permission: "Its permission", permissionUnder: "what you signed, and until when",
  numbers: "Its numbers", numbersUnder: "the account, and when the worker last looked",
  resetUnder: "a fresh simulated account, and the halt is lifted",
  noDeposit: "Adding money", noDepositUnder: "not needed, it is all practice",
  code: "I have an access code", codeUnder: "Perps is by invitation",
  stopAll: "Stop all of mine", stopAllUnder: "everything this login runs, at once",
  out: "Get money out of Perps",
} as const;

/** The other pages of the Perps hut: prices, what happened, its numbers, stopping everything, its permission. */
export const PERPS_BACK = {
  back: "Back", reading: "One moment.", again: "Look again", out: "Get money out of Perps",

  // ── what a price did ──
  prices: "Prices",
  which: "Which one", all: "All of them", fewer: "Fewer",
  coins: "Coins", shares: "Shares", funds: "Funds", metals: "Metals", before: "Companies that are not on an exchange yet",
  howLong: "How far back", w24h: "24 hours", w7d: "7 days", w30d: "30 days",
  up: "{coin} went up {by} in {window}.", down: "{coin} went down {by} in {window}.", same: "{coin} hardly moved in {window}.",
  upFrom: "{coin} went up {by} between {a} and {b}.", downFrom: "{coin} went down {by} between {a} and {b}.", sameFrom: "{coin} hardly moved between {a} and {b}.",
  last: "The last price I saw was {price} ({time}). Right now it can be another one.",
  high: "highest {price}", low: "lowest {price}", waits: "One moment, I'm looking up what {coin} did.",
  pull: "Pull me along to see what it was.", pullLabel: "What {coin} cost", at: "{time}: {price}. In that step it was between {low} and {high}.", between: "{low} to {high}", inAt: "got in at {price}",
  stale: "I have seen no new price since {time}. This is history.",
  hole: "Once, nothing was recorded. I draw no price through the fog.", holes: "{n} times nothing was recorded. I draw no price through the fog.",
  unmarkedOne: "One of my trades lacks the proof to be marked here.", unmarked: "{n} of my trades lack the proof to be marked here.", cut: "Only my latest trades are marked.",
  none: "Nobody recorded a price for {coin} in the last {window}.", priceUnread: "I couldn't read these prices, and I don't guess any.", priceWaits: "I can show prices once your account is checked.",
  entries: "Where I got in ({n})", entriesWhy: "Each stake stands at the exact time and the exact price of a practice trade.", entryUp: "Rising", entryDown: "Falling",
  kindOpen: "got in", kindAdd: "put more on", kindReverse: "turned around",
  source: "These are real prices, from Lighter. While you look, I read them again every half minute.",

  // ── what happened ──
  happenedTitle: "What happened", diary: "Diary",
  closedOne: "In 30 days I got out of one trade.", closed: "In 30 days I got out of {n} trades.", closedNone: "In 30 days I got out of nothing yet.",
  made: "With every fee, that made {x}.", lost: "With every fee, that lost {x}.", even: "With every fee, that made nothing and lost nothing.",
  priceIn: "Prices brought {x}.", priceOut: "Prices took {x}.", fees: "Fees took {x}.", fundIn: "Funding brought {x}.", fundOut: "Funding took {x}.", notOpen: "What is still open is not in it.",
  fundWhat: "Funding is what the two sides of such a trade pay each other every hour.",
  plain: "What was recorded in the last 30 days.", today: "Today", yesterday: "Yesterday",
  open: "Got in: {what}", add: "Put more on {what}", reduce: "Took a part out: {what}", close: "Got out: {what}", reverse: "Turned around: {what}", some: "A trade in {coin}", funding: "Funding for {coin}",
  rising: "{coin} rising", falling: "{coin} falling",
  taken: "Taken away: {what}", exchange: "The exchange closed it.", settled: "The market was settled.", byStop: "It was my stop, or the price I was waiting for.", noNote: "It was mine, but I have no note of why.", byYou: "You took it out yourself.", notMine: "Nothing of mine explains this one.",
  size: "{size} at ${price}", fee: "fee {fee}", hour: "for one hour", hours: "for {n} hours", resultUnread: "Result not reported",
  happenedNone: "Nothing was recorded in the last 30 days.", happenedNoneWhy: "When I get in or out of a trade, it is written down here.",
  happenedUnread: "I couldn't read what happened. That doesn't mean there was nothing.", happenedWaits: "One moment, I'm looking up what happened.",
  missingOne: "One entry could not be read, so I leave the sum out.", missing: "{n} entries could not be read, so I leave the sum out.", cutShort: "Only the latest are here, so I leave the sum out.", noResult: "Some results are not reported, so I leave the sum out.",

  // ── its numbers ──
  numbersTitle: "Its numbers", numbersShort: "Numbers",
  heard: "The Perps worker was last heard at {time}.", heardDay: "The Perps worker was last heard on {day}.", heardNever: "I haven't heard from the Perps worker yet.", heardUnread: "I couldn't read when the Perps worker was last heard.",
  heardWhy: "It looks after the practice trades: it opens them, watches the stops, and writes everything down.", heardLate: "That is too long ago. What stands here may be old.",
  notReported: "Not reported",
  held: "Practice money in it", heldUnder: "with what is in the trades, before what they made", openSize: "Size of all trades", openSizeUnder: "what they would be without borrowing", noStops: "Trades without a stop", noStopsBad: "Nothing gets me out of these before the end.",
  nearest: "Nearest to being taken away", nearestSay: "{by} away",
  venue: "Lighter last read", stops: "Stops last checked", rail: "How it runs", railPaper: "With practice money", railLive: "With real money", railOff: "Switched off", railRefuse: "It opens nothing right now", halt: "Halted by Close all", yes: "yes", no: "no", incident: "Something is wrong", incidentUnder: "The worker reports an incident.",
  account: "Its account", accountUnder: "On Robinhood Chain, separate from your agent's.",

  // ── stopping everything ──
  stopTitle: "Stop all of mine", stopShort: "Stop all", stopSay: "Stop everything this login runs?",
  stopWho: "Signed in as", stopHere: "This install", stopOpen: "Stop all of mine", stopNow: "Stop all now", stopSending: "Sending your stop.", stopKeep: "Keep going",
  stopChecking: "One moment, I'm checking who is signed in.", stopFailed: "I couldn't confirm who is signed in, and a stop belongs to one login.", stopCheck: "Check again", stopOut: "Nobody is signed in here, so there is nothing to stop from here.",

  // ── its permission ──
  permitTitle: "Its permission", permitShort: "Permission", permitNew: "Make a Perps wallet?", permitHeld: "Its permission lasts until {day}.", permitEnded: "Its permission ended on {day}.", permitReading: "One moment, I'm looking for your Perps wallet.", permitUnread: "I couldn't read its permission.", permitOut: "Sign in to see its permission.",
  permitWhat: "It is an account of its own, and it belongs to your sign-in. This permission is for practice: it can't spend anything on the chain, and it needs no deposit.",
  permitInvite: "Somebody at Merrymen has to say yes first. A code only asks for it.", permitCode: "I have an access code",
  permitShut: "Making and renewing a practice wallet is switched off on this server. Getting money out still works.",
  permitRules: "{trade} at most for a trade, {perDay} in a day, {ops} trades a day. I stop when {fall} is lost. It lasts {days}.",
  days: "{n} days", dayOne: "one day", untyped: "nothing yet",
  capTrade: "At most for one trade", capDay: "At most in one day", capOps: "At most this many trades a day", capFall: "Stop when this much is lost", capDays: "How many days it lasts",
  capNow: "Touch a gold number to change it.", capBetween: "From {least} to {most}.",
  ackNew: "I understand this is simulated trading and my sign-in controls the separate Perps wallet.", ackRenew: "I want to replace this Perps permission with the limits above. Recovery access stays with the same owner.",
  make: "Create Perps wallet", renew: "Renew Perps permission", working: "Working…", month: "Make it a month", retry: "Try to switch it on again", retryWhy: "It is signed and saved here, but the server doesn't have it yet.",
  signerWaits: "Your protected signing wallet is not ready. Sign in with the account that owns this wallet and wait for it to become ready.", signerNone: "Protected wallet sign-in is not configured on this installation.",
  whyAck: "Tick the box first.", whyWait: "One moment, I'm still looking for what is saved here.",
  stopFirst: "A stop is waiting for its answer. Creating, renewing and activating a permission resume when it arrives.",
  hold: "One moment. You are signing, and leaving now would break it off.", permitAccount: "Its account", permitOwner: "Its owner", permitWhere: "Account and owner",

  // ── adding money ──
  noDeposit: "No deposit needed.", noDepositShort: "No deposit", noDepositWhy: "Trading Perps with real money is not switched on, and neither is adding money here. Everything in this hut is practice money.", noDepositBack: "Back to Perps",
} as const;

/** Signing in at the door of a hut. */
export const DOOR = {
  out: "Get money out of Perps", outShort: "Take out", outName: "your Perps account", reading: "One moment.", outSigning: "Wait, I'm signing.",
  outPractice: "What Perps trades here is practice money, and that can't come out. Only something real that was sent to its own wallet can.", outReal: "This is real, and it lies in the wallet of your Perps hut.",
  loading: "One moment.", again: "Try again", reset: "Reset sign-in", over: "Start over", ways: "Ways to sign in",
  stuck: "Signing in couldn't start: {why}", slow: "Signing in is taking longer than usual.",
  stuckWhy: "A browser extension or a network filter may be in the way. Try again, open this page in a private window, or reset signing in on this browser.",
  resetWhy: "Reset signs this browser out of the sign-in service only. Your agents and their saved keys stay.",
  email: "Continue with email", x: "Continue with X", same: "Use the same email or X account as before.",
  stepWindow: "Finish in the window that opened.", stepWallet: "I'm connecting your account's wallet. If you're new, it is made once.",
  stepSign: "If you are asked for a signature, approve it. It proves that the account is yours, and it does not allow trading.",
  wallet: "Sign in with wallet", waiting: "Waiting for your wallet", walletWhy: "Your wallet asks you to sign a sentence. That proves it is yours. It is not a payment.",
} as const;
