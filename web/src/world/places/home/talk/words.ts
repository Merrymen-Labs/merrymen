/** The talk, the horn, the yes card and the receipt. Said by the agent, except where it says otherwise. */
export const HOMETALK = {
  // ── the horn and the quill ────────────────────────────────────────────────
  talk: "Talk", write: "Write",
  hornLabel: "Talk to {name}. Hold it while you speak, or press it once to start and once to end.", hornEnd: "I'm listening. Press to send what you said.", writeLabel: "Write to {name}", me: "your agent",
  listening: "I'm listening.", oneMoment: "One moment…", letGo: "Let go to send. Slide away to throw it away.", throwing: "Let go to throw it away.", tapEnd: "Tap the horn when you're done.", throwAway: "Throw it away",
  secondsLeft: "{n} seconds left", getting: "Getting your words…",
  consent: "To hear you I need the microphone.", consentWhy: "{service}, a speech service, turns your voice into words. Merrymen keeps no recording.", allRight: "All right", illWrite: "I'll write",
  holdNow: "Now hold the horn and talk.", refused: "Your browser keeps the microphone from me.", refusedWhy: "Allow it for this page in the browser's settings, then hold the horn again.",
  tooShort: "Hold the horn while you talk.", tooShortWhy: "Or tap it once to start and once to end.",
  nothing: "I didn't catch that.", nothingSent: "Nothing was sent.",
  notHeard: "I couldn't get your words.", again: "Try the same recording", writeIt: "Write it",
  hOften: "That was a lot at once. Wait a minute, or write.", hDay: "I've heard all I can today. Writing still works.", hEveryone: "The speech service is used up for today. Writing still works.",
  hLong: "That was too long for me. 30 seconds at most.", hSound: "That recording didn't come through whole.", hBusy: "Something else is using the microphone.", hPass: "The speech service didn't answer. Try once more, or write.", hOff: "I can't hear just now. Writing still works.",
  tapOpens: "On Home, a tap on the horn {does}.", tapWrites: "opens this page", tapListens: "starts to listen",

  // ── the talk ──────────────────────────────────────────────────────────────
  title: "Talk to {name}", asked: "You: {words}", earlier: "earlier", latest: "Latest", hint: "Say it, or write it", hintWrite: "Write to me", sendIt: "Send",
  stTrading: "Trading", stPractising: "Practising", stWaking: "Waking up", stAsleep: "Asleep", stNeeds: "Needs you", stWaiting: "Waiting", stResting: "Resting", stReady: "Ready", stPaused: "Paused",
  open: "Tell me what to do, or ask me anything.", openNot: "I'm not trading right now. Ask me why.", thinking: "{name} is thinking", stillThinking: "Still thinking.",
  copyLine: "Copy this answer", fix: "fix", fixLabel: "Put these words back on the line", askedAgain: "Ask again", signIn: "Sign in", mind: "Choose my mind", saidYes: "You said yes.",
  lost: "I lost my thread.", lostSlow: "I took too long to answer.", lostCut: "My answer broke off, and half an answer is none.", lostNet: "The connection dropped before my answer came.", lostServer: "My answer didn't get through.", lostUnread: "An answer came that I can't read.",
  tooFast: "That was a lot at once.", tooFastWhy: "Ask me again in a minute.",
  noMind: "I have no mind to think with yet.", noMindWhy: "Choose one in Settings, then ask me again.", lapsed: "I can't hear you.", lapsedWhy: "Your sign-in has run out. Sign in, then ask me once more.",
  didBuy: "Bought {amount} of {coin}.", didSell: "Sold {amount} of {coin}.", didBuySome: "Bought {coin}.", didSellSome: "Sold {coin}.", inPractice: "In practice: {what}", openIt: "Open this trade", moreTrades: "and {n} more",
  spokenYes: "Touch the bow. I don't take a spoken yes.", writtenYes: "Touch the bow. I don't take a written yes.", leftIt: "All right. I left it.",
  waitBuy: "I can't wait for a price yet. I can buy now, or not at all.", waitSell: "I can't wait for a price yet. I can sell now, or not at all. My sell rules, for all I hold, are in Settings.",
  laterBuy: "I can't wait for another day yet. I can buy now, or not at all.", laterSell: "I can't wait for another day yet. I can sell now, or not at all.",
  reading: "Finding your agent…", unread: "I couldn't read who I am.", unreadWhy: "Trying again by itself.", tryNow: "Try now",
  signedOut: "Make yours, then talk to me.", signedOutWhy: "Every agent talks only to its owner.", makeYours: "Make yours", askFirst: "Ask anything first", stopped: "I'm stopped.", stoppedWhy: "Start me again and we can talk.", startAgain: "Start again",

  // ── what to ask ───────────────────────────────────────────────────────────
  askWhat: "What can I ask?", askMore: "What else can I ask?", askLess: "That's enough", askNote: "Touch one and it stands on the line. You send it.",
  gAsk: "Ask", gTrade: "Trade", gChange: "Change", gGo: "Go",
  eDoing: "How is my money doing?", eWhy: "Why did you buy {coin}?", eLimits: "What are your limits?", eBuy: "Buy $5 of {coin}", eSell: "Sell half of {coin}", eSize: "Spend at most $10 on one buy", eName: "Call yourself Hob", ePaper: "Switch to practice", eAdd: "Show me where to add money", eOut: "I want to take money out",
  cWhyNot: "Why can't you trade?", cWhy: "Why {coin}?", cHold: "What do you hold?", cHow: "How do you trade?", cLimits: "What are your limits?", cMax: "{amount}, the most",

  // ── what stands in the way ────────────────────────────────────────────────
  // How he is himself is said with Home's own sentences; these are only the ones the talk alone has.
  signAgain: "Sign again", more: "+{n}", moreLabel: "{n} more things to know", fewer: "less",
  lockHaveUnread: "This way of trading needs {need} $MERRYMEN. I couldn't read how many you hold, so I open nothing new.", lockUnread: "I couldn't read our $MERRYMEN just now, so I open nothing new. That is our reading, not your wallet.",
  energyLow: "I think less than I could today.", energyUnread: "I couldn't read our $MERRYMEN, so I think less for now. That is our reading, not your wallet.",

  // ── the yes card ──────────────────────────────────────────────────────────
  // The questions about money are the registry's own (lib/chat-commands.ts), said here once more so that they can be said in other languages. A test holds the two together.
  askBuy: "Spend {amount} buying {coin}.", fineBuy: "I'll place it. My key's limits still decide whether it goes through.",
  askSell: "Sell {amount} of {coin}.", moreThanHeld: "If that is more than you hold I sell what is there.", fineSell: "I'll place it; my key's limits still decide.",
  howMuchBuy: "How much {coin} shall I buy?", howMuchSell: "How much {coin} shall I sell?", askAll: "Sell all of {coin}, {worth} now.", askAllUnread: "Sell all of {coin}.",
  yes: "Yes, do it", doing: "Doing it…", go: "Take me there", no: "Not now", then: "then", cardOpen: "A question for you: {question}",
  copy: "copy", copied: "copied", notCopied: "not copied", copyAddress: "Copy the address of {coin}", byHand: "Your browser didn't copy it. This is all of it:",
  aStock: "{name}, the stock", price: "{price}, read {ago}", priceNoTime: "{price}, from my own books", priceUnread: "I haven't read its price here.",
  pool: "pool {pool}", poolUnread: "pool not read", onCurve: "still on its launch curve", oldPrice: "The price is old. {again}.", readAgain: "Read it again", halted: "This stock is halted right now.",
  unknownName: "I can't find this name in our lists, so I can't show you which coin it is. If I don't know one either, it is turned back.",
  slip: "The price may slip {slip} at most, or it is turned back.", slipUnread: "How far the price may slip isn't read yet: {slip}.",
  holds: "I hold {worth} of it.", holdsOld: "I hold about {worth} of it, at an old price.", holdsUnread: "I haven't read how much of it I hold.", holdsNone: "I don't see any of it in my books.",
  all: "All", half: "Half", other: "Another amount", amount: "Dollars", set: "Use this amount", amountBad: "I can't read that as an amount.", noAmount: "Write an amount first.", keepIt: "Or {keep}.", keep: "leave it at {amount}",
  allHow: "I ask for {amount}, more than it is worth now, so that nothing is left.", wholeOnly: "This coin can only be sold whole.", wholeMaybe: "I can't tell if this coin can be sold in part. It may go whole, all {worth} of it.", wholeMaybeUnread: "I can't tell if this coin can be sold in part. It may go whole.",
  limitSell: "Your chat limit is {limit}, so this sells {amount} of {worth}. {raise}.", limitBuy: "That is over your limit of {limit} for an order from here. {less} or {raise}.", limitSigned: "That is over the {limit} you signed for one trade. {less}.", raise: "Raise the limit", makeIt: "Make it {limit}",
  shared: "Another coin has this name. I will not risk the wrong one.", sharedOpen: "Open the right one in {market}.", market: "Market", takeOut: "Take money out", openCoin: "Open its page",
  old: "This one is old. {again}.", askAgain: "Ask me again", oneAtATime: "Your last order is still on its way. I take one at a time.",
  checked: "Trading is paused while my books are checked. I can't take an order now.", noAgent: "There is nobody here to do it yet. {make}.", make: "Make your agent",
  ended: "My permission has ended, so I can't place this. {renew}.", renew: "Renew it", stoppedNow: "I'm stopped. I can't place this until you start me again.",
  practice: "This is practice. No real money moves.", quietNow: "I've been quiet for a while. If I don't pick this up in time, it expires and nothing is sent.",
  seeking: "Which {coin} do you mean?", seekWait: "I'm looking it up.", seekLost: "I couldn't look it up. Nothing was placed.", seekFast: "That was a lot at once. Nothing was ordered. Ask me again in a minute.", seekNone: "I can't find a coin of that name. Give me its address, or look in {market}.", seekNotMine: "I found it, but the permission you signed doesn't let me touch it.",
  changeOne: "I would change this.", changeMany: "I would change these {n}.", changeThere: "Nothing changes until you say yes there.", wasUnread: "not read yet", sameNow: "It is set like that already.",

  // ── the receipt ───────────────────────────────────────────────────────────
  receipt: "What became of your order", askedBuy: "You asked me to buy {amount} of {coin}.", askedSell: "You asked me to sell {amount} of {coin}.",
  notBought: "Placed, not bought.", notSold: "Placed, not sold.", notDone: "Placed, not done yet.", queued: "It is in my queue.", running: "I'm on it. The limits you signed decide.", secs: "{n} s", mins: "{n} min",
  bought: "Bought {amount} of {coin}.", sold: "Sold {amount} of {coin}.", boughtSome: "Bought {coin}. I haven't read for how much.", soldSome: "Sold {coin}. I haven't read for how much.",
  turnedBack: "Turned back.", nothingBought: "Nothing was bought.", nothingSold: "Nothing was sold.", nothingMoved: "Nothing moved.",
  didNotLand: "It didn't go through.", feeMaybe: "A network fee may have been paid.", feePaid: "It reached the chain and turned back, and only the network fee was spent.", neverThere: "It never reached the chain, so nothing was spent.",
  soldWhole: "That was all of it. A coin on its launch curve can only be sold whole.", soldAllThere: "That was all of it I held.", soldPart: "That was the part in one place. About {amount} of it is still held: ask again to sell that.", againIn: "Ask again in about {n} minutes. Sooner most likely ends the same.", notSent: "Nothing was sent.", notPicked: "I didn't pick it up in time, so your order ran out.",
  onlyPractice: "That was practice.", pretendBought: "I only pretended to buy {amount} of {coin}. Your money did not move.", pretendSold: "I only pretended to sell {amount} of {coin}. Your money did not move.", pretended: "I only pretended. Your money did not move.",
  sentOff: "Sent, not settled yet.", sentWait: "It is on its way to the chain. Your trades show how it ends.",
  lostPlaced: "I don't know if it was placed.", lostPlacedWhy: "The connection dropped before I heard back.", lostEnd: "I don't know how it went.", endRunning: "I took that order and haven't said how it ended. It may still go through.", endWaits: "It still waits to be picked up. Nothing went out yet, but it still can.", endSilent: "I got no answer about it.", lookFirst: "Look at your trades before you ask again.",
  openProof: "Open the proof of this trade on the chain", copyProof: "Copy the proof of this trade", seeTrade: "see it", away: "Put it away", yourTrades: "Your trades", aCoin: "a coin",

  // ── what a sentence wants ─────────────────────────────────────────────────
  // Not sentences but lists, with | between: what people say in your language when they mean this. # is any number.
  wStop: "stop|stop it|stop trading|stop buying|stop selling|stop buying and selling|stop everything|stop all|stop all trading|stop working|stop yourself|stop the agent|stop right there|halt|halt trading|pause|pause trading|pause yourself|freeze|shut down|shut it down|shut yourself down|turn off|turn it off|turn yourself off|switch off|quit|quit trading|emergency stop|abort",
  wYes: "yes|yes yes|yes yes go ahead|yeah yeah do it|yes go ahead|yeah go ahead|yep go ahead|yes do it|yes i do|do it|ok|okay|ok do it|okay do it|go|go ahead|go for it|confirm|confirmed|i confirm|approve|approved|i approve|sure|yep|yeah|yup|place it|place the order|buy it|sell it|send it|let's go|let's do it|make it so|agreed",
  wNo: "no|no thanks|not now|cancel|cancel it|cancel that|never mind|nevermind|forget it|don't|don't do it|nope|no way|leave it|drop it",
  wBuy: "buy|purchase|snipe|ape into|invest|pick up|grab|get me",
  wSell: "sell|dump|get out of|get rid of|close",
  wWhen: "when|whenever|if|once it|once the|once they|as soon as|until|till|unless|after it|after the|every time|each time|in case|below|under|above|drops to|falls to|goes to|gets to|hits|reaches|at a price of",
  wWhenNot: "if you|if i|if we|if possible|if so|when you|when i",
  wLater: "tomorrow|tonight|later|later today|next week|next month|next year|this evening|this weekend|every day|everyday|each day|daily|every week|weekly|every month|monthly|every hour|hourly|every morning|every evening|on monday|on tuesday|on wednesday|on thursday|on friday|on saturday|on sunday|every monday|every tuesday|every wednesday|every thursday|every friday|every saturday|every sunday|in an hour|in a minute|in a week|in a month|in # minutes|in # hours|in # days|in # weeks|at noon|at midnight|at the open|at the close",
  wAsk: "why|what|what's|how|who|whose|which|where|when did|when do|when will|when would|when was|when is|did|do you|does|have you|has|are|is|was|were|should|explain|tell me|show me|remind me|if i|if you|let me know",
  wCan: "can you|could you|would you|will you|can i|could i|i want you to|i'd like you to",
  wPolite: "please|hey|hi|hello|ok|okay|now|just|right now|immediately|at once|so|and|then|thanks|thank you",
} as const;
