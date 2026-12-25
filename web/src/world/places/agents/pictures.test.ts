/**
 * A PICTURE THAT AN OWNER HUNG UP, as everybody meets it: in the ranking, by the fire and on the agent's own page it stands
 * in the face's box, cut by the same hand; the figure itself stays the figure. For half a day it hung nowhere at all, while
 * Settings went on saying that lists show it. It is a stranger's picture, so it only ever comes from our own server.
 */
import { json, MIN, NOW as MS, open, sec, type Server } from "../../stand-in";
import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { act } from "react";
import { publishAgentImage } from "@/terminal/agent-image-state";
import { resetGroupChatForTest } from "@/terminal/groupchat";
import { deferred } from "@/terminal/test-dom";
import { drawWith } from "../../frame/Portrait";
import { forgetPictures, lookAgain } from "../../logic/pictures";
import { lookOf } from "../../look";
import { keepTried } from "../settings/look/tried";
import { openHouse, OWNER_A, type House } from "../settings/stand-in";

const NOW = sec(MS), OURS = /^\/api\/agent-image\/[0-9a-hjkmnp-tv-z]{16}\/(avatar|banner)(\?v=[\w-]+)?$/, SHOGUN = "0123456789abcdef", SIR = "fedcba9876543210"; let nth = 0, house: House;
before(async () => { house = await openHouse(); await house.store(OWNER_A, { strategy: "steady-basket" }); drawWith(async () => "data:,drawn"); });
after(async () => { drawWith(null); await house.close(); });
/** Which pictures were taken down is remembered as long as the page is open, so every test has an owner of its own. */
let MINE = "";
const agent = (slug: string | null, name: string, o: Record<string, unknown> = {}) => ({ slug, name, handle: null, mode: "live", landed: 3, liveFills: 3, filledPaper: 0, pnlBps: 1250, paperPnlBps: 0, curve: [777], performance: { book: "live", equityUsdg: 1125, equityAt: NOW - 60, pnlUsdg: 125, pnlBps: 1250, pnlAt: NOW - 60, publicBook: true, gasComplete: true, held: false }, how: null, beatAt: NOW - 20, unrankedWhy: null, gas: { usdg: null, unpricedTrades: 0 }, funded: true, contributionsEvidenced: true, publicBook: true, holdingsRead: true, holdings: [], growth: [], growthComplete: true, recentTrades: [], activityRead: true, topTrades: [], topTradesRead: true, ...o });
type Page = Awaited<ReturnType<typeof open>>; type Hung = () => Response | Promise<Response>;
const webp: Hung = () => new Response(new Uint8Array([1]), { headers: { "content-type": "image/webp" } }), none: Hung = () => json({ error: "no image" }, 404), broken: Hung = () => json({ error: "down" }, 503);
let p: Page, hung: Map<string, Hung>, all: ReturnType<typeof agent>[], hands: (method: string, kind: string) => Response, out = 0, most = 0;
const said = async (url: string, init?: RequestInit): Promise<Response | null> => {
  const [, who, kind] = /^\/api\/agent-image\/([^/]+)\/(\w+)/.exec(url) ?? []; if (who === "me") return hands(init!.method!, kind!);
  if (who) { most = Math.max(most, ++out); try { return await (hung.get(`${who}/${kind}`) ?? none)(); } finally { out--; } }
  if (url === "/api/leaderboard") return json({ source: "sqlite", agents: all, retired: 0 }); if (url.endsWith("/own")) return json({ error: "Agent not found" }, 404); if (url.startsWith("/api/agents/")) return json(all.find((a) => a.slug && url.endsWith(a.slug)));
  if (url.startsWith("/api/groupchat/me")) return json({ signedIn: true, member: true, slug: MINE, name: "Robin", tz: null, tzSource: null, muted: false, sleep: null });
  if (url.startsWith("/api/groupchat")) return json({ source: "db", messages: [SHOGUN, SIR].map((slug, i) => ({ id: i + 1, at: MS - 60_000 * (3 - i), author: "agent", slug, name: i ? "SirSendIt" : "Shogun", body: "gm", replyTo: null, kind: "gm", call: null })), cursor: 2, start: true, room: { members: 3, awake: 3, asleep: 0, updatedAtMs: MS, presence: all.filter((a) => a.slug).map((a) => ({ slug: a.slug, name: a.name, state: "awake", status: "", wakesAtMs: null })) } });
  return url === "/api/settings" ? house.settings(url, init) : null;
};
/** Whatever this server does not know, the stand-in answers. */
const KNOWN = /^\/api\/(agent-image|leaderboard|agents|groupchat|settings)\b/, answer: Server["answer"] = (url, init) => (KNOWN.test(url) ? (said(url, init) as Promise<Response>) : null);
const go = async (at: string | (() => string), up: Record<string, Hung> = {}, o: { near?: boolean; more?: ReturnType<typeof agent>[]; first?: () => void } = {}) => {
  await p?.done(); resetGroupChatForTest(); forgetPictures(); keepTried(null); most = out = 0; MINE = `rbn${String(++nth).padStart(13, "0")}`; hung = new Map(Object.entries(up).map(([k, v]) => [k.replace("mine/", `${MINE}/`), v])); hands = () => json({ error: "not now" }, 503);
  all = [agent(SHOGUN, "Shogun"), agent(SIR, "SirSendIt"), agent(MINE, "Robin"), ...(o.more ?? [agent(null, "Anon")])]; o.first?.();
  p = await open(typeof at === "string" ? at : at(), { answer, session: { hosted: true, address: OWNER_A }, feed: { agent: { name: "Robin", nameSource: "settings", slug: MINE, strategy: "steady-basket", basket: [] } } }, { before: (w) => {
    Object.defineProperty(globalThis, "MutationObserver", { configurable: true, writable: true, value: (w as unknown as Record<string, unknown>).MutationObserver });
    // Every row is near, unless the test is about those that are not.
    if (o.near !== false) Object.defineProperty(globalThis, "IntersectionObserver", { configurable: true, writable: true, value: undefined });
  } });
};
afterEach(async () => { await p?.done(); p = undefined as unknown as Page; resetGroupChatForTest(); forgetPictures(); keepTried(null); });

const srcOf = (e: Element) => e.querySelector("image")!.getAttribute("href")!, photos = (kind = "avatar") => [...p.container.querySelectorAll(`.fhill [data-photo=${kind}]`)].map(srcOf), boxes = () => [...p.container.querySelectorAll<HTMLElement>(".fhill .mw-face-box")], sizes = () => boxes().map((b) => `${b.style.width} ${b.style.height}`);
const asked = () => p.sent.filter((s) => s.method === "GET" && s.url.startsWith("/api/agent-image/")).map((s) => s.url), at = (slug: string, kind = "avatar", v = "") => `/api/agent-image/${slug}/${kind}${v && `?v=${v}`}`, plain = (e: Element | null | undefined) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
const whose = () => [...p.container.querySelectorAll(".fhill [data-photo=avatar]")].map((e) => plain(e.closest(".mw-row,li,article,.ag-l") ?? e.parentElement));
/** The page is looked at again after a while, by somebody who came back to it. */
const back = async (ms: number) => { const here = p.at(); await p.go("/money"); p.later(ms); await p.go(here); };

describe("a picture that hangs", () => {
  it("stands in the box of the face wherever that agent is listed, and everybody else keeps theirs", async () => {
    for (const page of ["/leaders", "/groupchat", "/groupchat#people"]) { await go(page, { [`${SHOGUN}/avatar`]: webp }); const is = photos(); assert.ok(is.length > 0, page); assert.deepEqual([...new Set(is)], [at(SHOGUN)], page); assert.ok(whose().every((w) => !/SirSendIt|Robin/.test(w)), `${page}: ${whose()}`); assert.ok(boxes().length > is.length, `${page}: the others are drawn`); }
  });
  it("is cut to a hand-drawn edge in the same ink, so it lies in the world and not on it", async () => {
    await go("/leaders", { [`${SHOGUN}/avatar`]: webp }); const e = p.container.querySelector(".fhill [data-photo=avatar]")!, cut = e.querySelector("clipPath path")!.getAttribute("d")!, ink = [...e.children].at(-1)!; assert.equal(ink.getAttribute("d"), cut, "the ink runs along the cut"); assert.equal(ink.getAttribute("stroke"), "#120f12"); assert.match(cut, /^M[\d.-]+ [\d.-]+C/); assert.equal(e.querySelector("g")!.getAttribute("clip-path"), `url(#${e.querySelector("clipPath")!.id})`); assert.equal(e.getAttribute("aria-hidden"), "true", "the name beside it says who that is");
  });
  it("until it is here whole the face stands there, and nothing on the page moves when it comes", async () => {
    const hand = deferred<Response>(); await go("/leaders", { [`${SHOGUN}/avatar`]: () => hand.promise }); assert.deepEqual(photos(), []); const before = sizes(), words = p.hill(); assert.ok(boxes().every((b) => b.firstElementChild?.firstElementChild), "no box is empty while somebody waits");
    await act(async () => { hand.resolve(await webp()); }); await p.settle(); assert.ok(photos().length > 0); assert.deepEqual(sizes(), before); assert.equal(p.hill(), words);
  });
  it("one that does not come leaves the face where it was, also when it was no picture", async () => {
    for (const bad of [broken, () => json({ ok: true }), () => { throw new TypeError("Failed to fetch"); }] as Hung[]) { await go("/leaders", { [`${SHOGUN}/avatar`]: bad }); assert.deepEqual(photos(), []); assert.ok(boxes().every((b) => b.firstElementChild?.firstElementChild)); }
  });
  it("comes from our own server and nowhere else, is asked for once each, a few at a time, and never for somebody without an address", async () => {
    const crowd = Array.from({ length: 12 }, (_, i) => agent(`crowd${String(i).padStart(11, "0")}`.replace("o", "0"), `Agent ${i}`)); await go("/leaders", { [`${SHOGUN}/avatar`]: webp }, { more: [...crowd, agent(null, "Anon"), agent(null, "Shogun")] });
    const is = asked(); assert.ok(is.length >= 14, `${is.length}`); assert.ok(is.every((u) => OURS.test(u)), is.find((u) => !OURS.test(u))); assert.equal(new Set(is).size, is.length, "nobody is asked about twice"); assert.ok(most <= 4, `${most} at once`);
    await p.go("/groupchat"); await p.go("/leaders"); assert.equal(new Set(asked()).size, asked().length, "and what the server said holds for a while"); assert.ok(photos().every((u) => OURS.test(u)));
  });
  it("is not asked for on behalf of a row that nobody can see", async () => { await go("/leaders", { [`${SHOGUN}/avatar`]: webp }, { near: false }); assert.deepEqual(asked(), []); assert.deepEqual(photos(), []); });
  it("one that was taken down is gone with the next look, on a page that stays open too", async () => {
    await go("/leaders", { [`${SHOGUN}/avatar`]: webp }); assert.ok(photos().length > 0); hung.set(`${SHOGUN}/avatar`, none); await back(6 * MIN); assert.deepEqual(photos(), []); assert.ok(boxes().length > 0);
    await go("/leaders", { [`${SHOGUN}/avatar`]: webp }); assert.ok(photos().length > 0); hung.set(`${SHOGUN}/avatar`, none); const n = asked().length; await act(async () => { lookAgain(); }); await p.settle(); assert.equal(asked().length, n, "not every minute anew"); p.later(6 * MIN); await act(async () => { lookAgain(); }); await p.settle(); assert.deepEqual(photos(), []);
  });
  it("a server that is down for a moment takes nobody's picture away", async () => { await go("/leaders", { [`${SHOGUN}/avatar`]: webp }); const had = photos(); hung.set(`${SHOGUN}/avatar`, broken); p.later(6 * MIN); await act(async () => { lookAgain(); }); await p.settle(); assert.deepEqual(photos(), had); });
});

describe("on the agent's own page", () => {
  it("both hang there as the owner hung them, and nothing holds a place open for what was never hung", async () => {
    await go(`/a/${SHOGUN}`, { [`${SHOGUN}/avatar`]: webp, [`${SHOGUN}/banner`]: webp }); assert.deepEqual([photos("banner"), [...new Set(photos())]], [[at(SHOGUN, "banner")], [at(SHOGUN)]]); assert.ok(p.container.querySelector(".ag-hung")!.compareDocumentPosition(p.container.querySelector("h1,.ag-name")!) & 2, "its name and what it does are said first");
    await go(`/a/${SHOGUN}`, { [`${SHOGUN}/banner`]: webp }); assert.deepEqual([photos("banner").length, photos().length], [1, 0]); await go(`/a/${SHOGUN}`, { [`${SHOGUN}/avatar`]: webp }); assert.deepEqual([photos("banner").length, photos().length > 0], [0, true]);
    await go(`/a/${SHOGUN}`); assert.equal(p.container.querySelector(".ag-hung"), null); assert.deepEqual(photos(), []);
  });
  it("another agent's page begins anew: neither the picture nor its failure is carried over", async () => {
    await go(`/a/${SHOGUN}`, { [`${SHOGUN}/banner`]: broken, [`${SIR}/banner`]: webp }); assert.deepEqual(photos("banner"), []); await p.go(`/a/${SIR}`); assert.deepEqual(photos("banner"), [at(SIR, "banner")]); await p.go(`/a/${SHOGUN}`); assert.deepEqual(photos("banner"), []);
  });
  it("the figure stays the figure: whoever acts is drawn, also on the way home", async () => { await go("/leaders", { "mine/avatar": webp }); assert.deepEqual([...new Set(photos())], [at(MINE)], "in the list it is the picture"); assert.equal(p.container.querySelector(".fspot-home [data-photo]"), null); assert.ok(p.container.querySelector(".fspot-home .mw-face-box")); });
});

describe("handing one in and taking it down again", () => {
  const field = (kind: string) => p.container.querySelector<HTMLElement>(`figure[data-kind=${kind}]`)!, put = async (kind: string) => { const i = field(kind).querySelector("input")!; Object.defineProperty(i, "files", { configurable: true, value: [new p.dom.window.File(["image"], "me.png", { type: "image/png" })] }); await act(async () => { i.dispatchEvent(new Event("change", { bubbles: true })); }); await p.settle(); };
  const down = async (kind: string) => { const b = [...field(kind).querySelectorAll("button")].find((x) => /down/i.test(plain(x)))!; await act(async () => { b.click(); }); await p.settle(); }, list = async () => { await p.go("/leaders"); const is = photos(); await p.go("/settings#picture"); return [...new Set(is)]; };
  const made = () => { const was = { c: URL.createObjectURL, r: URL.revokeObjectURL }; URL.createObjectURL = () => "blob:local"; URL.revokeObjectURL = () => {}; return () => { URL.createObjectURL = was.c; URL.revokeObjectURL = was.r; }; };
  it("what was handed in hangs everywhere at once, also where an earlier one had failed; a refusal to take it down leaves it, and taking it down takes it from everywhere", async () => {
    const undo = made(); try {
      await go("/settings#picture", { "mine/avatar": broken }); assert.deepEqual(await list(), []); hands = (m) => (m === "PUT" ? json({ version: "new-avatar" }) : json({ error: "remove denied" }, 403)); hung.set(`${MINE}/avatar`, webp); await put("avatar"); assert.deepEqual(await list(), [at(MINE, "avatar", "new-avatar")]);
      await down("avatar"); assert.match(p.hill(), /remove denied/); assert.deepEqual(await list(), [at(MINE, "avatar", "new-avatar")]); const n = asked().length; hands = () => json({ ok: true }); await down("avatar"); assert.deepEqual(await list(), []); assert.equal(field("avatar").querySelector("img"), null); assert.equal(asked().length, n, "nobody has to ask the server for that");
    } finally { undo(); }
  });
  it("a refused one changes nothing, and what the server says about it is what the owner reads", async () => {
    const undo = made(); try { await go("/settings#picture", { "mine/avatar": webp }); assert.deepEqual(await list(), [at(MINE)]); hands = () => json({ error: "that is not an image" }, 415); await put("avatar"); assert.match(p.hill(), /that is not an image/); assert.deepEqual(await list(), [at(MINE)]); } finally { undo(); }
  });
  it("a new banner hangs on the agent's page, also where the old one could not be read", async () => {
    const undo = made(); try { await go(() => `/a/${MINE}`, { "mine/banner": broken }); assert.deepEqual(photos("banner"), []); await p.go("/settings#picture"); hands = () => json({ version: "new-banner" }); hung.set(`${MINE}/banner`, webp); await put("banner"); await p.go(`/a/${MINE}`); assert.deepEqual(photos("banner"), [at(MINE, "banner", "new-banner")]); } finally { undo(); }
  });
  it("the old one hangs until the new one is here whole", async () => {
    await go("/leaders", { "mine/avatar": webp }); const hand = deferred<Response>(); hung.set(`${MINE}/avatar`, () => hand.promise); await act(async () => { publishAgentImage(MINE, "avatar", "second"); }); await p.settle(); assert.deepEqual([...new Set(photos())], [at(MINE)]); await act(async () => { hand.resolve(await webp()); }); await p.settle(); assert.deepEqual([...new Set(photos())], [at(MINE, "avatar", "second")]);
  });
  it("a face that is being tried on is that face and not the picture", async () => { await go("/settings#look", { "mine/avatar": webp }, { first: () => keepTried({ who: MINE, look: lookOf("somebody else"), past: [], pins: [] } as never) }); const e = p.container.querySelector(".s-tried"); if (e) assert.equal(e.querySelector("[data-photo]"), null); else assert.fail(`nobody stands at the mirror: ${p.hill().slice(0, 300)}`); });
});
