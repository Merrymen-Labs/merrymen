/** A place the chat offers has what was asked for on it, and no sentence of a card names a page or a switch that is gone. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CHAT_COMMANDS, commandFor, type CommandArg } from "@/lib/chat-commands";
import { MONEY } from "../places/money/words";
import { BOX, open } from "../stand-in";
import { LEADS, leadsTo, SAYS, saysOf } from "./command-words";

const ARGS: Record<string, CommandArg> = { symbol: "PEPE", query: "pepe", usdgAmount: 5, buyPerTickUsdg: 5, level: "careful", basketSymbols: "NVDA,AAPL", slippageBps: 100, agentName: "Robin", strategy: "strategist", changes: "take profit 25%" };

test("the registry still says each of these words once, and here none of them is left", () => {
  for (const [id, [was, is]] of Object.entries(SAYS)) {
    const cmd = commandFor(id); assert.ok(cmd, id); assert.equal(cmd.say(ARGS).split(was).length, 2, `${id}: "${was}"`);
    assert.ok(saysOf(cmd, ARGS).includes(is) && !saysOf(cmd, ARGS).includes(was), id);
  }
  for (const [id, to] of Object.entries(LEADS)) { const cmd = commandFor(id); assert.ok(cmd?.to && !cmd.toFor && cmd.to !== to, `${id} still leads elsewhere there`); assert.equal(leadsTo(cmd, {}), to); }
});

test("whatever a card says, it names nothing that is gone", () => {
  for (const cmd of CHAT_COMMANDS) assert.doesNotMatch(saysOf(cmd, ARGS), /wallet (page|screen)|withdraw screen|live trading|dashboard|\bdesk\b|\bboard\b|explore|portfolio/i, cmd.id);
});

test("my address: all of it stands there, beside what may be sent to it, and it can be copied", async () => {
  const p = await open(leadsTo(commandFor("show-address")!, {}));
  try { assert.ok(p.text().includes(BOX), p.text()); assert.ok(p.find(MONEY.copyAddress)); assert.ok(p.text().includes(MONEY.usdgHere)); } finally { await p.done(); }
});
test("my key: the page that says what opens the account, and which one", async () => {
  const p = await open(leadsTo(commandFor("reveal-key")!, {}));
  try { assert.ok(p.text().includes(MONEY.kOpens), p.text()); assert.equal(p.at(), "/you#keys"); } finally { await p.done(); }
});
