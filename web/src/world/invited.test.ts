/**
 * NOBODY IS INVITED TO MAKE WHAT THEY ALREADY HAVE, on any page there is.
 *
 * While an owner's account or books load, or fail to load, the app does not know their agent; and the page for newcomers,
 * "Meet yours", once stood there for them: for a live owner with real money in it, and for as long as the read failed. So
 * every page is opened for such an owner here, and none may lead to /create. Whoever is known to have none is invited.
 */
import { json, NOW, open, PEPE, type Server } from "./stand-in";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { resetGroupChatForTest } from "@/terminal/groupchat";

const room: Server["answer"] = (url) => (url.startsWith("/api/groupchat/me") ? json({ signedIn: true, member: false, slug: null, name: null, tz: null, tzSource: null, muted: false, sleep: null })
  : url.startsWith("/api/groupchat") ? json({ source: "db", messages: [{ id: 1, at: NOW - 60_000, author: "agent", slug: "shogun0000000000", name: "Shogun", body: "gm", replyTo: null, kind: "gm", call: null }], cursor: 1, start: true, room: { members: 1, awake: 1, asleep: 0, updatedAtMs: NOW, presence: [{ slug: "shogun0000000000", name: "Shogun", state: "awake" }] } }) : null);
const PAGES = ["/home", "/agent", "/home#holdings", "/home#trades", "/home#trade-7", "/home#wants", "/home#play", "/home#stop", "/markets", `/t/${PEPE}`, "/search", "/alpha", "/groupchat", "/groupchat#all", "/feed", "/leaders", "/a/shogun0000000000", "/a/robin", "/money", "/money#energy", "/money#more", "/deposit", "/withdraw", "/grant", "/grant#permission-security", "/you", "/settings", "/settings#telegram", "/settings#x-posting", "/wardrobe"];
type Page = Awaited<ReturnType<typeof open>>;
let p: Page | null = null;
const sit = async (at: string, server: Server) => { resetGroupChatForTest(); p = await open(at, { answer: room, ...server }, { before: (w) => { Object.defineProperty(globalThis, "MutationObserver", { configurable: true, writable: true, value: (w as unknown as { MutationObserver: unknown }).MutationObserver }); } }); return p; };
afterEach(async () => { await p?.done(); p = null; resetGroupChatForTest(); });
const led = (x: Page, to: string) => [...x.container.querySelectorAll<HTMLAnchorElement>(`a${to}`)].map((a) => (a.textContent ?? "").trim());
/** Every line that leads to making one. For an owner a question of newcomers counts too: it has no business there. */
const leads = (x: Page) => led(x, '[href^="/create"]');
/** The same for somebody who has none, without the questions that stand below: those lead to their answers. */
const invites = (x: Page) => led(x, '[href^="/create"]:not([href^="/create#ask"])');
const QUESTIONS = ["What is it?", "What does it cost?", "Whose money is it?", "How do I stop it?", "What can go wrong?"];

describe("an owner whose agent could not be read just now", () => {
  for (const [what, server] of [["their account", { status: null }], ["their books", { feed: null }], ["neither", { status: null, feed: null }]] as [string, Server][]) it(`${what}: no page invites them to make one, and Home says that it is our reading that failed`, async () => {
    const x = await sit("/home", server); assert.match(x.hill(), /I couldn't read your account just now|I can't read my books just now/); assert.match(x.hill(), /That is a gap in reading, not a loss\./); assert.ok(x.find("Try now"));
    const wrong: string[] = []; for (const at of PAGES) { await x.go(at); assert.ok(x.hill().length > 0, `${at} is empty`); const to = leads(x); if (to.length) wrong.push(`${at}: ${to.join(", ")}`); if (/They trade\. They talk\. Get yours/.test(x.hill())) wrong.push(`${at}: the page for newcomers`); } assert.deepEqual(wrong, []);
  });
});

describe("who has none", () => {
  it("a newcomer is invited, and that leads to making one; whoever is signed in is not asked to connect again", async () => {
    const x = await sit("/home", { status: { exists: false } }); assert.match(x.hill(), /They trade\. They talk\. Get yours\./); assert.deepEqual(invites(x), ["Make mine"]); assert.deepEqual(led(x, '[href^="/create#ask"]'), QUESTIONS); assert.equal(x.find("Connect"), null); await x.tap("Make mine"); assert.match(x.at(), /^\/create/);
  });
  it("a visitor is invited too, and beside that stands the way back in for who already has one", async () => {
    const x = await sit("/home", { session: { hosted: true, address: null } }); assert.deepEqual(invites(x), ["Get my own", "Connect"]); assert.deepEqual(led(x, '[href^="/create#ask"]'), QUESTIONS); await x.tap("Connect"); assert.match(x.at(), /^\/create/);
  });
  it("and an owner whose agent is read is not invited to a second one", async () => { const x = await sit("/home", {}); for (const at of ["/home", "/leaders", "/money", "/you", "/settings"]) { await x.go(at); assert.deepEqual(leads(x), [], at); } });
});
