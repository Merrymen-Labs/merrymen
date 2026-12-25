/**
 * EVERY WORD OF THE SOLANA HUT. "I" is the agent. A quote is "at least", never a promise of more. What was only asked for
 * is never said to be bought, and a sum that was not read is said to be not read. Sentences that come from the server, the
 * worker or a hook stand where they are made.
 */
export const SOLANA = {
  title: "Solana", back: "Back", reading: "One moment.", again: "Look again",
  plank: "Practice money", plankReal: "Real money", plankUnread: "I can't tell yet",

  // ── the door ──
  noKey: "Solana can't be opened here.", noKeyWhy: "It needs the protected wallet sign-in, and that is not set up on this server.",
  outSay: "Solana is a hut of its own.", outWhy: "Sign in with the same account you use for Robinhood Chain.", outLogin: "Your Merrymen account signs in with {login}.",
  finishSay: "Finish signing in.", finishWhy: "Confirm this browser's sign-in to open your Solana account.",
  expiredSay: "Sign in again.", expiredWhy: "Your wallet sign-in on this browser has expired.",
  twoSay: "Two different sign-ins.", twoWhy: "You're signed in to Merrymen with {account}, but this browser's wallet sign-in is {login}. Solana needs both to be the same login.",
  otherLogin: "a different login", signInWith: "Sign in with {login}", signInAgain: "Sign in again", signingOut: "Signing out", useThis: "Use this wallet sign-in instead",
  useOpens: "Using the wallet sign-in opens the Merrymen account of {login}, everywhere on the site.",
  useStarts: "Using the wallet sign-in starts a new, empty Merrymen account for {login}. The account you're signed in to now stays as it is.",
  unread: "I couldn't read your Solana account.", paced: "I looked too often just now. A moment, then again.",

  // ── the first time ──
  setSay: "A Solana hut of your own?", setWhy: "One press does all of it. The wallet is your own, protected by your sign-in. You approve one signature, to prove that it is yours, and you can change the limits any time.",
  setGoOn: "Not everything is there yet.", setGoOnWhy: "Your wallet is proven. I still need limits and the practice money. This goes on from there.",
  setPress: "Set up my account", setOn: "Go on", steps: "What it needs", sWallet: "A wallet", sVerify: "Your signature", sLimits: "Limits", sPortfolio: "{cash} practice USDG",
  connecting: "Connecting your protected wallet.", ambiguous: "Multiple embedded Solana wallets are connected. Select the intended owner before continuing.",
  startWith: "Practice money to start with, in USDG",

  // ── what is in it ──
  holds: "I hold {usdg} and {sol}.", holdsOne: "I hold {one}.", holdsNone: "There is nothing in it.", usdg: "{n} USDG", sol: "{n} SOL", all: "Sell all of it: {what}", spend: "Spend some of it: {what}",
  balanceUnread: "I couldn't read what is in it. That is not zero.",
  vaultMaybe: "If you never signed a permission here, there is no vault yet. The first one makes it.",
  onItsWay: "Something you signed is on its way.", seeWhere: "See how far it is",
  began: "It began with {n} USDG.", made: "Closed trades brought {n} USDG so far, before network fees and account rent.", lost: "Closed trades took {n} USDG so far, before network fees and account rent.",

  // ── the ford: buying and selling ──
  buy: "Buy SOL", sell: "Sell SOL", which: "Buy or sell", goesIn: "USDG to spend", goesInSol: "SOL to sell", have: "of {what}", tooMuch: "There is only {what}.", sameAgain: "Saying yes again asks for this same trade, never for a second one.", shares: "How much of it", q: "25%", h: "50%", max: "Max", whole: "All",
  ask: "What do I get?", asking: "Asking for a price", nothingSent: "Asking costs nothing and sends nothing.",
  atLeast: "at least", noMore: "no longer",
  offer: "{a} for at least {b}.", offerWhy: "That is the price right now, less 0.5% in case it slips. When you say yes I ask once more, and if it would be less than this, nothing happens.",
  left: "Good for {n} more seconds.", leftOne: "Good for one more second.", exactly: "At least {n}, to the last digit.",
  yesBuy: "Buy SOL", yesSell: "Sell SOL", change: "Change it", real: "This is real money.",
  ended: "That price ran out.", endedWhy: "A price holds for a few seconds only. Ask again to see what you would get now.", askAgain: "Ask again",
  moved: "The price moved, so nothing was sent.", movedNow: "Now it is {a} for at least {b}. Before, it was at least {old}.", movedWhy: "That is less than you saw, so I ask you again.", yesMoved: "Take the new price",
  recorded: "Written down: {a} for {b}.", recordedBare: "It is written down.", reqPending: "It is on its way. Sent is not bought yet.", reqFinal: "The chain has settled it.", reqFailed: "It didn't go through. Nothing was traded.", reqExpired: "It ran out of time. Nothing was traded.", reqOther: "I sent it. The last word on it: {status}.", atSolscan: "Look it up on Solana", another: "Another one",
  noLimits: "It has no limits yet, so I can't trade.", limitsOver: "Its limits have ended, so I can't trade.", saveFirst: "Save first whether it is practice or real money.", notReady: "I can't buy with real money yet. What is missing stands under its permission.", noExit: "I can't sell with real money yet. What is missing stands under its permission.",

  // ── a lot nobody buys ──
  others: "Also in it", lot: "{n} of {mint}", check: "Can it be sold?", nobody: "Nobody buys all of it back: the market offers nothing for it, so it can't be sold.", writeOff: "Write it off",
  offSay: "Write off all of it?", offLines: "It is booked at zero and leaves the practice money without bringing anything.", offRoom: "That makes room for another coin.", offNever: "This can't be undone.", offYes: "Write it off at zero", offNo: "Keep it",
  offLimits: "The limits ended on {time}. To see whether somebody buys it I ask for the price of all of it, and that needs limits: renew them first.",

  // ── how far it may go ──
  used: "{used} of {limit} USDG and {n} of {most} trades are used up in 24 hours.", usedUnread: "At most {limit} USDG and {most} trades in 24 hours. What is used up I couldn't read.", atMost: "At most {limit} USDG and {most} trades in 24 hours.",
  until: "Its limits last until {day}.", untilToday: "Its limits last until {time} today.", over: "Its limits ended on {day}.", overToday: "Its limits ended at {time}.", renew: "Renew for 7 days", renewWhy: "I trade again once you renew them. The same limits, seven more days.",
  autoOn: "It trades by itself.", autoOnWhy: "It keeps {n}% in SOL.", autoWaits: "It should trade by itself, but the Solana worker is not there right now.", autoOff: "It does not trade by itself.",

  // ── the ways on ──
  ways: "More of it", trades: "The last trades", tradesUnder: "what went in, and what came back", limits: "Its limits", limitsUnder: "how much, how often, and until when", auto: "By itself", autoUnder: "a share it keeps in SOL",
  permission: "Its permission", permissionUnder: "what you signed for real money", deposit: "Add money", depositUnder: "USDG, to an address I worked out myself", key: "Back up its key", keyUnder: "to get your money out without this site",
  wallet: "Its wallet", walletWhose: "Your own wallet on Solana. It is protected by your sign-in.", walletOk: "It is connected.", walletNot: "Connect the exact embedded wallet shown above before signing a permission.", lookUp: "Look it up on Solana",
  out: "Get money out of Solana",
} as const;

/** The other pages of the hut: limits, trading by itself, the last trades, real money. */
export const SOLANA_BACK = {
  back: "Back", reading: "One moment.",

  // ── its limits ──
  limitsShort: "Limits", limitsTitle: "Its limits",
  limitsSay: "{trade} at most for a trade, {perDay} in 24 hours, {ops} trades in 24 hours. I stop when {fall} is lost. That lasts {hours}.", limitsSell: "And I sell at most {tradeSol} in a trade, {perDaySol} in 24 hours, whatever the price.",
  limitsAsk: "How far may it go?", until: "Its limits last until {day}.", untilToday: "Its limits last until {time} today.", overToday: "They ended at {time}.",
  usdg: "{n} USDG", sol: "{n} SOL", hours: "{n} hours", hour: "one hour", days: "{n} days", dayOne: "one day", both: "{a} and {b}", untyped: "nothing yet",
  capTrade: "At most for one trade, in USDG", capDay: "At most in 24 hours, in USDG", capOps: "At most this many trades in 24 hours", capFall: "Stop when this much is lost", capHours: "How long they last, in hours", capTradeSol: "At most sold in one trade, in SOL", capDaySol: "At most sold in 24 hours, in SOL",
  touch: "Touch a gold number to change it.", between: "From {least} to {most}.",
  fallWho: "The {n}% is watched by the Merrymen trading service. The chain itself does not know it.",
  hoursWhy: "Solana permissions last at most 168 hours (7 days): the Solana vault program enforces that limit. Robinhood Chain permissions last 30 days unless you pick another length, and you renew them yourself.",
  keep: "Keep these limits", keepMode: "Keep this", undo: "Leave them as they were", kept: "These are kept.", over: "They ended on {day}.", overWhy: "It trades again once you renew them.", renew: "Renew for 7 days",
  mode: "Whose money", practice: "Practice money", practiceHint: "nothing real is spent", real: "Real money", realHint: "your own, on Solana",
  caps: "Live limits on this platform are {caps}.",
  sellBack: "Sales back to USDG count against these USDG limits as buys do, and against the SOL sold limits. So a buy is refused once it would leave too little of them to sell your whole SOL position within the same 24 hours: a day's buys stop at about half the USDG limit. Withdrawing is never limited.",
  least: "Each live trade must be worth at least 1 USDG; only a sale of your whole SOL position may be smaller. Set at least 1 USDG per trade, and SOL sold per trade worth at least 1 USDG: registering checks it against the independent SOL price.",
  consent: "I authorize real Solana trades within these limits after registering the permission with my wallet.", tickFirst: "Tick the box first.",
  savedLive: "Real money is chosen. It only trades with it after you signed a permission with your wallet.", savedPaper: "Practice money is chosen.", fineLive: "What this means for real money",

  // ── by itself ──
  autoShort: "By itself", autoTitle: "Trading by itself", autoOn: "It keeps {n}% in SOL, by itself.", autoOff: "Shall it trade by itself?", autoWaits: "It should keep {n}% in SOL.",
  autoSay: "I keep {target} in SOL. When it is off by {threshold} I trade, {size} at a time, and I look every {interval}.",
  autoWhat: "The rest stays in USDG. It never goes past the limits of this account.",
  autoTarget: "How much of it is SOL", autoThreshold: "How far off before I trade", autoSize: "At most for one of these trades, in USDG", autoInterval: "How often I look, in seconds",
  seconds: "{n} seconds", minute: "minute", minutes: "{n} minutes", autoStart: "Trade by itself", autoKeep: "Keep it like this", autoStop: "Stop trading by itself", autoUndo: "Leave it as it was",
  autoSwitch: "Switching modes disables the strategy until you enable it again.",
  autoLeast: "Each live trade must be worth at least 1 USDG, so set at least 1 USDG per strategy trade. A rebalance worth less waits until it grows, checked once per interval.",

  // ── the last trades ──
  tradesShort: "Trades", tradesTitle: "The last trades", tradesOne: "One trade so far.", tradesMany: "{n} trades so far.", tradesLatest: "The last {n} trades.", tradesNone: "No trade yet.", tradesNoneWhy: "When SOL is bought or sold, it is written down here.",
  bought: "Bought {what}", sold: "Sold {what}", some: "A trade", boughtBare: "Bought", soldBare: "Sold", forWhat: "for {what}", today: "Today", yesterday: "Yesterday", noTime: "Without a time",
  request: "Request {id}", requestsTitle: "What was asked for with real money", lookUp: "Look it up",
  sPending: "It is on its way", sFinal: "It is settled", sFailed: "It didn't go through, nothing was traded", sExpired: "It ran out of time, nothing was traded",
  results: "Results exclude network fees and account rent.",

  // ── its permission, for real money ──
  permitShort: "Permit", permitTitle: "Its permission", permitReady: "It may trade with real money.", permitNot: "It can't trade with real money yet.", permitSee: "Read this before you sign.", permitSigned: "Signed. It waits for the chain.", permitLapsed: "That one was not signed in time.",
  stops: "What stands in the way", warns: "What to look at",
  tTrade: "At most {trade} USDG in a trade and {day} USDG in 24 hours.", tSell: "At most {trade} SOL sold in a trade and {day} SOL sold in 24 hours.", tOps: "At most {n} trades in 24 hours.", tUntil: "It ends {when}, in about {hours} hours.", tHour: "It ends {when}, in about one hour.", tSoon: "It ends {when}, in less than an hour.", tOver: "It ended {when}.", tFall: "The {n}% maximum drawdown is enforced by the Merrymen trading service, not by the on-chain permission.",
  toSign: "Your wallet will be asked to sign these saved limits.", toSignNow: "What your wallet would sign.", toSignNew: "A new permission would carry these saved limits.", anew: "Sign a new one", prepareNew: "Prepare a new one", signedLimits: "The permission you signed.",
  feeNone: "It carries no priority fee: your owner wallet pays only the network signature fee.", fee: "It carries a priority fee of {fee} SOL (at most {most} SOL), paid by your owner wallet with the signature fee so it lands under congestion.",
  needs: "To send it your owner wallet must hold at least {need} SOL (it holds {held} SOL), including rent for any vault and token accounts it opens.", needsOnly: "To send it your owner wallet must hold at least {need} SOL, including rent for any vault and token accounts it opens.",
  notSigned: "Nothing has been signed yet. Sign within about {n} seconds, or start again.",
  prepare: "Prepare the permission", prepareWhy: "First I show you exactly what your wallet would sign. Nothing is signed by this.", sign: "Sign it with my wallet", discard: "Throw it away", finish: "Go on with it", finishWhy: "Keep this page open while the chain settles it. Going on sends the very same signature again, never a new one.",
  lapsedWhy: "The prepared permission was not signed in time, so it was thrown away. Nothing was signed.",
  hold: "You signed something here, and this page holds it. Leaving now would lose it.",
  salesCap: "Sales are limited to {trade} SOL per trade and {day} SOL per 24 hours, whatever the price.",
  madeReal: "Closed trades brought {n} USDG.", lostReal: "Closed trades took {n} USDG.", evenReal: "Closed trades came to nothing so far.", feesReal: "Network fees: {n} SOL.",
  aside: "{n} wrapped SOL arrived outside your recorded trades. It is held aside: never traded, never counted in performance, and you can withdraw it.",
  feesOpen: "Network fees are incomplete for {n} expired submission(s). Their swaps are proven not executed; the recorded fee total excludes unknown fees. Reserved fee allowance: {fee} SOL.",
  payer: "Shared network fee payer: {level}{sum}. Merrymen pays your trades' network fees from it; your owner wallet pays only for owner transactions.",
  waitOne: "One trade is awaiting final confirmation. Look again to settle it.", waitMany: "{n} trades are awaiting final confirmation. Look again to settle them.", again: "Look again",
  hPrepared: "Prepared", hSigned: "Signed", hSettled: "Settled on the chain", hReady: "It may trade", steps: "How far it is", where: "Where it is", owner: "Your own wallet",
  vault: "Its vault", program: "The program that guards it", market: "The first live market is USDG and wrapped SOL. Add money only after the program and the vault have been verified.",

  // ── adding money ──
  depositShort: "Add money", depositTitle: "Add money to Solana", depositSay: "Send USDG on Solana to this address.", depositWhy: "Only USDG. SOL sent straight here has no recorded cost, so it can't be traded.", depositAddress: "USDG token account",
  depositPaused: "Buying is paused for this account, so no deposit address is shown: USDG sent now could not be traded. Exits, revoke and withdraw still work.", depositNone: "There is no address to send to yet.", depositNoneWhy: "It stands here once the permission is ready and I could work out the same address myself.", depositPractice: "It needs no money.", depositPracticeWhy: "This account trades practice money.",
} as const;

/** Taking real money out of it, and taking back what was allowed. Your own wallet signs every one of these. */
export const SOLANA_OUT = {
  title: "Get money out of Solana", short: "Take out", back: "Back", again: "Look again", reading: "One moment.",
  none: "There is nothing real to take out.", noneWhy: "All of it is practice money. If this account ever trades real money, it comes out here, also when buying is closed.",

  say: "Take your money out.", why: "Your wallet signs each of these. USDG and wrapped SOL go to your own token accounts, SOL itself goes to your own wallet.",
  unread: "I couldn't read what is in it. That is not zero. You can still take out what you know is there.",
  what: "What to take out", usdg: "USDG", wsol: "Wrapped SOL", sol: "SOL", howMuch: "How much {coin}", of: "of {what}", all: "All of it", there: "{what} in it",
  take: "Take it out", takeWhy: "First I show you exactly what your wallet would sign. Nothing is signed by this.",
  unsynced: "{n} SOL was sent to the vault's wrapped SOL account without being wrapped. A wrapped SOL withdrawal wraps it first and can include it.",
  native: "The vault account holds {n} SOL above its rent reserve. It is never traded or counted in performance.",
  fees: "Your owner wallet holds {held} SOL and pays the network fees of these transactions. To revoke it must hold at least {revoke} SOL; to withdraw, up to {withdraw} SOL, since a withdrawal may open your token account. Merrymen adds a priority fee only from SOL beyond that, and this page signs none above {max} SOL.",
  poor: "That is too little to revoke. Send SOL to your owner wallet now, so you can revoke or withdraw in an emergency.",

  revokeSay: "Take back every permission", revokeWhy: "It ends everything that may trade with this money. What is in it stays yours and can still be taken out.", revoke: "Revoke all of it",
  resumeSay: "Buying was paused?", resumeWhy: "Resuming buys keeps the existing risk limits and portfolio high-water mark. If the drawdown still exceeds your limit, buying pauses again.", resume: "Let it buy again",
  outsideSay: "Withdrew outside Merrymen?", outsideWhy: "If you withdrew from your vault outside Merrymen, with your owner key in another wallet or tool, Merrymen's records still count those funds, and trading, exits and withdrawals of that asset stay held while the vault holds less. Paste those transactions' signatures (up to eight) to record them. Each is read on Solana from two providers, and only an owner withdrawal from your own vault is recorded; nothing is signed or sent.",
  outside: "Their signatures", record: "Record these withdrawals",

  review: "Read this before you sign.", effect: "The prepared {action} {effect}, and nothing else.", left: "Nothing has been signed yet. Sign within about {time}, or start it again.",
  fee: "It carries a priority fee of {fee} SOL (at most {max} SOL), paid by your owner wallet with the network fee so it lands under congestion.", feeNone: "It carries no priority fee: your owner wallet pays only the network fee.",
  needs: "Your owner wallet must hold at least {n} SOL for it (it holds {held} SOL): the network fee, any token account it opens, and the wallet's own minimum balance.", needsOnly: "Your owner wallet must hold at least {n} SOL for it: the network fee, any token account it opens, and the wallet's own minimum balance.",
  sign: "Sign it with my wallet", discard: "Throw it away", lapsed: "The prepared {action} was not signed in time, so it was thrown away. Nothing was signed.",

  waits: "Your {kind} is on its way. Until the chain has settled it, or its time runs out (usually within a few minutes), {holds}.",
  stuck: "Your {kind} has been on its way for over {n} minutes, well past the minute or so it has: the server has not been able to settle its outcome.", stuckBlind: "Your {kind} is on its way, and the server cannot read its outcome from Solana right now.",
  stuckHolds: "Until it does, {holds}, and this may not resolve by itself.",
  helpSend: "Step 2 of the page about your owner key revokes every session and withdraws your vault with your offline owner key, without this server.", helpPlan: "Step 2 of the page about your owner key shows your vault and its session without this server.",
  helpNone: "Look again later. If it stays this way, Merrymen has to fix how the server reads Solana: nothing on this page can settle it.", key: "Your owner key",
  revokeWaits: "Your revocation is on its way. Until the chain has settled it, or its time runs out (usually within a few minutes), the server prepares no other owner transaction, a revocation included.",
  check: "Look what became of it", view: "Look it up on Solana", cleared: "Look this {action} up on Solana", result: "Your {what}: {status}.",
  rPending: "It is on its way. Sent is not out yet.", rFinal: "It is through. The chain has settled it.", rFailed: "It didn't go through. Nothing moved.", rOther: "The last word on it: {status}.",
  hold: "You signed something here, and this page holds it. Leaving now would lose it.",
} as const;

/** An offline copy of the owner key: only where the server's builder switched it on. What it says about the key is said word for word. */
export const SOLANA_KEY = {
  title: "Back up your owner key", short: "Owner key", back: "Back", none: "There is no key to back up here.", noneWhy: "This is only for an account that holds real money, where the server allows it.",
  why: "Your vault answers to your owner wallet, not to Merrymen: its key alone can revoke every trading session and withdraw your vault balances. Privy can show you this key in its own window so you can keep an offline copy in case Merrymen or this site is ever unavailable.",
  owner: "Owner wallet", program: "Vault program", sha: "Released program binary SHA-256", vault: "Vault", where: "What it belongs to",
  one: "First: keep an offline copy of the key", warn: "Anyone who has this key controls your owner wallet and everything in your vault, and a leaked key cannot be revoked. Privy shows it in its own secure window: Merrymen never sees it and will never ask for it. Store it offline only. Never paste it into a website, chat, email or support request, and never give it to any app or person offering to recover your funds.",
  tick: "I understand that anyone with this key can take my funds.", tickFirst: "Tick the box first.", open: "Export owner key with Privy", closed: "Privy's export window is closed. If you copied the key, store it offline and clear your clipboard.",
  before: "This export only works while this site is up, so keep the offline copy before you need it.",
  twoSend: "Second: recover without Merrymen", twoSendWhy: "If Merrymen or this site is unavailable, the Merrymen command-line tool on your own computer revokes every trading session, waits until that is final, then withdraws your vault's USDG, wrapped SOL and spare SOL to your owner wallet.",
  twoPlan: "Second: check your vault without Merrymen", twoPlanWhy: "This vault program is not a released Merrymen vault program yet, so the Merrymen command-line tool does not sign for it. Until a release lists it, the tool on your own computer can show your vault, its balances and the transactions recovery would send, without your key.",
  rpc: "First put a Solana mainnet HTTPS RPC endpoint you trust in {name}, without typing it into a command (a provider's URL carries its API key, and command lines stay in your shell history): in bash or zsh run {command}, paste the URL and press Enter. Then run:",
  rpcPublic: "Use {flag} instead only for a public URL with no API key in it.",
  sendHow: "The key goes in on standard input ({flag}), for example {example} on a Mac, or from a file you delete afterwards. Never type the key into the command itself: command lines are kept in your shell history.", sendPays: "Your owner wallet pays the network fees.",
  sendPlan: "To see the plan first, run it with {plan} in place of {send}: nothing is signed or sent. With {sendFlag} it signs only for a released Merrymen vault program, after checking that program's deployed binary against its released hash, built into the tool. If the tool says this program is not released, install the current Merrymen command-line tool and run the same command again.",
  planHow: "Nothing is signed or sent.", planThen: "Once this program is released, this page shows the command that signs with your key and recovers your vault.",
} as const;
