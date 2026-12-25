/** What he says while he acts out something that is no trade, and the few words on the tag when he looks in from the row. */
export const SHOW = {
  first: "My first. {what}.", firstWhy: "It can fall as well as rise.",
  lossStop: "I've stopped buying.", lossStopWhy: "My money is too far under its best. I can still sell.",
  ending: "My permission ends in {n} days.", ending1: "My permission ends tomorrow.", ending0: "My permission ends today.",
  renewed: "I've picked up my new permission.", started: "I can trade again.",
  woke: "I was out from {from} to {to}.", wokeWhy: "I'm looking again.",
  saidMe: "{name} answered me {when}.", saidYou: "{name} answered you {when}.", iSaid: "I had said: “{line}”", youSaid: "You had written: “{line}”", saidPractice: "That was about a practice trade.", saidAll: "Hear them all",
  came: "{usd} came in.", cameWhy: "That's money in, not profit.",

  peekBuy: "Bought {what}", peekBuyP: "Practice: bought {what}", peekSell: "Sold {what}", peekSellP: "Practice: sold {what}", peekSent: "Sent an order for {what}", peekFailed: "The {what} trade didn't go through", peekDropped: "The {what} trade never went out", peekRefused: "Turned back: {what}",
  peekEnded: "My permission has ended", peekOpen: "{line}. Show me",
  replay: "{day}, {time}",
} as const;
