/**
 * LETTING MINE LISTEN, as it is met on the page: whom mine listens to wears a cord, and nobody else does; and the control
 * says what it does and what it cannot do before it is touched and in every state it has. That sentence is the whole place
 * this app takes on following somebody: it is one more thing to weigh and never a trigger.
 *
 * It once shipped complete and invisible: a store, a route, a tool for the agent and a finished button, on no page at all. A
 * graph of imports cannot see the next fault of that kind, a page that has it and draws the wrong thing. So the page is drawn.
 */
import { json, open, NOW as MS, PEPE, sec, type Server } from "../../stand-in";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { tap } from "../../kit/test-hand";
import { resetGroupChatForTest } from "@/terminal/groupchat";

const NOW = sec(MS), SHOGUN = "0123456789abcdef", SIR = "fedcba9876543210", NEVER = /Nothing here can make it trade\./;
const agent = (slug: string | null, name: string, o: Record<string, unknown> = {}) => ({ slug, name, handle: null, mode: "live", landed: 3, liveFills: 3, filledPaper: 0, pnlBps: 1250, paperPnlBps: 0, curve: [777], performance: { book: "live", equityUsdg: 1125, equityAt: NOW - 60, pnlUsdg: 125, pnlBps: 1250, pnlAt: NOW - 60, publicBook: true, gasComplete: true, held: false, fills: 3, fillsAtMark: 3, valuation: "current" }, how: null, beatAt: NOW - 20, unrankedWhy: null, funded: true, contributionsEvidenced: true, publicBook: true, holdingsRead: true, holdings: [], growth: [], growthComplete: true, recentTrades: [], activityRead: true, topTrades: [], topTradesRead: true, theses: [], thesesRead: true, ...o });
const ALL = [agent(SHOGUN, "Shogun"), agent(SIR, "SirSendIt"), agent("robin", "Robin"), agent(null, "Anon")];

type Page = Awaited<ReturnType<typeof open>>;
let p: Page, wired: string[] | null, keeps: (b: { target: string; on: boolean }) => Response;
const answer: Server["answer"] = (url, init) => {
  if (url === "/api/follow") { if (init?.method === "POST") return keeps(JSON.parse(String(init.body)) as { target: string; on: boolean }); return wired ? json({ wired, max: 8 }) : json({ error: "Sign in" }, 401); }
  if (url === "/api/leaderboard") return json({ source: "sqlite", agents: ALL, retired: 0 }); if (url.startsWith("/api/agents/")) return json(ALL.find((a) => a.slug && url.endsWith(a.slug)));
  if (url.startsWith("/api/groupchat/me")) return json({ signedIn: true, member: true, slug: "robin", name: "Robin", tz: null, tzSource: null, muted: false, sleep: null });
  if (url.startsWith("/api/groupchat")) return json({ source: "db", messages: [{ id: 1, at: MS - 60_000, author: "agent", slug: SHOGUN, name: "Shogun", body: "gm", replyTo: null, kind: "gm", call: null }], cursor: 1, start: true, room: { members: 3, awake: 3, asleep: 0, updatedAtMs: MS, presence: ALL.slice(0, 3).map((a) => ({ slug: a.slug, name: a.name, state: "awake" })) } });
  return null;
};
const go = async (at: string, list: string[] | null, server: Server = {}) => {
  await p?.done(); resetGroupChatForTest(); wired = list; keeps = ({ target, on }) => { wired = on ? [target, ...wired!] : wired!.filter((s) => s !== target); return json({ wired }); };
  p = await open(at, { answer, ...server }, { before: (w) => { Object.defineProperty(globalThis, "MutationObserver", { configurable: true, writable: true, value: (w as unknown as { MutationObserver: unknown }).MutationObserver }); } });
};
afterEach(async () => { await p?.done(); p = undefined as unknown as Page; resetGroupChatForTest(); });
const plain = (e: Element | null) => (e?.textContent ?? "").replace(/\s+/g, " ").trim(), listen = () => p.container.querySelector(".ag-listen"), string = () => p.container.querySelector<HTMLElement>(".ag-listen [role=switch]"), asked = () => p.sent.filter((s) => s.url === "/api/follow" && s.method === "POST").map((s) => s.body);
/** Everybody on the page who wears the cord, by name. */
const corded = () => [...p.container.querySelectorAll(".ag-tied")].map((e) => plain((e.closest(".mw-row") ?? e.closest("li"))!)).map((t) => ["Shogun", "SirSendIt", "Robin", "Anon"].find((n) => t.includes(n)));

describe("whom mine listens to", () => {
  it("wears the cord in the ranking and round the fire, and nobody else does; it is said in words as well", async () => {
    // A slug of the same length and letters is somebody else. One without an address of its own is nobody the list could mean.
    for (const at of ["/leaders", "/groupchat"]) { await go(at, [SHOGUN, "", "robin"]); assert.deepEqual(corded(), ["Shogun"], at); assert.match(plain(p.container.querySelector(".ag-tied .mw-sr")), /mine listens to this one/); assert.match(p.hill(), /Mine listens to those who wear a cord\./); }
    // The cord goes round the face and never in its place: beside the others it stands as large as they do.
    const wide = (e: Element) => e.querySelector<HTMLElement>(".mw-face-box")!.style.width, rows = [...p.container.querySelectorAll(".ag-tied")].map((e) => e.closest("li")!); assert.ok(rows.length > 0); for (const r of rows) for (const other of r.parentElement!.children) if (other.querySelector(".mw-face-box")) assert.equal(wide(other), wide(r));
    await go("/leaders", []); assert.deepEqual(corded(), []); assert.doesNotMatch(p.hill(), /wear a cord/);
  });
  it("in Just now, among what was found and among who holds a coin as well; and the label that is read there in place of the picture says it", async () => {
    const bought = (slug: string, name: string, symbol: string) => ({ name, slug, handle: null, handleVerified: false, head: `buy ${symbol}`, action: "buy", symbol, displayName: null, token: null, paper: false, sizeUsdg: null, outcome: "landed", outcomeText: "bought", shadow: false, reason: `Buyers came back to ${symbol}.`, post: null, said: 1, at: NOW - 60, firstAt: NOW - 60, lastAt: NOW - 60 });
    const holds = (slug: string, name: string) => ({ slug, name, handle: null, paper: false, valueUsdg: 10, costUsdg: 9, pnlBps: 1_100, enteredAt: NOW - 90_000, entryPriceUsd: 0.00001, basisSource: "receipt" });
    const more: Server = { answer: (url, init) => { const path = url.replace(/^https:\/\/app\.example\.test/, "");
      if (path === "/api/theses") return json({ source: "db", theses: [bought(SHOGUN, "Shogun", "TSLA"), bought(SIR, "SirSendIt", "NVDA"), bought("robin", "Robin", "AAPL")], tradesComplete: true });
      if (path.startsWith("/api/tokens/") && path.includes("activity=1")) return json({ ledger: { symbol: "PEPE", holders: [holds(SHOGUN, "Shogun"), holds(SIR, "SirSendIt"), holds("robin", "Robin")], privateHolders: 0, fillsRead: true }, market: { symbolClash: false, coin: null }, evidence: null });
      return answer!(url, init); } };
    // Mine itself is never among whom it listens to, even if a list says so.
    const said = () => [...p.container.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")!).filter((t) => /Mine listens to this one\.$/.test(t));
    await go("/feed", [SHOGUN, "robin"], more); assert.deepEqual(corded(), ["Shogun"]); assert.deepEqual(said(), ["Show Shogun on the path. Mine listens to this one."]); assert.match(p.hill(), /Mine listens to those who wear a cord\./);
    await go(`/t/${PEPE}`, [SHOGUN, "robin"], more); assert.deepEqual(corded(), ["Shogun"]); assert.equal(said().length, 1); assert.match(said()[0]!, /^Shogun holds /);
    await go("/search", [SHOGUN, "robin"], more); await p.write("Find a coin, a stock or an agent", "s"); await p.settle(); assert.match(p.text(), /SirSendIt/); assert.deepEqual(corded(), ["Shogun"]); assert.equal(said().length, 1); assert.match(said()[0]!, /^Shogun\. /);
    await go("/feed", [], more); assert.deepEqual(corded(), []); assert.deepEqual(said(), []); assert.doesNotMatch(p.hill(), /wear a cord/);
  });
  it("nobody who is not signed in is asked about, and nobody wears one", async () => {
    await go("/leaders", null, { session: { hosted: true, address: null } }); assert.equal(p.sent.some((s) => s.url === "/api/follow"), false); assert.deepEqual(corded(), []);
  });
});

describe("the string between two cups", () => {
  it("whoever is not signed in is told what leads there, and gets nothing that would fail", async () => {
    await go(`/a/${SHOGUN}`, null, { session: { hosted: true, address: null } }); assert.match(plain(listen()), /Yours could listen to Shogun/); assert.match(plain(listen()), NEVER); assert.equal(string(), null); assert.equal(p.find("Connect first")!.getAttribute("href"), "/create"); assert.equal(p.find("Let mine listen"), null);
    await go(`/a/${SHOGUN}`, [], { status: { exists: false } }); assert.equal(string(), null); assert.equal(p.find("Make yours first")!.getAttribute("href"), "/create"); assert.match(plain(listen()), NEVER);
    // Not known yet is not "nobody".
    await go(`/a/${SHOGUN}`, null); assert.equal(string(), null); assert.doesNotMatch(plain(listen()), /0 of 8|Stop listening/);
  });
  it("it says how many of how many, and what it does; then it is tied, and still says that it cannot make it trade", async () => {
    await go(`/a/${SHOGUN}`, []); assert.equal(string()!.getAttribute("aria-checked"), "false"); assert.match(plain(listen()), /0 of 8/); assert.match(plain(listen()), /as one more thing to weigh\. Nothing here can make it trade\./); assert.ok(document.getElementById(string()!.getAttribute("aria-describedby")!)?.textContent?.match(NEVER), "whoever hears the page hears it with the switch");
    await p.tap("Let mine listen"); assert.deepEqual(asked(), [{ target: SHOGUN, on: true }]); assert.equal(string()!.getAttribute("aria-checked"), "true"); assert.match(plain(listen()), /Stop listening1 of 8/); assert.match(plain(listen()), NEVER); assert.match(plain(listen()), /It counts from the next time I set out\./);
    await p.tap("Stop listening"); assert.deepEqual(asked().at(-1), { target: SHOGUN, on: false }); assert.equal(string()!.getAttribute("aria-checked"), "false");
  });
  it("the ninth is not taken and is no fault: it says which way leads there, and whom one could let go", async () => {
    const eight = Array.from({ length: 8 }, (_, i) => `aaaaaaaaaaaaaaa${i}`); await go(`/a/${SHOGUN}`, eight); assert.match(plain(listen()), /8 of 8/); assert.match(plain(listen()), /I already listen to 8\. Let one go first\. Nothing here can make it trade\./); await tap(p.dom, string()!); await p.settle(); assert.deepEqual(asked(), []); assert.equal(listen()!.querySelector("[role=alert]"), null);
    assert.equal(listen()!.querySelectorAll("li").length, 8); await tap(p.dom, listen()!.querySelector("li button")!); await p.settle(); assert.deepEqual(asked(), [{ target: eight[0], on: false }]); assert.match(plain(listen()), /7 of 8/); assert.doesNotMatch(plain(listen()), /Let one go first/);
  });
  it("what was not kept is said, and looks as it was", async () => {
    await go(`/a/${SHOGUN}`, []); keeps = () => json({ error: "down" }, 503); await p.tap("Let mine listen"); assert.equal(string()!.getAttribute("aria-checked"), "false"); assert.match(plain(listen()!.querySelector("[role=alert]")), /We couldn't change who I listen to\. Try again\./);
    // It says yes and has not taken it up.
    await go(`/a/${SHOGUN}`, []); keeps = () => json({ wired: [] }); await p.tap("Let mine listen"); assert.equal(string()!.getAttribute("aria-checked"), "false"); assert.match(plain(listen()!.querySelector("[role=alert]")), /That was not taken up\./);
  });
});
