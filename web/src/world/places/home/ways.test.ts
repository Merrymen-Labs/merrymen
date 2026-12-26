/**
 * WHERE AN OWNER GETS TO FROM HOME, on a phone and on a wide window, counted on
 * the page as it is drawn. One press: the stop, the permission, the money, the
 * settings, every trade. Two: money in and out, the limits, the account and the
 * bot. None of them does anything by being opened, and somebody without an agent
 * is not shown a stop, a permission or trades that they don't have.
 */
import { NOW, open, sec, type Server } from "../../stand-in";
import assert from "node:assert/strict";
import { it } from "node:test";

type Page = Awaited<ReturnType<typeof open>>;
const at = async (href: string, server: Server, look: (p: Page) => void | Promise<void>, how: { wide?: boolean } = {}) => { const p = await open(href, server, how); try { await look(p); } finally { await p.done(); } };
const leads = (p: Page) => new Set([...p.container.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")!));
const all = (p: Page, ...hrefs: string[]) => { const there = leads(p); for (const h of hrefs) assert.ok(there.has(h), `${p.at()} leads to ${h}: ${[...there].join(" ")}`); };
const none = (p: Page, ...hrefs: string[]) => { const there = leads(p); for (const h of hrefs) assert.ok(!there.has(h), `${p.at()} does not lead to ${h}`); };
const HELD = { recovery: { state: "history-only", tradingPaused: true, history: "available", memory: "unknown", checkedAt: sec(NOW) - 60, lastVerifiedHeartbeatAt: null } };
const NOBODY: Server = { session: { hosted: true, address: null }, feed: { tenant: null, agent: null }, status: { exists: false } };

it("an owner is one press from the stop, the permission, the money, the settings and the trades, and nothing happens on the way", async () => {
  for (const wide of [false, true]) await at("/home", {}, (p) => {
    assert.ok(p.find("Stop Robin"), "the rope hangs on every page"); all(p, "/grant", "/money", "/settings", "/home#trades"); assert.deepEqual(p.asked(), []);
  }, { wide });
  await at("/home", {}, async (p) => {
    await p.go("/money"); all(p, "/deposit", "/withdraw", "/limits", "/you"); assert.ok(p.find("Stop Robin"));
    await p.go("/settings"); assert.ok(p.find(/Telegram/), p.text()); assert.ok(p.find("Stop Robin"));
    assert.deepEqual(p.asked(), [], "whoever only looks round changes nothing");
  });
});

it("while the books are checked the same ways are open, and what it is worth is the last that was recorded", () => at("/home", { status: HELD }, async (p) => {
  assert.ok(p.find("Stop Robin")); all(p, "/grant", "/money", "/settings"); assert.match(p.text(), /last recorded/); assert.doesNotMatch(p.hill(), /more than you put in|less than you put in|P&L|profit|return/i);
  await p.go("/money"); all(p, "/withdraw"); assert.deepEqual(p.asked(), []);
}));

it("somebody without an agent is shown the way to one, and no stop, no permission and no trades of theirs", async () => {
  for (const [who, server] of [["nobody signed in", NOBODY], ["signed in, nobody made yet", { status: { exists: false }, feed: { agent: null } }]] as [string, Server][])
    await at("/home", server, (p) => { all(p, "/create"); none(p, "/grant", "/home#trades", "/limits"); assert.equal(p.find(/^Stop/), null, who); assert.deepEqual(p.asked(), []); });
});

it("numbers that have not come yet take no way from an owner", () => at("/home", { feed: null }, (p) => { assert.ok(p.find("Stop Robin") ?? p.find(/^Stop/)); all(p, "/grant", "/money", "/settings"); }));
