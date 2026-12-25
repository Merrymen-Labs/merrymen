/**
 * WHY AN AGENT IS QUIET: the short list of reasons, each with one plain
 * sentence and whose job it is.
 *
 * The code is for the screen (what the body does, which button to offer), the
 * sentence is for the owner. How a reason is found is services/why-quiet.ts.
 *
 * On an owner's own machine there is no Merrymen behind the agent to fix
 * anything, so those reasons have a second sentence (`here`) and are the
 * owner's own job.
 */

export type Whose = "owner" | "merrymen" | "nobody";

interface Reason {
  whose: Whose;
  say: string;
  here?: string;
}

const NOTHING_TO_SIGN = "Nothing for you to sign or send.";

const REASONS = {
  // The owner's job.
  "never-signed": { whose: "owner", say: "I have no permission to trade yet. Only you can give me one." },
  stopped: { whose: "owner", say: "Stopped. I buy nothing and sell nothing. My own stop-loss is off too." },
  "permission-ended": { whose: "owner", say: "My permission has ended, so I can't buy or sell. Renewing takes a signature and a small network fee." },
  "dead-policy": { whose: "owner", say: "I need a new permission. The one I have can't reach the chain." },
  "wrong-chain": { whose: "owner", say: "My permission is for another network, so I need a new one." },
  "grant-too-wide": { whose: "owner", say: "My permission covers too much for the chain to take. I need a smaller one." },
  "no-gas": { whose: "owner", say: "I have no ETH for the network fee. Every trade pays a small fee in ETH." },
  "no-cash": { whose: "owner", say: "I have no dollars to buy with. Send some and I start by myself." },
  "too-little-cash": { whose: "owner", say: "I have too few dollars for one buy. Send some, or make each buy smaller." },
  "both-off": { whose: "owner", say: "Real trading and practice are both off, so I do nothing." },
  "live-not-enabled": { whose: "owner", say: "Real trading is switched off. I place no real orders until you turn it on." },
  "stocks-only": { whose: "owner", say: "I look for new coins, but you set me to stocks only. So I find nothing to buy." },
  "new-coins-off": { whose: "owner", say: "I look for new coins, but buying them with real money is switched off." },
  "nothing-fits": { whose: "owner", say: "Nothing on my list fits your choice of stocks or coins, so I have nothing to trade." },
  paused: { whose: "owner", say: "Paused from Telegram. I buy nothing and sell nothing until you send /resume there." },
  "own-breaker": { whose: "owner", say: "The stop contract you set in Settings is on. I buy nothing and sell nothing until you reset it." },
  "coins-locked": { whose: "owner", say: "My permission doesn't cover what I would buy, so I don't buy it. A new permission can." },
  "own-key-failing": { whose: "owner", say: "My thinking service doesn't answer, so I decide nothing new. Check its key in Settings." },

  // Merrymen's job.
  "held-for-check": { whose: "merrymen", say: `Trading is paused while my books are checked. That is Merrymen's to finish. ${NOTHING_TO_SIGN}` },
  "rollout-hold": {
    whose: "merrymen", say: `Merrymen is holding my orders back. That is theirs to lift. ${NOTHING_TO_SIGN}`,
    here: "This machine is set to hold my orders back.",
  },
  "real-trading-not-open": {
    whose: "merrymen", say: `I'm not trading real money yet. Merrymen still has to open that for me. ${NOTHING_TO_SIGN}`,
    here: "This machine is set not to let me trade real money.",
  },
  "sells-only": {
    whose: "merrymen", say: `For now I may only sell. Opening buying is Merrymen's to do. ${NOTHING_TO_SIGN}`,
    here: "This machine is set to let me sell only.",
  },
  "no-executor": {
    whose: "merrymen", say: "I can't send orders. That is Merrymen's to fix.",
    here: "I can't send orders. This machine is missing the service that sends them.",
  },
  "could-not-start": {
    whose: "merrymen", say: "I couldn't start with the permission you gave me. That is Merrymen's to fix. Don't sign again.",
    here: "I couldn't start with the permission you gave me. My log on this machine says why.",
  },
  "not-picked-up": {
    whose: "merrymen", say: "I haven't picked up your new permission. That is Merrymen's to fix. Don't sign again.",
    here: "I haven't picked up your new permission. Start me again on this machine.",
  },
  silent: {
    whose: "merrymen", say: "I've stopped reporting. I may not be buying or selling, not even by my sell rules. Merrymen has to fix this.",
    here: "I've stopped reporting. I may not be buying or selling, not even by my sell rules. Start me again on this machine.",
  },
  "prices-unread": {
    whose: "merrymen", say: "I can't read the market right now, so I buy nothing and sell nothing. Merrymen has to fix this.",
    here: "I can't read the market right now, so I buy nothing and sell nothing. Check this machine's connection.",
  },
  "prices-stuck": {
    whose: "merrymen", say: "The market is open, but the prices I get are old, so I buy nothing. Merrymen has to fix this.",
    here: "The market is open, but the prices I get are old, so I buy nothing. Check this machine's connection.",
  },
  "coins-unread": {
    whose: "merrymen", say: "I can't read the market for coins, so I look at no new ones. My sell rules still run. Merrymen has to fix this.",
    here: "I can't read the market for coins, so I look at no new ones. My sell rules still run. Check this machine's connection.",
  },
  "some-coins-unread": {
    whose: "merrymen", say: "I can't read the trades of some coins, so I don't judge those. My sell rules still run. Merrymen has to fix this.",
    here: "I can't read the trades of some coins, so I don't judge those. My sell rules still run.",
  },
  "coin-unread": {
    whose: "merrymen", say: "I can't read how much I hold of a coin, so I buy nothing until I can. If it lasts, Merrymen has to fix this.",
    here: "I can't read how much I hold of a coin, so I buy nothing until I can. If it lasts, check that coin's address in Settings.",
  },
  "records-late": {
    whose: "merrymen", say: "My records reach this page late, so I can't say what I did. Merrymen has to fix this.",
    here: "My records have stopped, so I can't say what I did. Start me again on this machine.",
  },
  "thinking-failed": {
    whose: "merrymen", say: "My thinking service doesn't answer, so I decide nothing new. Merrymen has to fix this.",
    here: "My thinking service doesn't answer, so I decide nothing new. Check it in Settings.",
  },
  blocked: {
    whose: "merrymen", say: "Something keeps me from trading real money. Merrymen has to look at it.",
    here: "Something keeps me from trading real money. My log on this machine says what.",
  },

  // Nobody's job: it passes, or it is how I was told to trade.
  "just-signed": { whose: "nobody", say: "Your new permission is being picked up. That takes a few minutes. Don't sign again." },
  "getting-ready": { whose: "nobody", say: `I'm getting ready to trade. ${NOTHING_TO_SIGN}` },
  "loss-stop": { whose: "nobody", say: "I reached the loss limit you set, so I buy nothing until I'm back above it. I can still sell." },
  "day-spent": { whose: "nobody", say: "My money for buying is spent for these 24 hours. It frees up bit by bit. I can still sell." },
  "trades-spent": { whose: "nobody", say: "I used all my trades for these 24 hours. They free up one by one. I can still sell." },
  "energy-spent": { whose: "nobody", say: "My energy for new trades is spent for today. I pick up again at midnight UTC. My sell rules still run." },
  "savings-day": { whose: "nobody", say: "I bought as often as I do in 24 hours, because every trade costs something. I can still sell." },
  "savings-network": { whose: "nobody", say: "The network takes too much of a small trade right now. I look again within half an hour. I can still sell." },
  "savings-unread": { whose: "nobody", say: "I can't read what a trade would cost me right now, so I buy nothing. I can still sell." },
  "savings-coins": { whose: "nobody", say: "The coins that passed my other checks are too new or cost too much to trade. I keep looking." },
  "market-shut": { whose: "nobody", say: "The stock market is closed, so I have no fresh prices to buy by. I look again when it opens." },
  "prices-old": { whose: "nobody", say: "The prices I need are too old to buy by, so I wait for fresh ones." },
  "fetching-cash": { whose: "nobody", say: "My dollars are still in the vault. I'm getting them back, so this clears by itself." },
  "first-money-checked": { whose: "nobody", say: "Your first deposit is still being checked, so I buy nothing yet. Half an hour at most." },
  "no-coin-passed": { whose: "nobody", say: "I look at new coins, and none has passed my checks. I keep looking." },
  "looked-and-held": { whose: "nobody", say: "I looked and decided not to trade." },
  "checks-said-wait": { whose: "nobody", say: "I looked, and my own checks told me to wait." },
  undecided: { whose: "nobody", say: "I looked and would not decide, so I did nothing." },
  "nothing-to-do": { whose: "nobody", say: "I looked and found nothing to do." },
  "turned-back": { whose: "nobody", say: "I tried to trade and was turned back. No money moved." },
  "no-price": { whose: "nobody", say: "I tried to trade and got no good price, so nothing was sent." },
  "did-not-land": { whose: "nobody", say: "I tried to trade and it didn't go through. A small network fee may be gone." },
  "waiting-for-chain": { whose: "nobody", say: "I sent an order. The chain hasn't confirmed it yet." },
  "decided-not-sent": { whose: "nobody", say: "I decided to trade, but there is no record of an order yet." },
  traded: { whose: "nobody", say: "I traded in the last 24 hours." },
  "nothing-recorded": { whose: "nobody", say: "Nothing was recorded. Ask me." },
} as const satisfies Record<string, Reason>;

export type WhyCode = keyof typeof REASONS;
export const WHY_CODES = Object.keys(REASONS) as readonly WhyCode[];

export interface WhyQuiet {
  code: WhyCode;
  say: string;
  whose: Whose;
  /** When a state that still stands began. Null when no record says. */
  since: number | null;
  /** When the thing was said or happened, for a reason that is not a standing state. Never beside `since`. */
  at: number | null;
  /** What turned an order back, by its short internal name, for a screen that has words for it. Null when it is not one we know. */
  rule: string | null;
}

export function why(code: WhyCode, ownMachine: boolean, when: { since?: number | null; at?: number | null; rule?: string | null } = {}): WhyQuiet {
  const reason: Reason = REASONS[code];
  const here = ownMachine && reason.whose === "merrymen";
  return {
    code,
    say: (here && reason.here) || reason.say,
    whose: here ? "owner" : reason.whose,
    since: when.since ?? null,
    at: when.since ? null : (when.at ?? null),
    rule: when.rule ?? null,
  };
}
