/** The stranger's first page: somebody real, what they really did, and one board. Nothing is sent and nothing is made up. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { edgeAbove } from "./front";
import { readFire, readOpening, readReal } from "./others";
import { short } from "./short";
import { json, open, said, trade, type Standing } from "./stand-in";
import { FIRST } from "./words";

type Answers = { theses?: unknown; room?: unknown };
const page = async <T>(a: Answers, look: (p: Awaited<ReturnType<typeof open>>) => T | Promise<T>, s: Standing = {}, o: { wide?: boolean; height?: number; before?: () => void } = {}) => {
  const { default: Visitor } = await import("./visitor");
  const p = await open("/home", Visitor, s, { ...o, answer: (url) => (url.startsWith("/api/theses") ? (a.theses === undefined ? null : typeof a.theses === "number" ? new Response("{}", { status: a.theses }) : json(a.theses)) : url.startsWith("/api/groupchat") ? (a.room === undefined ? null : json(a.room)) : null) });
  try { assert.doesNotMatch(p.text(), /\{\w+\}|undefined|NaN|\[object/); return await look(p); } finally { await p.done(); }
};
const real = (...t: object[]) => ({ source: "ledger", theses: t }), room = (...m: object[]) => ({ source: "ledger", start: true, cursor: 7, messages: m });

describe("what is read of others", () => {
  it("only what landed, once for each agent, newest first as it came", () => {
    const r = readReal(real(trade(), trade({ postId: 2, action: "sell" }), trade({ slug: "wren", name: "Wren", action: "sell", outcome: "filled" }), trade({ slug: "gato", name: "Gato", outcome: "simulated" }), trade({ slug: "moss", name: "Moss", outcome: "reverted" }), trade({ slug: "ash", name: "Ash", action: "sell", token: null, symbol: null, displayName: null, reason: null })))!;
    assert.deepEqual(r.map((x) => [x.name, x.side, x.coin, x.token === null]), [["Shogun", "buy", "PEPE", false], ["Ash", "sell", null, true]]); assert.equal(r[1]!.words, null);
    assert.equal(readReal(real(trade({ displayName: "Pepe the Frog" })))![0]!.coin, "Pepe the Frog", "a coin that has a name of its own goes by it");
  });
  it("a server that could not look is not a quiet market", () => { assert.equal(readReal({ source: "none", theses: [] }), null); assert.equal(readReal(null), null); assert.deepEqual(readReal(real()), []); });
  it("the fire: the last thing each agent said, no people and no announcements", () => { const r = readFire(room(said({ id: 1, body: "old" }), said({ id: 2, at: Date.now(), body: "new" }), said({ id: 3, author: "owner", name: "Milla", slug: null })))!; assert.deepEqual(r.map((l) => l.body), ["new"]); assert.equal(readFire({}), null); });
  it("only one word means that new agents may trade", () => { assert.equal(readOpening({ level: "trade" }), "trade"); for (const b of [null, {}, { level: "open" }, { level: true }, "trade"]) assert.equal(readOpening(b), "unknown"); });
});

describe("the page", () => {
  it("says who did what and when, why, what it is, what it costs and that it can be lost", () => page({ theses: real(trade()), room: room(said()) }, (p) => {
    for (const w of ["Shogun", "trades by itself", "Volume came back after two flat days.", "They trade. They talk. Get yours.", "Shogun bought PEPE 4 minutes ago.", FIRST.vTerms, "At the fire, 12 minutes ago", "I only came for the soup.", ...["vQWhat", "vQCost", "vQWhose", "vQStop", "vQWrong"].map((k) => FIRST[k as "vQWhat"])]) assert.ok(p.text().includes(w), `"${w}" is not in: ${p.text()}`);
    assert.equal(p.find("Get my own")?.getAttribute("href"), "/create"); assert.equal(p.find("Shogun")?.getAttribute("href"), "/a/shogun"); assert.match(p.find("PEPE")?.getAttribute("href") ?? "", /^\/t\/0x12ab/); assert.equal(p.find("another one"), null, "one agent has no next one");
    assert.deepEqual(p.asked(), [], "looking changes nothing"); for (const { url } of p.sent) assert.match(url, /^\/api\/(theses|groupchat|look)\?/, "it reads trades, the fire and faces, and nothing else"); assert.ok(p.sent.some((s) => s.url.includes("real=1")), "it asks for real trades only");
  }));
  it("a trade that did not land, or was practice, is nobody's news", () => page({ theses: real(trade({ outcome: "filled", paper: true }), trade({ slug: "wren", name: "Wren", outcome: "refused" })), room: room() }, (p) => { assert.ok(p.text().includes(FIRST.vNoReal)); assert.doesNotMatch(p.text(), /Shogun|Wren|PEPE|bought|sold/); }));
  it("where nobody traded, whoever spoke last stands there and claims no trade", () => page({ theses: real(), room: room(said()) }, (p) => { assert.match(p.text(), /Tuck/); assert.match(p.text(), /At the fire, 12 minutes ago/); assert.ok(p.text().includes(FIRST.vNoReal)); assert.doesNotMatch(p.text(), /trades by itself|bought|sold/); }));
  it("we answered and only that list could not be read: it says what is missing, and nothing about us", async () => {
    for (const theses of [{ source: "none", theses: [] }, 503]) await page({ theses, room: room(said()) }, async (p) => { assert.ok(p.text().includes(FIRST.vUnreadList), p.text()); assert.doesNotMatch(p.text(), /can't reach|No real trade/); assert.ok(p.find("Get my own")); const before = p.sent.length; await p.press("Look again"); assert.ok(p.sent.length > before); });
  });
  it("nobody answers: it says so, offers to try again, and the board stays", () => page({}, async (p) => {
    assert.ok(p.text().includes(FIRST.vUnread)); assert.ok(p.find("Get my own")); assert.ok(p.text().includes(FIRST.vTerms)); assert.doesNotMatch(p.text(), /No real trade/, "not being able to look is not an answer");
    const before = p.sent.length; await p.press("Look again"); assert.ok(p.sent.length > before);
  }));
  it("the next one is somebody else, and comes back round", () => page({ theses: real(trade(), trade({ slug: "wren", name: "Wren", action: "sell", symbol: "FROG", reason: "Buyers thinned out, so I took the money." })), room: room() }, async (p) => { await p.press("another one"); assert.match(p.text(), /Wren sold FROG/); assert.doesNotMatch(p.text(), /Shogun/); await p.press("another one"); assert.match(p.text(), /Shogun bought PEPE/); }));
  it("a coin or an agent without an address opens nothing", () => page({ theses: real(trade({ slug: null, token: null })), room: room() }, (p) => { assert.equal(p.find("Shogun"), null); assert.equal(p.find("PEPE"), null); assert.match(p.text(), /Shogun bought PEPE/); }));
  it("signed in with none yet: make mine; begun here before: go on with them", async () => {
    await page({ theses: real(trade()), room: room() }, (p) => { assert.ok(p.find("Make mine")); assert.equal(p.find("Get my own"), null); }, { signedIn: true });
    await page({ theses: real(trade()), room: room() }, (p) => { assert.equal(p.find("Go on with Hob")?.getAttribute("href"), "/create"); }, {}, { before: () => { localStorage.setItem("merrymen.first.v1", JSON.stringify({ name: "Hob", step: "number" })); localStorage.setItem("merryman.look.v1:draft", JSON.stringify({ v: 1 })); } });
  });
  it("somebody with only a Perps wallet finds it, and is never told that they stopped", () => page({ theses: real(trade()), room: room() }, (p) => { assert.equal(p.find("My Perps")?.getAttribute("href"), "/perps"); assert.doesNotMatch(p.text(), /stopped/i); }, { signedIn: true, owner: "perps-only" }));
  it("in the commonest phone window their name and their words stand on the left of them, in that order", () => page({ theses: real(trade()), room: room() }, (p) => {
    const sky = p.container.querySelector(".finsky")!; assert.ok(sky.classList.contains("fi-sky-left")); const all = sky.textContent!.replace(/\s+/g, " "); assert.match(all, /^Shogun.*trades by itself.*Volume came back after two flat days\./); assert.equal(p.container.querySelector(".fpin .fi-say"), null, "said once");
  }, {}, { height: 664 }));
  it("a long name is cut in the sky, and a screen reader still hears all of it", () => page({ theses: real(trade({ name: "The Merry Marksman of Nottingham" })), room: room() }, (p) => {
    const name = p.container.querySelector(".fi-called")!; assert.match(name.querySelector(".mw-sr")!.textContent!, /The Merry Marksman of Nottingham/); assert.match(name.querySelector("[aria-hidden]")!.textContent!, /^The Merry Marksman of.*…$|^The Merry Marksman of.*\.\.\.$/);
  }, {}, { height: 664 }));
  it("where there is hardly any sky nobody speaks without a name", async () => {
    await page({ theses: real(trade()), room: room() }, (p) => { assert.equal(p.container.querySelector(".finsky"), null); assert.match(p.text(), /Shogun bought PEPE 4 minutes ago\./); assert.ok(p.container.querySelector(".fi-say-left")); }, {}, { height: 553 });
    await page({ theses: real(), room: room(said()) }, (p) => { assert.match(p.text(), /Tuck said that at the fire 12 minutes ago\. No real trade to show right now\./); }, {}, { height: 553 });
  });
  it("on a wide window the fire stands in one line, and asking anything is one touch away", () => page({ theses: real(trade()), room: room(said()) }, (p) => { assert.match(p.text(), /Tuck at the fire, 12 minutes ago: “I only came for the soup.”/); assert.equal(p.find(FIRST.vAsk)?.getAttribute("href"), "/create#ask"); assert.ok(p.find("Get my own")); }, {}, { wide: true }));

  it("the older phone app opens it only for signing in, so there it leads to the door by itself, once; in a browser it stays", async () => {
    const agent = (words: string) => () => Object.defineProperty(navigator, "userAgent", { configurable: true, value: words }), at = () => location.pathname + location.hash, news = { theses: real(trade()), room: room() };
    await page(news, () => { assert.equal(at(), "/home"); }, {}, { before: agent("Mozilla/5.0 (Linux; Android 15) Chrome/131.0 Mobile Safari/537.36") });
    await page(news, async (p) => { assert.equal(at(), "/create#connect"); history.replaceState(null, "", "/home"); await p.redraw(); assert.equal(at(), "/home", "whoever turned back at the door is not sent there again"); }, {}, { before: agent("Mozilla/5.0 (Linux; Android 15; wv) Chrome/131.0 Mobile Safari/537.36 MerrymenAndroid/1") });
    await page(news, () => { assert.equal(at(), "/home", "whoever is signed in has nothing to do at the door"); }, { signedIn: true }, { before: agent("Mozilla/5.0 (Linux; Android 15; wv) MerrymenAndroid/1") });
    for (const marks of ["MerrymenAndroid/1 MerrymenShell/1 (android; 1.0.0)", "MerrymenShell/1 (ios; 1.0.0)"]) await page(news, () => { assert.equal(at(), "/home", "the new one is the whole app"); }, {}, { before: agent(`Mozilla/5.0 (wv) ${marks}`) });
  });
});

it("the board is above the row on every phone, and a short one gives the picture what is left", () => {
  for (const [h, front] of [[844, 236], [932, 236], [667, 230], [640, 230], [568, 250], [740, 236]] as const) { const edge = edgeAbove(front, h, 44); assert.ok(edge + 14 + front <= h - 104, `${h}: the board ends at ${edge + 14 + front}`); assert.ok(edge >= 190); }
});
it("long words are cut between two of them, and say that there is more", () => { assert.equal(short("one two three four", 9), "one two…"); assert.equal(short("one  two\n three", 40), "one two three"); assert.equal(short("Averylongwordwithoutanyspace", 10), "Averylongw…"); });
