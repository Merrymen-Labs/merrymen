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
  usdgOnly: "USDG only, on {network}.", usdgTest: "Test dollars only, on {network}.", usdgOther: "USDC and USDT are different coins.", whichUsdg: "Is it the right USDG?", whichUsdgWhy: "Where you send from, the coin should carry this address. It is only there to compare. Never send anything to it.", usdgOwn: "The address of USDG itself", stuck: "On any other network it is not my address. What is sent there is stuck, and no new permission brings it back.",
  // on its way, and in
  watching: "Watching for it.", afterSign: "It usually takes a minute after you sign on Relay.", notSigned: "I didn't sign", onRelay: "Look on Relay",
  part: "Some came: {usd}.", partWhy: "That is less than promised.", notYet: "Nothing yet.", late: "If you signed, find your request on Relay. One that didn't work is paid back.", lateStraight: "If you sent it, look whether it left.",
  cantTell: "I can't tell yet.", lateTraded: "I have traded since, and that moves the same number.", unreadCash: "I can't read the balance just now.", unreadCashWhy: "That is our gap, not your money.", blind: "I couldn't read the balance before, so I don't know when it lands.", blindNow: "Now it is {usd}.",
  isIn: "{usd} is in.", justIn: "just came in", inChest: "It is in the chest.", tradesIt: "I trade with it inside the limits you signed. What I buy can be lost.", liesThere: "It lies there until I may trade.",
  rose: "Cash went up by {usd}.", maybe: "I look once more whether that was a sale.", moreCash: "more cash than before", roseSay: "Cash went up.", roseWhy: "I traded meanwhile, so I can't say how much of it you sent.",
  road: "Now about $6 of ETH, for the road. Every trade pays a small fee in ETH, and dollars can't pay it.", roadToo: "Then about $6 of ETH, for the network fees.", takeHome: "Take me home", takeBack: "Take me back", addMore: "Add more",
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
  etherSay: "A little ETH, for the road.", etherWhy: "Every trade pays a small fee in ETH, not dollars. About $6 is enough to start: the first trade costs the most.", etherNow: "There is {eth} ETH here now.", etherIn: "The ETH is in.", feePaidShort: "The fee for my trades is paid.", feePaidWhy: "Merrymen pays it. Renewing and taking money out still need a little ETH.", feePaid: "Merrymen pays the fee for my trades. Renewing and taking money out still need a little ETH.",
  feeUnread: "I can't read whether there is ETH for the fees. Without any I can't trade.", onlySol: "I only have SOL", elsewhere: "It is somewhere else", etherHere: "Send ETH here.", etherOnly: "ETH only, on {network}.", etherAbout: "About $6 is enough to start: the first trade costs the most.", etherSend: "Send {n} {coin} from {network}.", etherTurns: "That is about $6. It arrives as ETH for the fees.", noPrice: "Relay gave no price just now.", moreDollars: "Add dollars",

  // ── signing in, on the way to one's money ──
  siEmail: "With email", siX: "With X", siOn: "Go on", siWindow: "Finish in the small window.", siMaking: "Connecting the wallet of your account.", siProving: "One signature proves that it is you. It pays nothing and allows no trading.",
  siStuck: "Signing in couldn't start: {why}", siSlow: "Signing in takes longer than usual.", siStuckWhy: "A blocker may be stopping it. Try again, or open this page in a private window.", siReset: "Reset signing in", siResetWhy: "That signs this browser out of the sign-in service only. Your agents and their saved keys stay.", siOver: "Start over",
  siWallet: "Sign in with my wallet", siWalletWhy: "Your wallet asks you to sign one sentence. It pays nothing and allows no trading.",

  // ── take money out ──
  rawKey: "That isn't a recovery key. It starts with 0x, and 64 letters and digits follow.", rawNoKey: "Put in the recovery key first.", rawNotHere: "This browser doesn't have the key of that account. Use the browser you signed in, or your recovery key.",
  rawAway: "I can't reach Merrymen just now.", rawUnread: "I couldn't read that account just now.", rawTo: "That isn't a whole address.", rawLook: "Nothing was sent. Look at what is in it once more first.", rawBundler: "This install needs a Pimlico key before it can send. Add one in Settings.", rawNo: "It didn't go through.", rawFee: "The network fee wasn't paid this time, and there isn't enough ETH in here to pay it. Nothing was sent. Try once more later, or send a little ETH to this account.", rawFeeOwn: "Merrymen couldn't pay the network fee this time. Nothing was sent. The ETH in here can pay it.", rawFeeUnread: "Merrymen couldn't pay the network fee this time, and I couldn't read the ETH in here. Nothing was sent. Try once more later.", payOwn: "Pay it with the ETH in here", rawOther: "That key belongs to another account. Nothing was sent.", rawShut: "Merrymen didn't open the way out just now. Nothing was sent.",
  cantOpen: "I can't look into the account just now. Nothing was sent.", findHand: "Looking for your wallet in this browser.", looking: "Looking into the chest.",
  whose: "First show me that it is yours.", whoseWhy: "The way in that made your agent opens its money too.", signIn: "Sign in", signInSame: "Use the same email or X as before.",
  onceMore: "Connect once more, so I can sign.", onceMoreWhy: "You are signed in, but the wallet that signs is not in this browser. The same email or X brings it.",
  otherHand: "This money belongs to another sign-in.", otherHandWhy: "The account was made with another email or X than the one that is here now.", madeWith: "It was made with", hereIs: "Here now is", useOther: "Sign out, and take the other",
  whichKey: "Which key opens it?", keyHere: "Its key is here already.", keyMade: "This account was made with a recovery key. Only that key can sign for it:", keyAny: "The recovery key says which account it is.", keyLabel: "Your recovery key", keyStays: "The key stays in this browser.", keyInstall: "The key goes to this install of yours and nowhere else.",
  keyShort: "That isn't a whole key yet.", keyNone: "Paste the key first.", noKey: "I have no key", experts: "For experts", whichNet: "Which network?", netReal: "Robinhood Chain", netTest: "The test network", netTestWhy: "Test money is not money.",
  // what is in it
  canSend: "Everything I can send from here.", aboutN: "about", ethStays: "{n} ETH stays, to pay for it.", ethKept: "The little ETH in there stays, to pay for it.", feeHome: "Merrymen pays the network fee to your own wallet.", feeOut: "Merrymen pays the network fee.", feeElse: "Merrymen pays the network fee only to your own wallet. For any other address this account needs a little ETH first.", useMine: "Send it to {address}", dryWhy: "Bringing it costs a little ETH, and there isn't enough in here.", feePaidOut: "Merrymen pays it, and the one for sending dollars to a wallet you linked too. Renewing still needs a little ETH.",
  feeUnheard: "I couldn't ask who pays the network fee.", feeToday: "Merrymen has paid the network fee as often as it does in one day. After midnight UTC it pays again.", feeSignIn: "Merrymen pays the network fee once you are signed in.", feeLink: "Merrymen pays the network fee to a wallet of yours, once you have linked it here.", feeLinkAct: "Link a wallet", feeLittle: "Merrymen pays the network fee from about one dollar up.", savings: "Savings", nSavings: "Shares of a savings vault at Morpho, counted in dollars. The shares go, not the dollars. You can turn them into dollars there.", nSavingsNo: "Shares of a savings vault at Morpho. Nobody could say what they are worth just now. They go all the same.", nRaw: "The coin doesn't say how it counts, so this is its raw number. All of it goes.", nShort: "I couldn't read everything that vault has done. There may be more in it than I show.", ownName: "Its own name for itself. The coin is {address}.", someOf: "an amount I can't read",
  vaultSay: "In a separate vault of yours", vaultWhy: "It is emptied into the account first. That makes two transactions.", vaultsWhy: "What lies in a vault goes into the account first. That makes {n} transactions.", launchSay: "In {name}'s launch vault", noHalf: "All of this goes at once. There is no \"half\".", whereTo: "Where is it going?",
  accountEmpty: "This account is empty.", nothingSignIn: "Nothing at the account this sign-in owns.", nothingKey: "Nothing at the account this key owns.", onlyDust: "There is nothing here to send.", onlyDustWhy: "The little ETH in there is only enough for a fee.", fromSignIn: "The account of this sign-in:", fromKey: "The account this key opens:", fromHere: "The account:", mayMiss: "Nobody named this account for me, so I worked it out. A coin you added yourself may be missing here.",
  blindSay: "I couldn't read all of it.", lookAgain: "Look again", couldNot: "I couldn't read {names}. That is not zero.", noLook: "I couldn't look again.",
  uEth: "the ETH", uFee: "the network fee", uSavings: "what the savings are worth", uVault: "the separate vault", uAccount: "the account", uLaunch: "the launch vault", uLaunchCoin: "{coin} in the launch vault",
  launchCoins: "{n} coins stay in {name}'s launch vault. Only {name} can sell them.", launchOne: "One coin stays in {name}'s launch vault. Only {name} can sell it.", launchCash: "{usd} stays in {name}'s launch vault.", launchAnd: "{usd} in dollars lies there too.", launchAsk: "Ask {name} to sell first", launchAskText: "Please sell everything in your launch vault, so that I can take the money out.", launchUnread: "I couldn't look in the launch vault. Something may stay there.",
  notInBag: "Not in this bag: {what}.", laterWhy: "It lies in another vault of yours. Take money out once more afterwards.",
  noGas: "Taking money out costs a little ETH, and there is none. Send a little to this address.", gasUnread: "I couldn't read whether there is ETH for the fee.", noBundler: "This install needs its own sending key first.", toSettings: "Add it in Settings",
  missing: "A coin is missing?", coinAddress: "The coin's address", lookToo: "Look for it too", coinNone: "Paste its address first.", lookedOne: "I looked for one more coin.", lookedMore: "I looked for {n} more coins.", lookedAlready: "I looked for that one already.",
  // where to
  whereSay: "Where is it going?", ownWallet: "My own wallet", exchange: "An exchange app", toOwn: "An address on Robinhood Chain that you control", toExchange: "The address they gave you, on Robinhood Chain",
  askFirst: "Ask them first: do you take USDG and these coins on Robinhood Chain? If not, this money can be lost.", toldYes: "They told me yes", askThem: "Ask them first, then tick the box.",
  needAddress: "Paste the address first.", notFull: "That isn't a full address yet.", typo: "One letter in it is wrong. Copy it once more.", isHere: "That is where the money already is.", isCoin: "That is the address of a coin, not of a wallet.", isNobodys: "That address belongs to no wallet. What goes there can't be taken out again.", isFull: "That is a full address.", readBack: "Read it back to me",
  // said back, and the bow
  thisGoes: "This goes", fromVault: "From the separate vault", fromLaunch: "From the launch vault", fromAccount: "From the account", toThis: "To this address", real: "This is real. It can't be undone.", sendAll2: "Send it all", sendThese: "Send these", notYetNo: "Not yet",
  // and afterwards
  imSigning: "Wait, I'm signing.", signing: "Signing.", signingWhy: "This can take a minute. Leave this page open.", gone: "Gone.", goneTo: "Gone to", goneShort: "The chain has it", leftBehind: "Left behind, they refused to move: {names}.", nextTime: "Left behind this time: {names}. Take money out once more to bring that too.", moreVault: "More of yours lies in another vault.", again2: "Take that out too", mayTrade: "I may still trade anything you send here, unless you {stop}.", toMoney: "Back to my money",
  still: "Nothing moved.", stillWhy: "Every coin refused to be sent. It is all still here.", stillLater: "It didn't work this time. It is all still here.", stillNone: "When I came to send, there was nothing left in it.", unsure: "I don't know if it went.", unsureWhy: "Look before you try again.", onItsWay: "Not long ago you said yes to sending all of this to {to}. I don't know if it went. Look again before you send it once more.", lookChain: "Look on the chain", lookIn: "I looked. Show me what is in it", notSent: "Nothing was sent.", noReason: "It gave no reason.", stuckNo: "It doesn't let itself be moved.", stuckLater: "It didn't go this time. Take money out once more for it.", stuckGas: "There isn't enough ETH in your account to fetch it. Send a little ETH there first, then take money out once more.", exactly: "The exact words",
  chainNo: "The chain refused it.", chainNoWhy: "Nothing went to that address. A small fee may be spent.", vaultNo: "Nothing went to that address.", vaultNoWhy: "Emptying the separate vault didn't go through, so I stopped there. Look what is in it now.", firstWhy: "A first step is on its way: it brings coins out of a vault of yours into the account. Nobody has heard yet how it ended. Look again in a few minutes.",
  // privately, with Gloam
  gName: "Take it out privately", gOpen: "One private withdrawal isn't finished.", gCheck: "Check it", gEnded: "Your last private withdrawal has ended.", gUnread: "I can't read whether a private withdrawal is open.",
  gSay: "Into your private Gloam balance.", gWhat: "You sign it yourself. I get no new right by it. The amount, and that it went from me into Gloam, can be seen by everybody.", gBeta: "Gloam is another company's beta software, and nobody has finished checking it from outside. Taking it out of Gloam later has its own fees.",
  gAmount: "How many dollars, in USDG?", gLike: "20", gMost: "Up to 500 at a time, from the dollars that lie here. Nothing is sold for it.", gTo: "Your Gloam receive address", gToLike: "gloamr1…", gToHint: "Copy it from Gloam. Never paste a key, a recovery phrase or a private note here.", gFill: "Write the amount and the address first.", gSigner: "Sign in as the owner first.",
  gDollars: "{n} USDG go into Gloam", gNet: "On Robinhood Chain.", gFee: "The network fee is {n} ETH at most, paid from this account.", gFeeNo: "Nobody could say how high the network fee is. It is paid from this account.", gMine: "I checked that this is my Gloam address, and I can open its private balance.", gTick: "Check the address and tick the box first.", gSend: "Send it privately", gNo: "Don't send it",
  gSaved: "It is signed and saved.", gSavedWhy: "Checking it uses the same payment again, so a lost connection can't make a second one.", gIn: "It is in Gloam.", gInWhy: "Open your Gloam account on Robinhood Chain to find it and claim it.", gGo: "Open Gloam", gBack: "It came back.", gBackWhy: "No USDG went into Gloam. A network fee may have been spent.", gMore: "Take out more",
  gReceipt: "Save the receipt", gReceiptWhy: "It holds the payment, encrypted, and none of your keys. To claim the money you need your Gloam key.",

  // ── the permission: what it is ──
  pm: "Permission", pmSay: "I may spend {each} on one buy and {day} in a day, until {until}.", pmNow: "This is what you signed last:", pmNumber: "{what}: {n}. Change it.",
  pmWall: "The account itself says no", pmWallWhy: "to more than {each} on one buy, to every coin and place that is not on its list, and to everything after {until}.",
  pmBelt: "Our software counts the rest", pmBeltWhy: "At most {n} trades in 24 hours. And once I'm {loss}% below my best I buy nothing more. I can still sell then.",
  pmList: "What is on the list", pmStocks: "Every stock coin we know.", pmStocksOld: "Only three stock coins: QQQ, NVDA and TSLA. Renewing adds the others.", pmOwn: "Coins you added: {names}.", pmOwnMany: "{n} coins you added.", pmOwnOne: "1 coin you added.",
  pmPons: "New coins that are still at their launch.", pmPonsNo: "New coins that are still at their launch are not on it.", pmV4: "Uniswap v4, through a contract made for it. I check that it exists before I use it.", pmV4Other: "Settings names another contract for Uniswap v4 by now. Renewing takes that one. Check first that it is the one you mean.", pmV4Waits: "Settings names a way into Uniswap v4, but it is not in this permission yet. Renewing adds it.", pmV4No: "Uniswap v4 is not on it. Renewing adds it only once Settings names a contract for it.",
  pmSend: "This is an older permission, and it lets me send money out of the account. Renewing takes that out.", pmSendNo: "Taking money out is not on it. That is yours alone, with your own signature.",
  pmOldRouter: "An older way into Uniswap v4 that can't be limited is still in it. Renewing takes it out.", pmUnnamed: "It lets me buy coins that nobody named. They lie in a separate vault of yours. Renewing takes that out.", pmVault: "Brand-new coins have a wall of their own: {each} on one buy and {day} in 24 hours at most, in a vault of yours.",
  pmMissing: "{names}: in your basket, but not on this list. I don't buy what I couldn't sell again. Renewing adds it.", pmWatched: "{names}: on your watch list, but not in your basket, so I don't trade it. A new permission changes nothing about that.", pmBasket: "Put it in the basket",
  pmRenew: "Renew it", pmEdit: "Edit signed limits", pmExpert: "The key I trade with", pmAtApart: "Your separate vault", pmAtLaunch: "Your launch vault", pmAtPons: "The contract for launches", pmAtV4: "The contract for Uniswap v4", pmOnNet: "Signed for {network}.",
  pmNone: "There is no permission yet. Meet yours first.", pmStopped: "{name} is stopped, and there is no permission here any more.", pmHeldHere: "I'm stopped. My permission is still in this browser.", pmHeldWhy: "Our service doesn't hold it any more. Renew it, and I start again.", pmCheck: "Nothing to sign while the books are checked.",
  pmFailed: "I can't check your permission just now. That is our read, not your money.", pmOut: "Sign in to see your permission.",
  // whose hand can renew it
  hdSign: "To renew it I need the wallet it was made with.", hdSignWhy: "Sign in with the same email or X as before. There is no key to paste.", hdKey: "This was made with a recovery key, and that key isn't in this browser.", hdKeyNone: "If you have it nowhere, don't put money into this account. Nobody could take it out again.", hdKeyGo: "Bring it here",

  // ── renewing it ──
  rn: "My next permission", rnAgain: "Start again", rnSay: "I may spend {each} on one buy and {day} in a day, in {n} trades at most. Once I'm {loss} below my best I buy nothing more. It ends by itself after {days}.",
  rnDays: "{n} days", rnDay1: "1 day", rnPct: "{n}%", rnNo: "how much?", rnOther: "The limits stay. It runs for {days} more.", rnTouch: "Touch a number to change it.",
  lbEach: "The most on one buy", lbDay: "The most in one day", lbTrades: "The most trades in one day", lbDays: "It ends by itself after", lbLoss: "Buy nothing more this far below my best",
  kpWall: "The account itself keeps to this.", kpBelt: "Our software keeps to this.", kpLoss: "Our software keeps to this. I can still sell then. A higher number lets more be lost before I stop buying. It wins nothing back.", kpDays: "The account itself keeps to this. Your money doesn't move when it ends.",
  rnOver: "That is more on one buy than in a whole day, so the day decides.", rnFix: "One of the numbers can't be signed like this.", rnSets: "Or take one of these", rnSet: "{each} and {day}", rnSetHint: "{loss}% · {n} trades", rnMonth: "Renew it once a month instead", rnMonthSet: "It runs for 30 days now.",
  rnFresh: "Buy brand-new coins that nobody named", rnFreshWhy: "At most $5 on one buy and $25 in 24 hours, and never more than your own limits. They lie in a vault of yours, and what they sell for comes back to your account. Such a coin can lose all of its value, or never be sold again. This alone doesn't let me trade real money.", rnFreshNo: "not possible on this site yet.",
  rnToTest: "Sign it for the test network instead", rnToTestWhy: "I can't trade there.", rnToTestHosted: "I can't trade there, and this service can't use it for anything.", rnToReal: "Sign it for Robinhood Chain, where I trade",
  rnRealSay: "This is for real money.", rnRealWhy: "Whoever has the keys that are kept in this browser can take it. Keep your recovery key to yourself.", rnRealStay: "Your account keeps its address. What lies there on Robinhood Chain stays there. Test money doesn't come along.",
  rnChanges: "This changes", chEach: "On one buy: {a}, then {b}", chDay: "In one day: {a}, then {b}", chTrades: "Trades in one day: {a}, then {b}", chDays: "It runs: {a}, then {b}", chLoss: "No more buying: {a} below my best, then {b}", chNet: "Network: {a}, then {b}", chCoins: "Added to the list: {names}", chFresh: "I may buy brand-new coins that nobody named", chFreshNo: "I may not buy brand-new coins any more. What lies in their vault has to be sold or taken out first.",
  rnPicked: "The last one is still being picked up. Signing again ends it and costs another fee.",
  rnHow: "First I stop. Then the old one is ended on the chain, and only then you sign the new one. Your account keeps its address. If a step doesn't work I stay stopped, and the way to your money stays open.",
  rnFee: "Ending the old one costs a little ETH, also where Merrymen pays for my trades. It comes out of this account.", rnFeeTwo: "It is ended on both networks, and each costs a little ETH of its own. Money doesn't move between them.", rnFeeNow: "There is {eth} ETH here now.", rnFeeNone: "There is no ETH here yet. About $2 is enough.", rnFaucet: "Get test ETH",
  rnSign: "Sign it", rnTick: "Tick the box first.", rnTickReal: "Tick the box about real money first.", rnWait: "One moment, something else is being signed.",
  rnSigning: "Renewing.", rnStay: "This can take a few minutes. Leave this page open.",
  hpCheck: "Checked", hpStop: "Stopped", hpEnd: "The old one is ended", hpSign: "The new one is signed", hpGive: "With {name}",
  hoChecking: "Looking whether everything fits. Nothing has changed yet.", hoPreparing: "Your wallet ends the old one now.", hoFee: "The network fee has moved. Your wallet asks once more.", hoSending: "Sending it.", hoChain: "Waiting for the chain.", hoSure: "Making sure that it is ended.", hoMaking: "Making the new one.", hoTying: "Tying it to your account.", hoHanding: "Handing it over.",
  fa0: "Nothing was changed.", fa1: "That didn't go through.", fa2: "I'm stopped, and nothing new was signed.", fa3: "The old one is ended. There is no new one yet.", fa4: "Signed, but our service didn't take it.", faWide: "Smaller amounts don't make it shorter. Fewer of the coins you added do.", faCoins: "Take some coins out",
  rnDone: "Renewed. It runs for {days}.", rnDoneWhy: "I'm picking it up; that takes a few minutes. Don't sign again.", rnMore: "Edit permissions again",

  // ── ending it ──
  enTitle: "How it ends", en: "How should it end?", enWhy: "Your money doesn't move, whichever you take.",
  enStop: "Stop", enStopWhy: "I trade no more. The key I had would still work until it ends.",
  enChain: "End it on the chain", enChainWhy: "The old key is dead as well, and every copy of it. That costs a little ETH.",
  enThrow: "Discard & start over", enThrowWhy: "Our service and this browser forget the permission, and you begin again.",
  enAll: "Stop all of mine", enAllWhy: "Spot, Perps and Solana of this login, in one go. What they remember is lost.",
  enNothing: "There is nothing to end here.", enNothingWhy: "No permission of yours is with us.", enHeld: "{name} is stopped already.",
  // on the chain
  enIStop: "I stop first, at my next check.", enDead: "Every key I had for {network} is dead then, and every copy of it.", enStays: "Your money stays, and so does your way to take it out.", enAgain: "To come back you sign a new permission.",
  enDo: "End it", enHand: "To end it I need the wallet it was made with.", enUnknown: "The old permission isn't in this browser.", enUnknownWhy: "So I can't end it from here. Open this page in the browser where you signed it. It also ends by itself, on the day that stood in it.",
  enBusy: "Ending it.", enFirst: "First I stop.", enHoop: "Ended on the chain", enDone: "It is ended on the chain.", enDoneWhy: "No old key for {network} works any more, and no copy of one. Your money is where it was.", enNot: "It isn't ended on the chain.", enNotWhy: "I'm stopped, but the old key would still work until it ends.",
  // thrown away
  enMoney: "There is still money in here.", enMaybe: "There may be money in here.", enMaybeWhy: "I don't know just now, and that is not the same as nothing.", enMoneyWhy: "Discarding doesn't move it. It stays in the account, and nobody trades with it or looks after it then.", enOutFirst: "Take it out first", enAnyway: "Discard anyway",
  enForget: "I stop, and our service and this browser forget the permission.", enPerpsToo: "A Perps wallet of this login loses its permission too.", enNotSolana: "A Solana one goes on until you stop it.", enCopies: "A copy of the old key would still work until it ends. {way} is what stops those.", enSame: "Your account keeps its address. The next one gets the same, if you sign in as you did.", enOther: "The next one gets another address. This account is opened by its recovery key alone, so keep that.", enMemory: "What I remember may be lost.",
  enThrowDo: "Discard it", enYes: "Yes, go on", enKeep: "No, keep it", enThrowing: "Discarding it.", enThrown: "It is discarded.", enThrownWhy: "Your money is where it was.",

  // ── the recovery key ──
  kySay: "First keep your recovery key.", kyWhy: "This key opens your account and all the money in it. It is only in this browser. If you lose it, the money is lost, and we can't bring it back for you.",
  kyShow: "Show it", kyHide: "Hide it", kyLabel: "Your recovery key", kyWarn: "Anyone who reads it can take the money. Keep it somewhere private, and never paste it into a page that asks for it.", kyKept: "Go on", kyTick: "Tick the box first.",
  kyGone: "I couldn't read your recovery key. Don't put money into this account, and tell us.",

  // ── my account ──
  acYou: "This is you.", acOwn: "This install is yours.", acOwnWhy: "It runs on your own machine, so there is no sign-in.", acOut: "Sign in to see your account.",
  acWithEmail: "You sign in with this email.", acWithX: "You sign in with this name on X.", acWithWallet: "You sign in with a wallet.", acWallet: "Your own wallet", acAddress: "The address of your sign-in",
  acOnly: "It only says who you are.", acNot: "Money for {name} goes to another address: {add}.", acStamp: "{name}, on a stamp",
  acMeet: "Your own agent, with a face and a name", acDress: "Dress {name}", acDressWhy: "Coat, hair, eyes and hat", acClaude: "Ask Claude about {name}", acClaudeWhy: "Connect Claude or another assistant",
  acLeave: "Sign out", acLeaveWhy: "That doesn't stop {name}.", acLeaveSay: "Sign out?", acLeaveI: "That doesn't stop me. To stop me, use Stop first.", acLeaveKey: "Your recovery key stays in this browser. Whoever uses it next can find it.", acStay: "Stay signed in",
  acSite: "{help}, {terms} and {privacy} are on merrymen.dev.", acHelp: "Help", acTerms: "Terms", acPrivacy: "Privacy", acChain: "{name}'s account on the chain",

  // ── what opens the account ──
  kEmail: "Your email is the key.", kX: "Your X account is the key.", kSign: "Your sign-in is the key.", kNoCopy: "We have no copy and can't replace it. If you lose it, nobody can bring the money back for you.",
  kOpens: "It opens this account:", kOther: "Another sign-in is the key.", kOwn: "A recovery key opens your account.", kNone: "There is no account yet, so there is no key.", kCantSay: "I can't say which key opens your account.", kCantSayWhy: "It is the sign-in you made it with, or a recovery key.",
  kKept: "Also kept in this browser", kKeptAll: "Kept in this browser", kKeptWhy: "Keys of accounts you had. They need nobody but this browser, also when our service is down.", kNow: "The one in use", kBefore: "From before",
  kIn: "{usd} and {eth} ETH are in it.", kInNone: "No dollars and no ETH in it. Coins would not show here.", kInUnread: "I couldn't read what is in it. That does not mean it is empty.", kNoKey: "Its recovery key isn't in this browser.", kShow: "Show its recovery key", kTake: "Take its money out",

  // ── bringing back an old wallet ──
  owTitle: "An old wallet", owSay: "Which key opens your old wallet?", owWhy: "First I only look what it opens. Nothing is signed by that.", owMail: "Was it made with email or X? Then there is no key: sign in with that one instead.", owSign: "Sign in first. The wallet comes back into your account here.", owOnlyOut: "Only take its money out", owOther: "Another key",
  owOpens: "It opens this account.", owIs: "That is {name}'s account.", owMove: "{name} moves into this one. What lies in the account you have now stays there. {take} first if it should come along.", owTake: "Take it out",
  owOne: "{name} has another account now, and we keep one for each login. Your key still opens this one.", owRoom: "Should {name} move in here instead? Then {take} of the present account first and {drop}. After that, come back with this key.", owTakeIts: "take the money out", owDrop: "discard its permission", owMay: "Our service may still keep another account for this login. Then {drop} first.",
  owNot2: "Not the one you mean? Try another key, or the other network.",
  owLimits: "Nobody can read its old limits back. So these are the ones you sign now:",
  owHow: "First I stop. Then every older permission of this account is ended on the chain, and only then you sign the new one. No money moves.", owFee: "Ending them costs a little ETH, also where Merrymen pays for my trades. It comes out of this account.",
  owDo: "Bring it back", owTick: "Tick both boxes first.", owBusy: "Bringing it back.", owDone: "It is back.", owNot: "It isn't back.", owNew: "Nothing new was signed.", owTo: "Your permission",

  // ── $MERRYMEN ──
  tkHave: "You hold {n}.", tkNone: "You hold none yet.", tkNoneHere: "None counts here yet.", tkUnread: "We couldn't count.", tkUnreadWhy: "That is our read, not your wallet.", tkNobody: "No wallet of yours counts just now.", tkOut: "Sign in, and we count yours.",
  tkLogin: "In your sign-in's wallet", tkLinked: "In the wallet you linked", tkFile: "In the wallet from your settings", tkAgent: "In {name}'s account",
  tkToday: "What it gives today", tkHere: "You are here", tkAll: "Everything else. The app is open to everybody.", tkThink: "A full day of thinking", tkBoth: "A full day of thinking, two more {ways}, and what the {scout} finds", tkWays: "Two more {ways}, and what the {scout} finds", tkWaysGo: "ways to trade", tkScout: "scout", tkNothing: "Nothing more today", tkOnly: "That is all it gives. Nobody promises you anything about its price.",
  tkLater: "And later", tkLaterFee: "{a}, {b} or {c} off the fee, from branch to branch. No fee is collected today.", tkLaterVoice: "A voice in what we build next. It counts once, three times or ten times. It is advice, and decides nothing by itself.",
  tkCoin: "The coin itself", tkOwn: "On your own machine the wallet that counts stands in your settings file, as holderAddress.",
  // the ones in another wallet
  tkOther: "Mine are in another wallet", tkLinkedGo: "The wallet you linked", tkLinkedSay: "You linked this wallet.", tkWhichSay: "Which wallet holds them?", tkOtherWhy: "Sign with it, and we count it. It moves no funds. It is never a spend key, and no part of my permission.", tkRuleGo: "If it counts somewhere else already", tkRule: "One wallet counts for one account at a time. It can move once in 24 hours, and always back to the account it was with last or to the one that signs in with it.",
  tkBack: "The wallet you sign in with counts for another Merrymen account right now, so it doesn't count here. A signature from it brings it back.",
  tkWhich: "Its address", tkGo: "Go on", tkNeed: "Paste its whole address first.", tkSign: "Sign this with your wallet.", tkSignWhy: "An extension, a hardware wallet or a phone: any of them will do. It moves no funds. If it counts for another Merrymen account, signing moves it here.",
  tkWith: "Only this one can sign it", tkMessage: "The exact words", tkCopy: "Copy the words", tkHand: "Sign with my wallet", tkPaste: "Or paste its signature", tkFinish: "Count it", tkNoSign: "Sign first, or paste a signature.", tkNo: "Not now",
  tkCounts: "This wallet counts for you. It proved it with a signature.", tkWaits: "This wallet is linked, but it doesn't count yet. One more signature from it, and it does.", tkAway: "This wallet is linked, but right now it counts for another Merrymen account. A fresh signature from it moves it here.", tkMaybe: "This wallet is linked. Nobody could say just now whether it counts.",
  tkAgain: "Sign once more", tkMove: "Move it here", tkUnlink: "Unlink it", tkElse: "Link another wallet",

  // ── the bowl ──
  egTitle: "My thinking", egSpent: "I've done my thinking for today.", egSpentWhy: "I go on from {time}. My sell rules and your orders still run.", egLow: "I think less than I could.", egLowWhy: "I get about a tenth of a normal day's thinking and new trades. A new day counts from {time}.", egStill: "My sell rules and your orders run all the same.", egPaced: "Only my own looks at what I hold come less often too.",
  egUnread: "I can't see it.", egUnreadWhy: "I mean the $MERRYMEN between your wallet and my account. That is our read, not your wallet. Until I can see it, I think less.", egNothing: "Nothing holds my thinking back.", egNobody: "I have no word about today's thinking.", egNobodyWhy: "It comes with my next report.",
  egReviews: "{a} of {b} reviews by the AI", egEntries: "{a} of {b} new trades", egNeed: "{full} $MERRYMEN between your wallet and my account.", egHave: "There are {n}. Still missing: {short}.", egHaveNot: "We couldn't count all of them, so I can't say how many are missing.", egNoWallet: "No wallet of yours counts toward it yet.",
  egHelps: "What helps", egTo: "$MERRYMEN only, on Robinhood Chain.", egAsk: "Or let me get it", egAskText: "Get your $MERRYMEN", egAskWhy: "That only writes the message. You see the amount before anything is bought.", egAskFor: "It would take about {usd} of your dollars just now.", egPaper: "I'm on practice money, so I don't spend real dollars on it.", egReal: "Real money", egRenew: "The key I trade with can't buy it yet. {renew} first.",
  egElsewhere: "My account is on another network. $MERRYMEN sent there would not count. Keep them in your own wallet, on Robinhood Chain.", egKeep: "Keep them in your own wallet, on Robinhood Chain. They count there.", egLeave: "Or change nothing. I carry on, slower.",

  // ── what it costs: said only while the house asks a price ──
  plTitle: "What I cost", plPaid: "My thinking is paid until {day}.", plFree: "My thinking costs nothing until {day}.", plFirstWeek: "My first week costs nothing. It begins with my first buy.", plFirstDays: "My first {n} days cost nothing. They begin with my first buy.", plFirstBuy: "I cost nothing until my first buy.",
  plRestsPaid: "I'm resting. My thinking was paid until {day}.", plRestsFree: "I'm resting. The days that cost nothing ended on {day}.", plRestsNone: "I'm resting. My thinking isn't paid for yet.", plRestsWhy: "I buy nothing new. My sell rules and your own orders still run, and you can take everything out.", plUnread: "I can't see until when my thinking is paid.", plUnreadWhy: "That is our read, not your money. Until I can see it, I go on.",
  plThen: "After that I cost {usd} for {days} days, whether I trade or not. Nothing renews by itself.", plCost: "I cost {usd} for {days} days, whether I trade or not. Nothing renews by itself.", plCredit: "{usd} that you sent is less than a whole payment. It counts toward the next one.",
  plPay: "Pay {usd} for {days} days", plSign: "You sign it yourself.", plShare: "That is {n}% of what is in here, and I can't promise to earn it back.", plNoShare: "I can't promise to earn it back.", plElse: "If you don't pay, I buy nothing more. My sell rules and your own orders still run, and you can take everything out.",
  plSent: "Sent. It counts as soon as we have seen it on the chain, usually within ten minutes.", plUnsure: "I don't know yet whether it went. It can't be taken twice, so you may press again.", plShort: "I have {have} in dollars here, and it takes {usd}.", plNeedsEther: "Sending costs a little ETH, and there is none in here.", plAddEther: "Add ETH",
  plNoDollars: "There are too few dollars in here. Nothing was sent.", plNoEther: "Sending costs a little ETH, and there is too little in here. Nothing was sent.", plTurned: "The chain turned it back. The dollars are still in here.", plNotRead: "I couldn't read the account just now. Nothing was sent. Try again.", plRefused: "It wasn't signed, or our side turned it away. Nothing was sent.",
  plHand: "This browser can't sign for me. Send {usd} in USDG on Robinhood Chain to this address, from the wallet that owns me. If it comes from anywhere else, I can't tell that it's yours.", plHandTo: "USDG only, on Robinhood Chain.", plWaits: "You said yes to taking money out, and I don't know yet how that ended. You can pay as soon as it's settled.", plWaitsLook: "Look how it ended", plMore: "What I cost", plMoreUnder: "And until when it's paid",

  // ── a wallet nobody knows ──
  nwSay: "Unknown wallet selection.", nwWhy: "No wallet controls were opened.", nwHome: "To Home",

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
