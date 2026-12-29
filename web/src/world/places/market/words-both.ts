/** EVERY WORD ABOUT THE COINS OF BOTH CHAINS, in English: the list the coin finder keeps, what just came in, and the page of a coin on Solana. `{holes}` are filled by the page. */
export const BOTH = {
  robinhood: "Robinhood Chain", solana: "Solana",
  colPrice: "price", colBuyers: "buyers", colTraded: "traded", now: "now",
  row: "{name}, on {chain}, {age}. {price}, {when}. {change} in the {span}. {buyers} buyers, {traded} traded.", rowAt: "Address {address}.",

  // what is not certain about it
  checking: "price being checked", oneSource: "price from one source only", cannotSell: "cannot be sold", sellUnknown: "not known if it can be sold",

  // what comes in while somebody looks
  comesHere: "New coins come in here while you look.", justIn: "Just in", joined: "Now here too", inMore: "{n} more", putIn: "Put them in the list", cameSaid: "New coins that came in: {n}.",

  newSay: "Made in the last 24 hours.",
  none: "No coin has enough money behind it right now.", noneNew: "We saw no new coin with $1,000 in its pool in the last 24 hours.",
  bar: "We list coins with $25,000 in the pool and $1,000 traded in the last hour. A list, not advice.",
  newBar: "New coins with $1,000 in the pool or more. That one stands here does not mean it is worth anything.",
  turns: "The two chains take turns, so that neither hides the other.",
  old: "{chain} was last read {ago}. Its prices are from then.",

  // what became of the coins that we counted (logic/counted.ts): never said as if one without a sentence were better
  countedNew: "Most new coins on Solana end within hours. Of 100 that were traded busily in their first half hour, about 45 were lost 40 minutes later and about 90 after six hours.",
  countedHand: "As far as we can see, somebody set its pool up by hand, without the launch curve of pump.fun. Of 100 new coins like that, 97 were lost after six hours.",
  countedHow: "Lost: nobody bought it back, or for less than half. Our own count, 1 to 21 September 2026.",

  // the page of a coin on Solana
  reading: "I'm looking for it.", unread: "This coin could not be read just now. We go on asking.",
  unseen: "We have not seen this coin.", unseenWhy: "Look at the address again, letter by letter. On Solana a small letter and a capital are two different ones.",
  onChain: "a coin on {chain}", priceMissing: "Price not known", priceAt: "price {when}", noTime: "nobody says from when",
  noPrices: "We have no earlier prices of it yet.", quiet: "Nobody traded it in this time, as far as we saw.",
  lookOnly: "This page is for looking. An agent cannot be asked to buy a coin on Solana here yet.",
  checkedTitle: "What we checked", checkedAgo: "Checked {ago}.", notChecked: "Nobody has checked it yet.",
  sellYes: "It can be sold again.", sellNo: "It cannot be sold.", sellNot: "Not known: if it can be sold again.",
  mintNo: "Nobody can make more of it.", mintYes: "Somebody can make more of it.", mintNot: "Not known: if somebody can make more of it.",
  stopNo: "Nobody can stop people from moving it.", stopYes: "Somebody can stop people from moving it.", stopNot: "Not known: if somebody can stop people from moving it.",
  lockYes: "The money in its pool cannot be taken out.", lockNo: "Somebody can take the money out of its pool.", lockNot: "Not known: if somebody can take the money out of its pool.",
  holders: "{n} addresses hold it.", holdersNot: "Not known: how many hold it.", topTen: "The ten largest hold {share} of it.", topTenNot: "Not known: how much the ten largest hold.",
  wayNone: "No agent can buy it: it only trades in pools they can't use.", waySmall: "The pool agents would buy it through has {usd} in it.",
  oneSourceWhy: "Only one source has told us its price lately.",
  checkingWhy: "Two sources say two different prices for it, so its price is being checked.",
} as const;
