/**
 * WHAT THE LIVE TRADING SWITCH SAYS. The one control between an agent and its
 * owner's money, so its words are held here rather than read once in a review.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { liveHoldOf, liveTradingWords, realTradingHeld, type LiveHold } from "./live-trading-words";
import { liveBlockerText, type RefuseRule } from "@merrymen/core";

const HOLDS: readonly LiveHold[] = [null, "not-open", "orders-held", "sells-only"];
/** Every position the switch can be in: on and off, held in each way, practice on and off. */
const EVERY = [true, false].flatMap((on) => HOLDS.flatMap((hold) => [true, false].map((practises) => ({ on, hold, practises }))));

const all = (on: boolean, hold: LiveHold, practises = true) => {
  const w = liveTradingWords(on, hold, practises);
  return `${w.state} ${w.hint} ${w.beforeSave.lead} ${w.beforeSave.rest}`;
};

describe("the Live trading switch", () => {
  it("open, ON: real orders and real money, in as many words, before the save and after", () => {
    const w = liveTradingWords(true, null);
    assert.equal(w.state, "ON — real orders, real money, within your limits");
    assert.match(w.hint, /can place real orders on Robinhood Chain with the funds in its account/);
    assert.equal(w.beforeSave.lead, "This spends real money.");
    assert.match(w.beforeSave.rest, /^Once you save, your agent can open positions with the funds in its account/);
  });

  it("open, OFF: nothing real, and neither money nor a signature turns it on", () => {
    const w = liveTradingWords(false, null);
    assert.match(w.state, /^OFF — Paper mode: practising/);
    assert.match(w.hint, /Funding the account does NOT turn it on, and neither does re-signing your permission\.$/);
    // The chat's go-live card and live Trencher's button turn on the same setting.
    assert.doesNotMatch(w.hint, /only thing/);
  });

  it("HELD, ON: never claims real orders are being placed", () => {
    for (const hold of ["not-open", "orders-held"] as const) {
      for (const practises of [true, false]) {
        assert.doesNotMatch(all(true, hold, practises), /real orders, real money|places? real orders on|This spends real money/, hold);
      }
    }
    assert.match(liveTradingWords(true, "not-open").state, /Merrymen has not opened real trading for this agent yet/);
    assert.match(liveTradingWords(true, "not-open").hint, /places no real orders until it does/);
    assert.match(liveTradingWords(true, "orders-held").state, /Merrymen is holding this agent's orders back for now/);
    assert.match(liveTradingWords(true, "orders-held").hint, /places no orders at all until that is lifted/, "the pretend ones are held too");
  });

  it("SELLS ONLY, ON: its sales are real, and it says so before it says what is held", () => {
    const w = liveTradingWords(true, "sells-only");
    assert.match(w.state, /may only sell what it holds/);
    assert.match(w.hint, /^Its sales are real orders on Robinhood Chain\. It buys nothing until Merrymen opens buying for it\./);
    // Ticked over a saved OFF: saving can sell what it holds at once, so the full warning stands.
    assert.equal(w.beforeSave.lead, "This spends real money.");
  });

  it("HELD, ON: it is still consent, and the owner is told it will be acted on without asking again", () => {
    // The dangerous reading of "does nothing yet" is "harmless", and the day
    // the hold is lifted there is no second question.
    for (const hold of ["not-open", "orders-held", "sells-only"] as const) {
      const w = liveTradingWords(true, hold);
      assert.match(w.hint, /From then on it can (trade|buy) with the funds in its account, within your limits, without asking you again/, hold);
      assert.match(w.hint, /Turn this off if you do not want that\.$/, hold);
    }
    for (const hold of ["not-open", "orders-held"] as const) {
      const { beforeSave } = liveTradingWords(true, hold);
      assert.equal(beforeSave.lead, "This is permission to spend real money.");
      assert.match(beforeSave.rest, /From the day (it does|that is lifted), your agent can open positions with the funds in its account/, hold);
    }
  });

  it("HELD, OFF: lifting the hold turns nothing on for them", () => {
    assert.match(liveTradingWords(false, "not-open").hint, /opening it will not turn this on\.$/);
    assert.equal(liveTradingWords(false, "not-open").state, liveTradingWords(false, null).state);
    assert.match(liveTradingWords(false, "orders-held").hint, /Lifting the hold will not turn it on either\.$/);
  });

  it("says practising only of an agent that is", () => {
    // Off with practice off too, or with every order held back, it does neither.
    for (const { on, hold, practises } of EVERY) {
      const said = /practising|simulated/i.test(liveTradingWords(on, hold, practises).state);
      assert.equal(said, !on && practises && hold !== "orders-held", JSON.stringify({ on, hold, practises }));
    }
    assert.match(liveTradingWords(false, null, false).state, /places no orders at all$/);
    // And ON says what turning it off would do, which is not practice for everybody.
    assert.match(liveTradingWords(true, null, true).hint, /goes back to practising/);
    assert.match(liveTradingWords(true, null, false).hint, /turn this off and it places no orders at all/);
  });

  it("says who holds which limit, and never that a signature holds the day's", () => {
    assert.match(liveTradingWords(true, null).beforeSave.rest, /Your account contract refuses a bigger single buy; Merrymen's software counts the day\./);
    for (const { on, hold, practises } of EVERY) {
      assert.doesNotMatch(all(on, hold, practises), /will not exceed|signed caps|caps in the permission|in your signature/i);
    }
  });

  it("promises no date, anywhere", () => {
    for (const { on, hold, practises } of EVERY) assert.doesNotMatch(all(on, hold, practises), /\bsoon\b|shortly|this week|next week/i);
  });

  it("is held for Merrymen's own reasons and no other", () => {
    const rules: RefuseRule[] = ["not-armed", "dead-policy", "grant-too-wide", "no-executor", "live-not-enabled", "wrong-chain", "no-gas", "no-cash"];
    for (const r of [...rules, null, undefined, "some-future-rule"]) {
      assert.equal(liveHoldOf(r), null, String(r));
      assert.equal(realTradingHeld(r), false, String(r));
    }
    // The slugs are the ones core knows, not a spelling of them.
    const held = { "real-trading-not-open": "not-open", "rollout-hold": "orders-held", "sells-only": "sells-only" } as const satisfies Partial<Record<RefuseRule, LiveHold>>;
    for (const [rule, hold] of Object.entries(held)) {
      assert.equal(liveHoldOf(rule), hold);
      assert.match(liveBlockerText(rule as RefuseRule), /Merrymen/);
    }
    // Selling is real trading: the switch does open that much.
    assert.equal(realTradingHeld("real-trading-not-open"), true);
    assert.equal(realTradingHeld("rollout-hold"), true);
    assert.equal(realTradingHeld("sells-only"), false);
  });

  it("App hands Settings the worker's reason, from the answer the desk reads", () => {
    const app = readFileSync(new URL("../terminal/App.tsx", import.meta.url), "utf8");
    const at = app.indexOf("<Settings ");
    assert.ok(at > 0);
    assert.match(app.slice(at, app.indexOf("/>", at)), /\sliveBlocker=\{account\?\.status\.liveBlocker \?\? null\}/);
  });

  it("and Settings reads the hold from it, and the practice switch from what is saved", () => {
    const src = readFileSync(new URL("../world/logic/useSettingsForm.ts", import.meta.url), "utf8");
    assert.match(src, /const liveHold = liveHoldOf\(liveBlocker\);/);
    assert.match(src, /liveTradingWords\(liveTradingVal, liveHold, view\.values\.paperTradingEnabled \?\? d\.paperTradingEnabled\)/);
  });
});
