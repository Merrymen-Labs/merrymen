/**
 * WHAT THE LIVE TRADING SWITCH SAYS, before it is turned and after.
 *
 * Its own module so the words are testable without rendering Settings, and
 * because the switch means two different things:
 *
 *   - normally it is the only thing between an agent and its owner's money, so
 *     ON has to say so as plainly as it can;
 *   - while Merrymen holds real trading back for the agent (the worker's `paper`
 *     admission level, `real-trading-not-open` on its row) nothing real happens
 *     whichever way it is set. "ON — real orders, real money" is then false, and
 *     an owner who believes it goes looking for the fault.
 *
 * THE HELD WORDS STILL SAY WHAT ON IS: consent, kept, and acted on the day
 * Merrymen opens real trading. An owner who ticks it while it does nothing must
 * not find out later that it had been the real thing all along.
 *
 * WHO HOLDS WHICH LIMIT IS SAID AS IT IS. The account contract refuses a single
 * buy past the per-trade limit; the daily total is counted by our software
 * (core wall.ts). "It will not exceed those caps" promised the owner's own
 * signature for both.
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

/** The rule on the agent's row while Merrymen has not opened real trading for it (core autonomy.ts). */
export function realTradingHeld(liveBlocker: string | null | undefined): boolean {
  return liveBlocker === "real-trading-not-open";
}

export function liveTradingWords(on: boolean, held: boolean): LiveTradingWords {
  const beforeSave = held
    ? {
        lead: "This is permission to spend real money.",
        rest:
          "Merrymen has not opened real trading for this agent yet, so nothing real happens when you save. From the day it does, " +
          "your agent can open positions with the funds in its account, up to the per-trade and daily limits you set. " +
          "You can switch back to Paper at any time.",
      }
    : {
        lead: "This spends real money.",
        rest:
          "Once you save, your agent can open positions with the funds in its account, up to the per-trade and daily limits you " +
          "set. Your account contract refuses a bigger single buy; Merrymen's software counts the day. You can switch back to " +
          "Paper at any time.",
      };
  if (!on) {
    return {
      state: "OFF — Paper mode: practising with simulated money at live prices",
      hint:
        "Nothing your agent does costs real money while this is off. Funding the account does NOT turn it on, and neither does " +
        "re-signing your permission: this switch is the only thing that does." +
        (held ? " Merrymen has not opened real trading for this agent yet either, and opening it will not turn this on." : ""),
      beforeSave,
    };
  }
  return held
    ? {
        state: "ON — but Merrymen has not opened real trading for this agent yet",
        hint:
          "Your agent places no real orders until it does. From then on it trades with the funds in its account, within your " +
          "limits, with nothing more for you to do. Turn this off if you do not want that.",
        beforeSave,
      }
    : {
        state: "ON — real orders, real money, within your limits",
        hint:
          "Your agent can place real orders on Robinhood Chain with the funds in its account. Turn this off and it goes back to " +
          "practising immediately — no signature needed either way.",
        beforeSave,
      };
}
