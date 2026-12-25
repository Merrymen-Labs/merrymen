/**
 * A WAY OF TRADING THAT DOES NOT RUN IS SAID TO, WHERE ITS OWNER LOOKS.
 *
 * A tester's funded agent, set to Even keel, bought nothing for a whole day. Nothing was broken: two ways of trading open
 * nothing new while their owner holds less than 100,000 $MERRYMEN, and the only word about it was one line in a log that had
 * long gone by. "I had to go to /api/circle to check that and that's not good for normies." So it is read from the count
 * itself and stands on Home and in the talk for as long as it is true. What is counted is both together, the owner's wallet
 * and the agent's account; a count that nobody could read is never a nought; and it never says that money is no help, for an
 * agent can get its own $MERRYMEN with dollars. The whole app is drawn (stand-in.ts).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { TierView } from "@/app/api/tier/route";
import { UNREADABLE_TIER } from "@/terminal/tier";
import { BOX, booked, FEED, GRANT, json, MIN, NOW, open, sec, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { HOMETALK } from "./talk/words";
import { HOME } from "./words";

type Page = Awaited<ReturnType<typeof open>>;
const home = sayOf(HOME), talk = sayOf(HOMETALK), WARNING = "Example worker warning, unrelated to energy.";
/** Read off the worker, not kept as a list in here. */
const LOCKED = [.../export const CIRCLE_STRATEGIES = \[([^\]]*)\]/.exec(readFileSync(new URL("../../../../../worker/src/strategies/registry.ts", import.meta.url), "utf8"))![1]!.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);
const LOW: TierView = { ...UNREADABLE_TIER, why: "ok", holderTokens: 60_000, agentTokens: 39_999, tokens: 99_999, bonusStrategies: false, agentAccount: BOX };
const server = (tier: TierView | Promise<Response>, o: { way?: string; status?: Record<string, unknown> } = {}): Server => ({
  status: o.status, feed: { agent: { ...FEED.agent, strategy: o.way ?? "even-keel" }, events: [{ id: 1, level: "warn", message: WARNING, created_at: booked(NOW - 2 * MIN) }] },
  answer: (url) => (url.startsWith("/api/tier") ? (tier instanceof Promise ? tier : json(tier)) : null),
});
/** Everything that stands in the way, with what is folded behind the first line. */
async function at(where: "/home" | "/agent", s: Server, look: (told: string[], p: Page) => void | Promise<void>) {
  const p = await open(where, s); try { const more = [...p.container.querySelectorAll<HTMLElement>(".home-notes button, .t-notes button")].find((b) => b.getAttribute("aria-expanded") === "false"); if (more) await p.tap(more.getAttribute("aria-label") ?? more.textContent!.trim());
    await look([...p.container.querySelectorAll(".home-notes > li, .t-notes > li")].map((l) => l.textContent!.replace(/\s+/g, " ").trim()), p); assert.deepEqual(p.asked(), [], "reading it changes nothing"); } finally { await p.done(); }
}
const BOTH = ["/home", "/agent"] as const, LOCK = home("nLock", { need: "100,000", have: "99,999" }), about = (told: string[]) => told.filter((t) => /\$MERRYMEN/.test(t)), doors = (p: Page) => [...p.container.querySelectorAll(".fhill a[href]")].map((a) => a.getAttribute("href"));

describe("a way of trading that is locked", () => {
  assert.ok(LOCKED.length >= 2);
  for (const way of LOCKED) for (const where of BOTH) it(`${way}, ${where === "/home" ? "Home" : "the talk"}: what it needs, what both hold together, and two ways on`, () => at(where, server(LOW, { way }), (told, p) => {
    assert.deepEqual(about(told).map((t) => t.startsWith(LOCK)), [true], told.join(" | ")); for (const to of ["/money#merrymen", "/settings#agent-settings"]) assert.ok(doors(p).includes(to), to);
    assert.doesNotMatch(p.hill(), /60,000|39,999|won't change it|closes what it holds|isn't running/); if (where === "/agent") assert.ok(!p.hill().includes(WARNING), "one line of a log does not stand beside what is true all the time");
  }));
  it("one more between the two of them, and it is gone; then the worker's own warning is read", async () => { for (const where of BOTH) await at(where, server({ ...LOW, agentTokens: 40_000, tokens: 100_000, bonusStrategies: true }), (told, p) => { assert.deepEqual(about(told), []); assert.ok(p.hill().includes(WARNING), p.hill()); }); });
  it("for a way that everybody may use there is nothing to say, however few there are", async () => { for (const where of BOTH) await at(where, server({ ...LOW, holderTokens: 0, agentTokens: 0, tokens: 0 }, { way: "steady-basket" }), (told) => assert.deepEqual(about(told), [])); });
  it("the worker counts at every look: when it says that nothing is limited, an older count of ours says nothing", async () => { for (const where of BOTH) await at(where, server(LOW, { status: { energy: { gated: true, level: "full", spent: false, resetsAt: sec(NOW) + 9 * 3600, reviews: null, entries: null, holderTokens: 100_000, agentTokens: 0, usdg: "unknown", estimateUsdg: null, at: sec(NOW) - 30 } } }), (told) => assert.deepEqual(about(told), [])); });
});

describe("See how", () => {
  it("leads to where it is said how many are missing, and where to send them so that they count", async () => {
    const p = await open("/home", server(LOW)); try {
      await p.tap(home("nLockHow")); assert.equal(p.at(), "/money#merrymen"); const said = p.hill(); assert.match(said, /100,000 \$MERRYMEN between your wallet and my account\. There are 99,999\. Still missing: 1\./); assert.match(said, /\$MERRYMEN only, on Robinhood Chain\./); assert.ok(said.replace(/\s/g, "").includes(BOX), said); assert.deepEqual(p.asked().filter((x) => x.method !== "PATCH"), [], "PATCH only asks how a linked wallet stands");
    } finally { await p.done(); }
  });
  it("on another network no address is shown: what is sent there would not count", async () => { const p = await open("/money#merrymen", server(LOW, { status: { grant: { ...GRANT, chainId: 46630 } } })); try { assert.match(p.hill(), /sent there would not count/); assert.ok(!p.hill().replace(/\s/g, "").includes(BOX)); } finally { await p.done(); } });
  it("whose way of trading needs none is not told that any are missing", async () => { const p = await open("/money#merrymen", server(LOW, { way: "steady-basket" })); try { assert.match(p.hill(), /99,999/); assert.doesNotMatch(p.hill(), /missing|What helps/); } finally { await p.done(); } });
});

describe("a count that is not there", () => {
  it("could not be read: that is our reading, and no number is given", () => at("/agent", server(UNREADABLE_TIER), (told, p) => { assert.deepEqual(about(told).map((t) => t.startsWith(talk("lockUnread"))), [true]); assert.match(talk("lockUnread"), /not your wallet/); assert.doesNotMatch(p.hill(), /hold 0|have 0|\b0 \$MERRYMEN/); }));
  it("only the sum is missing: what is needed, and that it could not be read", () => at("/agent", server({ ...LOW, tokens: null, holderTokens: null }), (told) => assert.deepEqual(about(told).map((t) => t.startsWith(talk("lockHaveUnread", { need: "100,000" }))), [true])));
  it("Home never makes a nought of it", async () => { for (const t of [UNREADABLE_TIER, { ...LOW, tokens: null }]) await at("/home", server(t), (told) => assert.deepEqual(about(told), [])); });
  it("nobody was signed in when it was counted: no proof of anything", async () => { for (const where of BOTH) await at(where, server({ ...UNREADABLE_TIER, why: "sign-in" }), (told) => assert.deepEqual(about(told), [])); });
  it("while it is still being counted, nothing is locked", async () => { for (const where of BOTH) { let answer!: (r: Response) => void; const p = await open(where, server(new Promise<Response>((r) => { answer = r; }))); try { assert.doesNotMatch(p.hill(), /\$MERRYMEN/); } finally { answer(json(LOW)); await p.done(); } } });
});

describe("what goes before it", () => {
  it("a permission that ended the trading stands first, the lock after it, and no line of a log beside them", () => at("/agent", server(LOW, { status: { mode: "idle", liveBlocker: "dead-policy" } }), (told, p) => { assert.ok(told[0]!.startsWith(home("old")), told.join(" | ")); assert.equal(told.findIndex((t) => t.startsWith(LOCK)), 1); assert.ok(!p.hill().includes(WARNING)); }));
  it("while the books are checked, neither the lock nor a signature is offered as the way out", async () => {
    for (const liveBlocker of [null, "dead-policy", "live-not-enabled"]) for (const where of BOTH) await at(where, server(LOW, { status: { mode: liveBlocker ? "idle" : "live", liveBlocker, recovery: { state: "history-only", tradingPaused: true, history: "available", memory: "unknown", checkedAt: sec(NOW) - 60, lastVerifiedHeartbeatAt: null } } }), (told, p) => {
      assert.ok(p.hill().includes(home("check")), p.hill()); assert.deepEqual(about(told), []); for (const key of ["renew", "signChain", "turnOn"] as const) assert.equal(p.find(home(key)), null, key); if (where === "/agent") assert.ok(!p.hill().includes(WARNING));
    });
  });
});
