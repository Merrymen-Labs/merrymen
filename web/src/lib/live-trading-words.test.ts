/**
 * WHAT THE LIVE TRADING SWITCH SAYS. The one control between an agent and its
 * owner's money, so its words are held here rather than read once in a review.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { liveTradingWords, realTradingHeld } from "./live-trading-words";
import { liveBlockerText, type RefuseRule } from "@merrymen/core";

const all = (on: boolean, held: boolean) => {
  const w = liveTradingWords(on, held);
  return `${w.state} ${w.hint} ${w.beforeSave.lead} ${w.beforeSave.rest}`;
};

describe("the Live trading switch", () => {
  it("open, ON: real orders and real money, in as many words, before the save and after", () => {
    const w = liveTradingWords(true, false);
    assert.equal(w.state, "ON — real orders, real money, within your limits");
    assert.match(w.hint, /can place real orders on Robinhood Chain with the funds in its account/);
    assert.equal(w.beforeSave.lead, "This spends real money.");
    assert.match(w.beforeSave.rest, /^Once you save, your agent can open positions with the funds in its account/);
  });

  it("open, OFF: nothing real, and this switch is the only thing that changes that", () => {
    const w = liveTradingWords(false, false);
    assert.match(w.state, /^OFF — Paper mode/);
    assert.match(w.hint, /this switch is the only thing that does\.$/);
  });

  it("HELD, ON: never claims real orders are being placed", () => {
    const w = liveTradingWords(true, true);
    assert.match(w.state, /Merrymen has not opened real trading for this agent yet/);
    assert.match(w.hint, /places no real orders until it does/);
    assert.doesNotMatch(all(true, true), /real orders, real money|places? real orders on|This spends real money/);
  });

  it("HELD, ON: it is still consent, and the owner is told it will be acted on without asking again", () => {
    // The dangerous reading of "does nothing yet" is "harmless", and the day
    // real trading opens there is no second question.
    const w = liveTradingWords(true, true);
    assert.match(w.hint, /From then on it trades with the funds in its account, within your limits, with nothing more for you to do/);
    assert.match(w.hint, /Turn this off if you do not want that\.$/);
    assert.equal(w.beforeSave.lead, "This is permission to spend real money.");
    assert.match(w.beforeSave.rest, /From the day it does, your agent can open positions with the funds in its account/);
  });

  it("HELD, OFF: opening real trading turns nothing on for them", () => {
    assert.match(liveTradingWords(false, true).hint, /opening it will not turn this on\.$/);
    assert.equal(liveTradingWords(false, true).state, liveTradingWords(false, false).state);
  });

  it("says who holds which limit, and never that a signature holds the day's", () => {
    assert.match(liveTradingWords(true, false).beforeSave.rest, /Your account contract refuses a bigger single buy; Merrymen's software counts the day\./);
    for (const on of [true, false]) for (const held of [true, false]) {
      assert.doesNotMatch(all(on, held), /will not exceed|signed caps|caps in the permission|in your signature/i);
    }
  });

  it("promises no date, anywhere", () => {
    for (const on of [true, false]) for (const held of [true, false]) assert.doesNotMatch(all(on, held), /\bsoon\b|shortly|this week|next week/i);
  });

  it("is held for Merrymen's own reason and no other", () => {
    const rules: RefuseRule[] = ["not-armed", "dead-policy", "grant-too-wide", "no-executor", "live-not-enabled", "wrong-chain", "no-gas", "no-cash"];
    for (const r of rules) assert.equal(realTradingHeld(r), false, r);
    assert.equal(realTradingHeld(null), false);
    assert.equal(realTradingHeld(undefined), false);
    assert.equal(realTradingHeld("real-trading-not-open"), true);
    // The slug is the one core knows, not a spelling of it.
    assert.match(liveBlockerText("real-trading-not-open"), /open real trading/);
  });

  it("App hands Settings the worker's reason, from the answer the desk reads", () => {
    const app = readFileSync(new URL("../terminal/App.tsx", import.meta.url), "utf8");
    const at = app.indexOf("<Settings ");
    assert.ok(at > 0);
    assert.match(app.slice(at, app.indexOf("/>", at)), /\sliveBlocker=\{account\?\.status\.liveBlocker \?\? null\}/);
  });
});
