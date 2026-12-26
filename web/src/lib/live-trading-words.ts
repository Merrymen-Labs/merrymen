/**
 * WHAT THE LIVE TRADING SWITCH SAYS, before it is turned and after.
 *
 * Its own module so the words are testable without rendering Settings, and
 * because the switch means more than one thing:
 *
 *   - normally it stands between an agent and its owner's money, so ON has to say
 *     so as plainly as it can;
 *   - while Merrymen itself holds the agent back ([LiveHold], from the rule on its
 *     row) ON may do nothing yet, or only half of what it says. "ON — real
 *     orders, real money" is then false, and an owner who believes it goes
 *     looking for the fault.
 *
 * THE HELD WORDS STILL SAY WHAT ON IS: consent, kept, and acted on the day
 * Merrymen lifts the hold. An owner who ticks it while it does nothing must not
 * find out later that it had been the real thing all along.
 *
 * WHO HOLDS WHICH LIMIT IS SAID AS IT IS. The account contract refuses a single
 * buy past the per-trade limit; the daily total is counted by our software
 * (core wall.ts). "It will not exceed those caps" promised the owner's own
 * signature for both.
 *
 * AND WHAT OFF DOES DEPENDS ON THE PRACTICE SWITCH. With that one off too, an
 * agent whose Live trading is off is not practising: it places no orders at all.
 *
 * THE ANDROID APP COPIES THESE WORD FOR WORD (ui/SettingsDraft.kt) and its
 * WebMirrorTest reads this file: change a sentence there too.
 */
export interface LiveTradingWords {
  /** Beside the checkbox. */
  state: string;
  /** Under it. */
  hint: string;
  /** Ticked over a saved OFF and not saved yet: the last moment it helps. */
  beforeSave: { lead: string; rest: string };
}

/**
 * What Merrymen itself holds back for an agent, or null when nothing:
 *
 *   not-open      real trading was never opened for it; it may practise
 *   orders-held   every order is held back, the pretend ones too
 *   sells-only    it sells for real what it holds, and buys nothing
 */
export type LiveHold = "not-open" | "orders-held" | "sells-only" | null;

/** From the rule on the agent's row (core autonomy.ts). Every other rule is the owner's to act on, or a fault, and no hold. */
export function liveHoldOf(liveBlocker: string | null | undefined): LiveHold {
  switch (liveBlocker) {
    case "real-trading-not-open":
      return "not-open";
    case "rollout-hold":
      return "orders-held";
    case "sells-only":
      return "sells-only";
    default:
      return null;
  }
}

/** Does the Live trading switch open nothing at all right now, whichever way it is set? */
export function realTradingHeld(liveBlocker: string | null | undefined): boolean {
  const hold = liveHoldOf(liveBlocker);
  return hold === "not-open" || hold === "orders-held";
}

/**
 * `practises`: the owner's `paperTradingEnabled`, which decides what the agent
 * does while Live is off. Every sentence is written out whole, not put together
 * from parts: the Android mirror test reads them from here.
 */
export function liveTradingWords(on: boolean, hold: LiveHold, practises = true): LiveTradingWords {
  const beforeSave =
    hold === "not-open"
      ? {
          lead: "This is permission to spend real money.",
          rest: "Merrymen has not opened real trading for this agent yet, so nothing real happens when you save. From the day it does, your agent can open positions with the funds in its account, up to the per-trade and daily limits you set. You can turn this off again at any time.",
        }
      : hold === "orders-held"
        ? {
            lead: "This is permission to spend real money.",
            rest: "Merrymen is holding this agent's orders back for now, so nothing happens when you save. From the day that is lifted, your agent can open positions with the funds in its account, up to the per-trade and daily limits you set. You can turn this off again at any time.",
          }
        : {
            lead: "This spends real money.",
            rest: "Once you save, your agent can open positions with the funds in its account, up to the per-trade and daily limits you set. Your account contract refuses a bigger single buy; Merrymen's software counts the day. You can turn this off again at any time.",
          };
  if (!on) {
    // NOT "this switch is the only thing that does": the chat's go-live card and
    // live Trencher's own button turn the same setting on.
    const hint = "Nothing your agent does costs real money while this is off. Funding the account does NOT turn it on, and neither does re-signing your permission.";
    if (hold === "orders-held") {
      return {
        state: "OFF — and for now Merrymen is holding this agent's orders back, the pretend ones too",
        hint: hint + " Lifting the hold will not turn it on either.",
        beforeSave,
      };
    }
    return {
      state: practises
        ? "OFF — Paper mode: practising with simulated money at live prices"
        : "OFF — and practice is off too, so your agent places no orders at all",
      hint: hold === "not-open" ? hint + " Merrymen has not opened real trading for this agent yet either, and opening it will not turn this on." : hint,
      beforeSave,
    };
  }
  switch (hold) {
    case "not-open":
      return {
        state: "ON — but Merrymen has not opened real trading for this agent yet",
        hint: "Your agent places no real orders until it does. From then on it can trade with the funds in its account, within your limits, without asking you again. Turn this off if you do not want that.",
        beforeSave,
      };
    case "orders-held":
      return {
        state: "ON — but Merrymen is holding this agent's orders back for now",
        hint: "Your agent places no orders at all until that is lifted. From then on it can trade with the funds in its account, within your limits, without asking you again. Turn this off if you do not want that.",
        beforeSave,
      };
    case "sells-only":
      return {
        state: "ON — but for now your agent may only sell what it holds",
        hint: "Its sales are real orders on Robinhood Chain. It buys nothing until Merrymen opens buying for it. From then on it can buy with the funds in its account, within your limits, without asking you again. Turn this off if you do not want that.",
        beforeSave,
      };
    default:
      return {
        state: "ON — real orders, real money, within your limits",
        hint: practises
          ? "Your agent can place real orders on Robinhood Chain with the funds in its account. Turn this off and it goes back to practising immediately — no signature needed either way."
          : "Your agent can place real orders on Robinhood Chain with the funds in its account. Practice is off, so turn this off and it places no orders at all — no signature needed either way.",
        beforeSave,
      };
  }
}
