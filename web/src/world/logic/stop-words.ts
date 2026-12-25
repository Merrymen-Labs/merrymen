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
  /** With Perps or Solana beside it. */
  onlyThis: "This stops {name} only.",
  stopAll: "Stop all of mine",
  /** The second question (useStopAll.ts): its `question` stands under this whole, then the login it is about. */
  allAsk: "Stop everything this login runs?",
  allAskHere: "Stop everything on this install?",
  allWho: "Signed in as",
  allNow: "Stop all now",
  /** Who is signed in is not known yet, could not be read, or is nobody. */
  allChecking: "One moment, I'm checking who is signed in.",
  allFailed: "I couldn't confirm who is signed in, and a stop belongs to one login.",
  allCheck: "Check again",
  allOut: "Nobody is signed in here, so there is nothing to stop from here.",
} as const;

/** Starting again, a bow of its own (useStartAgain.ts). `buy` and `day` are its `limits`, written as money. */
export const START = {
  bow: "Start again",
  ask: "I may spend real money again. {buy} a buy, {day} a day.",
  /** renew */
  renew: "This ends my old permission first and costs a small network fee.",
  /** number */
  number: "This does not cancel my older permission on the chain.",
  /** number, with an `oldAccount` */
  elsewhere: "This sign-in doesn't open my old account. Starting again gives me a new one. What is in the old one stays there, and its recovery key takes it out.",
  /** connect */
  connect: "Connect once more, so I can sign.",
  other: "Other numbers",
  numbers: "Those two numbers don't work together.",
  unread: "I couldn't read your account.",
  signing: "Signing.",
  signed: "Signed. I'm picking it up now.",
  notStored: "Signed, but our service didn't take it yet.",
} as const;
