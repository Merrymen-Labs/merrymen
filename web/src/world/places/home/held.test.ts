/**
 * TRADING THAT IS HELD IS SAID WHERE EVERY OWNER LOOKS. When an agent's records cannot be put back after a server update,
 * the fleet holds it until somebody has looked. The bot told that to whoever had one that worked; everybody else read
 * "I've been quiet since", and the reason stood nowhere. The whole app is drawn (stand-in.ts).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { json, open, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { HOME } from "./words";

const home = sayOf(HOME), HELD = home("nHeld");
const bot = (o: Record<string, unknown>): Server => ({ answer: (url) => (url.startsWith("/api/telegram") ? json({ hasToken: false, enabled: true, connected: false, botUsername: null, ownerId: null, allowlist: [], linkCode: null, linkPending: false, botElsewhere: false, listening: null, tradingHeld: null, ...o }) : null) });
const read = async (server: Server) => { const p = await open("/home", server); try { await p.settle?.(); return p.text(); } finally { await p.done(); } };
const told = (text: string) => text.split(HELD).length - 1;

describe("an agent whose trading is held", () => {
  it("says so on Home to an owner without a bot", async () => { assert.equal(told(await read(bot({ tradingHeld: "ledger-restore" }))), 1); });
  it("and once, not twice, to one whose bot works", async () => { assert.equal(told(await read(bot({ hasToken: true, connected: true, botUsername: "robin_bot", ownerId: 7, tradingHeld: "ledger-restore", listening: { state: "held", lastOkAt: null, reason: "ledger-restore" } }))), 1); });
  it("and says nothing of the kind while it trades, or while Telegram could not be read", async () => { assert.equal(told(await read(bot({}))), 0); assert.equal(told(await read({ answer: (url) => (url.startsWith("/api/telegram") ? json({ error: "no" }, 503) : null) })), 0); });
});
