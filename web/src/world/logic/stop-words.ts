/**
 * What stands on the Stop hill, each at its moment (useStop.ts names it in
 * `phase`). Holes are filled like the rest of the world's words: `fill`, or
 * `useWords("stop", STOP)`.
 */
export const STOP = {
  /** counting */
  counting: "Stopping {name} in {left}.",
  what: "I buy nothing and sell nothing after this. My own stop-loss is off too, and you can't sell through me until you start again. Starting again takes a signature and may cost a small network fee. Nothing is sold.",
  now: "Stop now",
  keepGoing: "Keep going",
  /** Where nobody knows the name. */
  me: "me",
  allRight: "All right",
  sellFirst: "Sell first",
  vault: "{coins} coins are in the launch vault. From here, only {name} can sell them.",
  vaultOne: "1 coin is in the launch vault. From here, only {name} can sell it.",
  /** The same hill, opened by the word: nothing counts, the button decides. */
  ask: "Stop {name}?",
  sending: "Sending your stop.",
  accepted: "Stop accepted at {time}.",
  acceptedMore: "It takes hold at the next check. A trade already sent may still go through.",
  stopped: "Stopped. I buy nothing and sell nothing.",
  stoppedMore: "My own stop-loss is off too. What I hold can rise or fall.",
  oldKey: "My old key is not cancelled on the chain yet.",
  oldKeyEnd: "End it on the chain",
  unknown: "I don't know if your stop reached the server.",
  again: "Try again",
  /** `renewing`: the permission page is at work, and no press begins a stop. */
  renewing: "My permission is being changed right now. You can stop me as soon as that is through.",
  /** The account could not be read. One agent is stopped by what is written there; everything of a login needs none of it. */
  blind: "I couldn't read your account.",
  blindMore: "I have to read it to stop one agent. All of them can be stopped without it.",
  /** With Perps or Solana beside it. */
  onlyThis: "This stops {name} only.",
  stopAll: "Stop all of mine",
  /** Everything a login runs (useStopAll.ts says which of the two): what the button does, said beside it; then the second question, what goes with it, whole, and the login it is about. `Here` is a machine of one's own. */
  allWhat: "This ends everything this login runs: trading coins, Perps and Solana. What your agents remember is deleted. Nothing is sold, and no money moves.",
  allWhatHere: "This ends everything on this machine: trading coins, Perps and Solana. What your agents remember stays. Nothing is sold, and no money moves.",
  allMeans: "After this nobody looks after what your agents hold: no selling, no stop-loss. Their permissions are taken away, and what they remember is deleted. Signing again does not bring it back. Nothing is sold or closed, no money moves, and their old keys are not cancelled on the chain.",
  allMeansHere: "After this nobody looks after what your agents hold: no selling, no stop-loss. Their permissions are taken away; what they remember stays. Nothing is sold or closed, no money moves, and their old keys are not cancelled on the chain.",
  allAsk: "Stop everything this login runs?",
  allAskHere: "Stop everything on this machine?",
  allWho: "Signed in as",
  allNow: "Stop all now",
  /** Who is signed in is not known yet, could not be read, or is nobody. */
  allChecking: "One moment, I'm checking who is signed in.",
  allFailed: "I couldn't confirm who is signed in, and a stop belongs to one login.",
  allCheck: "Check again",
  allOut: "Nobody is signed in here, so there is nothing to stop from here.",
} as const;

/** Starting again (useStartAgain.ts). `buy` and `day` are its `limits`, written as money; every other hole says what goes in. */
export const START = {
  bow: "Start again",
  ask: "I may spend real money again. {buy} a buy, {day} a day.",
  /** The same while the two amounts are not two good ones. */
  askOpen: "I may spend real money again.",
  /** renew */
  renew: "This ends my old permission first and costs a small network fee.",
  /** number */
  number: "This does not cancel my older permission on the chain.",
  /** number, with an `oldAccount`; `old` is the label of its address */
  elsewhere: "This sign-in doesn't open my old account. Starting again gives me a new one. What is in the old one stays there, and its recovery key takes it out.",
  old: "My old account",
  /** number, where nobody could name the old account */
  keyed: "Was I made with a recovery key? Then this opens a new account, and what is in the old one stays there. {key}",
  key: "I have a recovery key",
  /** connect */
  connect: "Connect once more, so I can sign.",
  /** connect, where the site has no sign-in that brings a wallet along */
  noSignIn: "I can't sign here. This server has no sign-in for wallets switched on.",
  other: "Other numbers",
  numbers: "Those two numbers don't work together.",

  /** What starts again, as it will be signed: `n` from INITIAL_CAPS, `date` when the pass is over. */
  sheet: "What you allow me",
  fall: "Down {n}%: I stop buying",
  ends: "Ends by itself on {date}",
  endsWhy: "Renewing it takes a new signature and a small network fee in ETH.",
  /** How I trade, one of these: the way that is on file. */
  hunt: "New coins, about $2.50 each",
  huntWhy: "At most two a day, and never over $5 at once.",
  steady: "My list, a little at a time",
  gap: "My list, while the stock markets are shut",
  even: "My list, kept at even shares",
  dip: "My list, whatever has fallen furthest",
  dipWhy: "I don't sell by myself.",
  ai: "My list, as an AI decides",
  own: "My own way of trading",
  ownWhy: "It is called {name}, and it sets its own sizes and its own exits.",
  who: "My account refuses a buy over {usd}. Our software counts the day and the {n}%.",
  tiny: "I buy new coins for about $2.50 each. With less than that I hardly ever buy.",

  /** The consent, right above the bow. `real` where I hunt new coins, `realList` for every other way. */
  real: "This gives me permission to make real-money trades. I also need money in my account, and Merrymen has to have opened real trading for me. Every entry needs an AI review and must pass your limits. Memecoins can lose all their value.",
  realList: "This gives me permission to make real-money trades. I also need money in my account, and Merrymen has to have opened real trading for me. Every trade must pass your limits. You can lose all of it.",
  yes: "Let me trade real money again",
  notNow: "Not now",
  /** An agent that is not stopped, and where there is none at all: nothing is signed, and the board leads home. */
  runs: "I'm not stopped, so there is nothing to start.",
  nobody: "There is nobody here to start again.",
  home: "Take me home",
  noVault: "The vault for new coins is not set up on this server.",

  /** What I would lack: `need`, `held` and `n` are $MERRYMEN. */
  circle: "This way of trading won't run yet.",
  circleHeld: "It needs {need} $MERRYMEN. Your wallet and my account hold {held}. Until you hold enough I read the market, open nothing new and leave my list as it is. Positions in a class vault are still closed by their own exit rules.",
  circleUnread: "This way of trading needs $MERRYMEN. We couldn't read how much you hold, so we can't tell whether it will run. That is our read failing, not your wallet.",
  energy: "With less than {n} $MERRYMEN between your wallet and my account I run on about a tenth of a standard day's AI reviews and new trades.",
  energyMore: "Stop-losses, take-profits and your own orders are never limited. My own AI reviews, including of what I hold, are paced along with the rest.",

  /** The exact limits, in the fold. */
  xLimits: "{buy} per trade, {day} per day, stop buying {fall}% under my best, {ops} operations a day",
  xSells: "By my own exit rules",

  unread: "I couldn't read your account.",
  page: "My permission",
  signing: "Signing.",
  /** While it signs nothing closes this page. */
  wait: "Wait, I'm signing.",
  saved: "My settings are saved",
  signed: "Signed. I'm picking it up now.",
  notStored: "Signed, but our service didn't take it yet.",
} as const;
