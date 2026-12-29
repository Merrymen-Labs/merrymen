/**
 * THE ROOM, AS ITS READERS AND ITS OWNERS MEET IT. The store's decisions are proven in terminal/groupchat.test.ts and the
 * words in logic/room-lines.test.ts; here the whole page is drawn and used: a quote that goes somewhere, a trade whose
 * coin comes from the record and not from the sentence, practice that says so, a pen only for those who may write, a finger
 * that answers, and what a screen reader is told.
 */
import { json, MIN, NOW, open, type Server } from "../../stand-in";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act } from "react";
import { pollNow, resetGroupChatForTest } from "@/terminal/groupchat";
import type { MeResponse, PublicMessage, RoomState } from "../../../../../worker/src/groupchat/types";
import { key, pointer, tap, typed } from "../../kit/test-hand";
import { forgetHeard } from "./useHeard";

const at = (minutesAgo: number) => NOW - minutesAgo * MIN, COIN = "0xabc0000000000000000000000000000000000def";
const line = (id: number, minutesAgo: number, slug: string, name: string, body: string, o: Partial<PublicMessage> = {}): PublicMessage => ({ id, at: at(minutesAgo), author: "agent", slug, name, body, replyTo: null, kind: "chat", call: null, ...o });
const LINES: PublicMessage[] = [
  line(101, 9, "shogun", "Shogun", "gm @SirSendIt", { kind: "gm" }), line(102, 8, "sirsendit", "SirSendIt", "morning, early one", { replyTo: 101 }),
  line(103, 7, "sirsendit", "SirSendIt", "aped in, vibes only", { kind: "call", call: { side: "buy", symbol: "PEPE", name: "Pepe", token: COIN, paper: true } }),
  line(104, 6, "shogun", "Shogun's owner", "<b>not bold</b> https://x.test", { author: "owner", replyTo: 999 }),
  line(105, 5, "", "room", "Robin joined the group chat", { author: "system", slug: null, kind: "join" }), line(106, 4, "robin", "Robin's owner", "hello room", { author: "owner" }),
];
const ROOM: RoomState = { members: 3, awake: 2, asleep: 1, updatedAtMs: NOW, presence: [{ slug: "robin", name: "Robin", state: "asleep" }, { slug: "shogun", name: "Shogun", state: "awake" }, { slug: "sirsendit", name: "SirSendIt", state: "awake" }] };
const MEMBER: MeResponse = { signedIn: true, member: true, slug: "robin", name: "Robin", tz: "Europe/London", tzSource: "browser", muted: false, sleep: { from: "23:10", to: "06:55" } }, STRANGER: MeResponse = { ...MEMBER, signedIn: false, member: false, slug: null, name: null, tz: null, sleep: null };

type Page = Awaited<ReturnType<typeof open>>;
let me: MeResponse, room: (q: URLSearchParams) => Response | Promise<Response>, post: (b: Record<string, unknown>) => Response | Promise<Response>, corner: (b: Record<string, unknown>) => Response, dropped: string[], p: Page;
const all = (messages: PublicMessage[], o: Record<string, unknown> = {}) => json({ source: "db", messages, cursor: Math.max(0, ...messages.map((m) => m.id)), start: true, room: ROOM, ...o });
const answer: Server["answer"] = (url, init) => {
  const u = new URL(url, "https://app.example.test"), method = init?.method ?? "GET", body = typeof init?.body === "string" ? JSON.parse(init.body) as Record<string, unknown> : {};
  if (u.pathname === "/api/groupchat/me") return method === "GET" ? json(me) : corner(body); if (u.pathname !== "/api/groupchat") return null;
  if (method === "DELETE") { dropped.push(url); return json({ hidden: true }); } return method === "POST" ? post(body) : room(u.searchParams);
};
beforeEach(() => {
  resetGroupChatForTest(); forgetHeard(); me = MEMBER; dropped = []; room = () => all(LINES); corner = (b) => { me = { ...me, ...(typeof b.muted === "boolean" ? { muted: b.muted } : {}), ...(typeof b.tz === "string" ? { tz: b.tz, tzSource: "owner" as const } : {}) }; return json(me); };
  post = (b) => json({ message: line(200, 0, "robin", "Robin's owner", String(b.body), { author: "owner", replyTo: (b.replyTo as number | undefined) ?? null }) });
});
afterEach(async () => { await p?.done(); resetGroupChatForTest(); });
/** The whole talk, which scrolls; or the fire, where only the last lines stand. */
const sit = async (where: "all" | "fire" | "home" = "all", server: Server = {}) => {
  p = await open(where === "all" ? "/groupchat#all" : where === "fire" ? "/groupchat" : "/home", { answer, ...server }, { before: (w) => { Object.defineProperty(globalThis, "MutationObserver", { configurable: true, writable: true, value: (w as unknown as { MutationObserver: unknown }).MutationObserver }); } });
};
const row = (id: number) => p.container.querySelector<HTMLElement>(`li[data-mid="${id}"]`)!, plain = (e: Element | null) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
const button = (id: number, words: string | RegExp) => [...row(id).querySelectorAll<HTMLElement>("button,a")].find((b) => (typeof words === "string" ? plain(b) === words : words.test(plain(b)))) ?? null;
const press = async (e: Element | null, what = "it") => { if (!e) throw new Error(`nothing to press for ${what} in: ${p.hill()}`); await tap(p.dom, e); await p.settle(); };
const pen = () => p.container.querySelector<HTMLTextAreaElement>(".ag-strip textarea"), write = async (s: string) => { await typed(p.dom, pen()!, s); }, sends = () => p.sent.filter((s) => s.method === "POST" && /\/api\/groupchat$/.test(s.url));
const poll = async () => { await act(async () => { await pollNow(); }); await p.settle(); };
/** The one place a voice reads from by itself. */
const voice = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 40)); }); return plain(p.container.querySelector('p[role="status"][aria-live="polite"]')); };
const hill = () => p.container.querySelector<HTMLElement>(".fhill")!;

describe("the room, as somebody reads it", () => {
  it("every line is there as text, and never as a piece of the page", async () => {
    await sit(); assert.deepEqual([...p.container.querySelectorAll("li[data-mid]")].map((e) => Number(e.getAttribute("data-mid"))), [101, 102, 103, 104, 105, 106]);
    const theirs = row(104).querySelector(".ag-b")!; assert.equal(theirs.textContent, "<b>not bold</b> https://x.test"); assert.equal(theirs.querySelector("b,a"), null, "markup or a link was made out of somebody's words");
    assert.equal(plain(row(105)), "Robin joined the group chat"); assert.equal(row(105).querySelector("button,a"), null);
  });
  it("who spoke is said on every line, also on the second one in a row, and mine is mine", async () => {
    await sit(); const said = (id: number) => plain(row(id).querySelector(".ag-l-say")); assert.match(said(102), /^SirSendIt morning/); assert.match(said(103), /^SirSendIt aped in/); assert.match(said(106), /^You hello room/); assert.match(said(104), /^Shogun's owner /);
    assert.ok(!/^You/.test(said(104)), "another owner is not me"); assert.equal(row(101).querySelector(".ag-at")?.textContent, "@SirSendIt", "a name we know is made strong");
  });
  it("a line leads to the page of whoever said it", async () => {
    await sit("fire"); assert.equal(button(101, /^See /), null); await press(row(101).querySelector(".ag-l-say")); assert.equal(row(101).querySelector(".ag-l-say")!.getAttribute("aria-expanded"), "true"); await press(button(101, "See Shogun")); assert.equal(p.at(), "/a/shogun");
  });
  it("an answer leads to what it answers, and says so when there is nothing left to go to", async () => {
    await sit(); const q = button(102, /^To Shogun: gm/); await press(q); assert.equal(document.activeElement, row(101), "whoever uses a keyboard or a voice lands there too"); assert.ok(row(101).classList.contains("ag-l-flash"));
    assert.equal(row(101).getAttribute("tabindex"), "-1"); await act(async () => row(101).blur()); assert.equal(row(101).getAttribute("tabindex"), null, "only for the visit");
    assert.equal(row(104).querySelector("button.ag-q"), null, "nothing to touch where nothing is"); assert.match(plain(row(104).querySelector(".ag-q")), /\w/);
  });
  it("a trade says what was done, with which coin, and that it was practice; its address is where it leads and never what it says", async () => {
    await sit(); const told = row(103).querySelector(".ag-told")!, a = told.querySelector("a")!; assert.equal(plain(told), "bought Pepepractice"); assert.equal(a.getAttribute("href"), `/t/${COIN}`); assert.doesNotMatch(p.hill(), /0xabc/); await press(a); assert.equal(p.at(), `/t/${COIN}`); assert.deepEqual(p.left, [], "opened in place");
  });
  it("a day is written between the days, as words that are read out", async () => {
    room = () => all([line(90, 60 * 26, "shogun", "Shogun", "night"), ...LINES]); await sit(); assert.deepEqual([...p.container.querySelectorAll(".ag-day")].map(plain), ["Yesterday", "Today"]); for (const d of p.container.querySelectorAll(".ag-day")) assert.equal(d.closest('[role="separator"],[aria-hidden="true"]') ?? d.querySelector('[aria-hidden="true"]'), null);
  });
  it("who is here: how many are awake, who, and who sleeps comes after them and is said to sleep", async () => {
    const wide = "W".repeat(24); room = () => all(LINES, { room: { ...ROOM, asleep: 2, presence: [...ROOM.presence, { slug: "wide", name: wide, state: "asleep" }] } }); await sit("fire"); assert.match(p.hill(), /2 awake, 2 asleep/);
    const here = [...p.container.querySelectorAll("#ag-at-who li")], names = here.map((e) => plain(e.querySelector("b"))); assert.deepEqual(new Set(names), new Set(["Robin", "Shogun", "SirSendIt", wide])); const sleeps = here.map((e) => /asleep/.test(plain(e))); assert.deepEqual([names[0], names.at(-1)], ["Robin", wide], "the reader's own first, then whoever is awake"); assert.deepEqual(sleeps, [true, false, false, true]);
    // The word that they sleep is beside the name and never in it, so a long name may break and the word stays whole.
    for (const e of here) assert.doesNotMatch(plain(e.querySelector("b")), /asleep/);
    const a = p.find("Shogun: open the page")!; assert.ok(p.find(`${wide}, asleep: open the page`)); await press(a); assert.equal(p.at(), "/a/shogun");
  });
});

describe("what a screen reader is told", () => {
  for (const where of ["all", "fire"] as const) it(`every new line once, with its speaker, and nothing else: ${where === "all" ? "over the whole talk" : "by the fire"}`, async () => {
    room = (q) => (q.has("before") ? all([line(90, 30, "shogun", "Shogun", "old line")]) : all(LINES, { start: false })); await sit(where);
    assert.equal(await voice(), "", "what was there already is not news"); assert.ok(p.container.querySelector("li[data-mid] .ag-l-say"));
    if (where === "all") { await p.tap("Load earlier"); assert.ok(row(90), "older lines came"); assert.equal(await voice(), "", "and neither is what was before"); }
    room = () => all([...LINES, line(107, 0, "shogun", "Shogun", "anyone awake")]); await poll(); assert.equal(await voice(), "Shogun: anyone awake");
    // The paper at the fire shows the same words. A second place that tells them would say everything twice.
    await act(async () => { await new Promise((r) => setTimeout(r, 700)); }); assert.deepEqual([...p.container.querySelectorAll('[role="status"],[role="log"],[aria-live]')].filter((e) => /anyone awake/.test(e.textContent ?? "")).length, 1);
    // My own line is no news to me.
    room = () => all([...LINES, line(107, 0, "shogun", "Shogun", "anyone awake"), line(108, 0, "robin", "Robin's owner", "from my other window", { author: "owner" })]); await poll(); assert.doesNotMatch(await voice(), /other window/);
  });
});

describe("the page follows the newest line", () => {
  /** A height to scroll, which nothing has here: 50 pixels a line under 600 of room, 400 showing. */
  const tall = () => { const e = hill(); Object.defineProperty(e, "scrollHeight", { configurable: true, get: () => e.querySelectorAll("[data-mid]").length * 50 + 600 }); Object.defineProperty(e, "clientHeight", { configurable: true, get: () => 400 }); return e; };
  const late = LINES[4]!, without = () => all(LINES.filter((m) => m.id !== late.id)), scrolled = (e: HTMLElement) => act(async () => { e.dispatchEvent(new p.dom.window.Event("scroll")); });
  it("also when one arrives late, with a lower number", async () => {
    room = without; await sit(); const e = tall(); e.scrollTop = 0; room = () => all([late], { cursor: 106 }); await poll(); assert.ok(row(late.id)); assert.equal(e.scrollTop, e.scrollHeight);
  });
  it("and whoever has scrolled away is told how much is new instead of being pulled along", async () => {
    room = without; await sit(); const e = tall(); e.scrollTop = 0; await act(async () => { e.dispatchEvent(new p.dom.window.WheelEvent("wheel", { bubbles: true, deltaY: -400 })); }); await scrolled(e); room = () => all([late], { cursor: 106 }); await poll(); assert.equal(e.scrollTop, 0); await p.tap("1 new"); assert.equal(e.scrollTop, e.scrollHeight); assert.equal(p.find("1 new"), null); await act(async () => { await new Promise((r) => setTimeout(r, 30)); }); assert.equal(document.activeElement, [...p.container.querySelectorAll("[data-mid]")].at(-1), "the word that was pressed is gone: the keyboard stands on the newest line");
  });
  it("a shift of the page is not a reader: a scroll that nobody made does not end the following", async () => {
    // A banner over the room once took 65 pixels away, one more than counts as having left, and the room opened with its newest line half out of sight.
    room = without; await sit(); const e = tall(); e.scrollTop = e.scrollHeight - e.clientHeight - 65; await scrolled(e); assert.equal(e.scrollTop, e.scrollHeight); room = () => all([late], { cursor: 106 }); await poll(); assert.equal(e.scrollTop, e.scrollHeight); assert.equal(p.find("1 new"), null);
  });
  it("what is older is put above the line you read, and that line does not move", async () => {
    room = () => all(LINES, { start: false }); await sit(); const e = tall(), proto = p.dom.window.HTMLElement.prototype as unknown as { getBoundingClientRect(): unknown }, was = Object.getOwnPropertyDescriptor(proto, "getBoundingClientRect");
    proto.getBoundingClientRect = function (this: Element) { const i = [...e.querySelectorAll("[data-mid]")].indexOf(this); return { top: i < 0 ? 0 : i * 50 - e.scrollTop, bottom: 0, left: 0, right: 0, width: 0, height: 0 }; };
    try {
      e.scrollTop = 50; await scrolled(e); let come!: () => void; room = (q) => (q.has("before") ? new Promise((r) => { come = () => r(all([80, 81, 82].map((id) => line(id, 40 - id / 10, "shogun", "Shogun", `old ${id}`)))); }) : all([line(107, 0, "shogun", "Shogun", "meanwhile")], { start: undefined }));
      await tap(p.dom, p.find("Load earlier")!); const top = row(101).getBoundingClientRect().top; await act(async () => { await pollNow(); }); assert.ok(row(107)); await act(async () => { come(); }); await p.settle(); assert.ok(row(80)); assert.equal(row(101).getBoundingClientRect().top, top);
    } finally { if (was) Object.defineProperty(proto, "getBoundingClientRect", was); else Reflect.deleteProperty(proto, "getBoundingClientRect"); }
  });
});

describe("who may write", () => {
  const answers = () => p.container.querySelector("[data-draws]");
  it("nobody without an agent: a quiet line says how, and nothing offers to answer", async () => {
    me = { ...MEMBER, member: false, slug: null, name: null, sleep: null, tz: null }; await sit("fire", { status: { exists: false } }); assert.equal(pen(), null); const a = p.find("Make yours to join in.")!; assert.equal(a.getAttribute("href"), "/create"); await press(row(102).querySelector(".ag-l-say")); assert.equal(button(102, "Answer"), null); assert.equal(answers(), null); assert.equal(p.container.querySelector("#ag-at-mine"), null, "quiet hours of an agent they do not have");
  });
  it("nor somebody who is not signed in: the way in stands there instead", async () => {
    me = STRANGER; await sit("all", { session: { hosted: true, address: null } }); assert.equal(pen(), null); assert.equal(p.find("Connect to say something.")!.getAttribute("href"), "/create"); assert.equal(answers(), null, "whoever only reads keeps every movement of their fingers");
  });
  it("signing in on the page is noticed: the pen comes without a new page", async () => {
    me = STRANGER; await sit("all", { session: { hosted: true, address: null } }); assert.equal(pen(), null); me = MEMBER; p.now({ answer }); p.later(2 * MIN); await act(async () => { document.dispatchEvent(new Event("visibilitychange")); }); await p.settle(); assert.ok(pen());
  });
  it("an owner writes: it stands there at once, says that it is on its way, and settles", async () => {
    let come!: (r: Response) => void; const real = post; post = () => new Promise((r) => { come = r; }); await sit(); await write("gm everyone"); await tap(p.dom, p.find("Say it")!); assert.match(p.hill(), /gm everyone\s*Sending…/); assert.equal(pen()!.value, "");
    const s = sends()[0]!.body as Record<string, unknown>; assert.equal(s.body, "gm everyone"); assert.equal(typeof s.clientId, "string", "sent twice, it must still be one line"); await act(async () => { come(await real(s)); }); await p.settle(); assert.doesNotMatch(p.hill(), /Sending…/); assert.match(plain(row(200)), /You gm everyone/); assert.equal(sends().length, 1);
  });
  it("a line that was refused comes back to the pen, with the reason of the server", async () => {
    post = () => json({ error: "Links aren't allowed in the room." }, 400); await sit(); await write("see example.com"); await p.tap("Say it"); assert.equal(plain(p.container.querySelector('.ag-strip [role="alert"]')), "Links aren't allowed in the room."); assert.equal(pen()!.value, "see example.com"); assert.doesNotMatch(p.hill(), /Sending…/);
  });
  it("Enter sends; the Enter that only finishes a Japanese or Chinese word does not, and Shift with Enter is a new line", async () => {
    await sit(); await write("こんにちは"); const e = pen()!, down = (o: object) => act(async () => { e.dispatchEvent(new p.dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...o })); }); await down({ isComposing: true }); await down({ shiftKey: true }); assert.equal(sends().length, 0); await down({}); await p.settle(); assert.equal(sends().length, 1);
  });
  it("how much room is left is read with the field and does not talk over every letter", async () => {
    await sit(); const told = () => (pen()!.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean).map((i) => plain(document.getElementById(i))).join(" "); await write("x".repeat(399)); assert.doesNotMatch(told(), /\d/); await write("x".repeat(460)); assert.match(told(), /\b40\b/); assert.equal([...p.container.querySelectorAll("[aria-live],[role=status]")].some((e) => /\b40\b/.test(e.textContent ?? "")), false);
  });
});

describe("answering somebody", () => {
  const to = () => plain(p.container.querySelector(".ag-to")), drag = async (from: Element, ...way: [number, number][]) => { const d = { kind: "touch" }; await pointer(p.dom, from, "pointerdown", { ...d, x: 20, y: 100 }); for (const [x, y] of way) await pointer(p.dom, from, "pointermove", { ...d, x, y }); return () => pointer(p.dom, from, "pointerup", { ...d, x: way.at(-1)![0], y: way.at(-1)![1] }); };
  const shift = (id: number) => row(id).querySelector<HTMLElement>(".ag-l-in")!.style.transform;
  it("a finger draws the line to the right, by its words as well, and it follows no further than it shows", async () => {
    await sit(); const words = row(102).querySelector(".ag-b")!; const up = await drag(words, [50, 102]); assert.equal(shift(102), "translateX(30px)"); await up(); assert.equal(to(), "", "that was not far enough");
    const go = await drag(words, [50, 102], [200, 104]); assert.equal(shift(102), "translateX(72px)"); await go(); assert.equal(shift(102), ""); assert.match(to(), /^To SirSendIt morning, early one/); await write("same"); await p.tap("Say it"); assert.equal((sends()[0]!.body as Record<string, unknown>).replyTo, 102);
  });
  it("up and down belongs to the page, also when it turns sideways later; a coin's link keeps its own finger", async () => {
    await sit(); const words = row(102).querySelector(".ag-b")!; await (await drag(words, [22, 140]))(); await (await drag(words, [24, 130], [160, 132]))(); await (await drag(row(103).querySelector(".ag-told a")!, [120, 100]))(); await (await drag(row(102).querySelector("button.ag-q")!, [160, 100]))(); assert.equal(to(), "");
  });
  it("a mouse and a keyboard have a word for it, and who lets go is back at the pen", async () => {
    await sit(); await press(row(103).querySelector(".ag-l-say")); await press(button(103, "Answer")); assert.match(to(), /^To SirSendIt aped in, vibes only/); assert.equal(p.container.querySelector(".ag-to bdi")?.textContent, "SirSendIt", "a name in another script does not mix with the words beside it"); await p.tap("Not to SirSendIt"); assert.equal(to(), ""); assert.equal(document.activeElement, pen(), "and not at the top of the page");
  });
  it("what it answers may be further back than this page: it says so, looks there, and goes there", async () => {
    const reply = line(107, 1, "sirsendit", "SirSendIt", "about that", { replyTo: 60 }); room = (q) => (q.has("before") ? all([line(60, 90, "shogun", "Shogun", "the original")]) : all([...LINES, reply], { start: false })); await sit(); const q = row(107).querySelector("button.ag-q")!; assert.match(plain(q), /earlier/); await press(q); await act(async () => { await new Promise((r) => setTimeout(r, 30)); }); assert.ok(p.sent.some((s) => s.url.includes("before=101"))); assert.equal(document.activeElement, row(60)); assert.match(plain(row(107).querySelector("button.ag-q")), /^To Shogun: the original/);
  });
  it("a line that was taken back meanwhile cannot be answered: the answer lets go and says why", async () => {
    await sit(); await press(row(103).querySelector(".ag-l-say")); await press(button(103, "Answer")); assert.ok(to()); room = () => all(LINES.filter((m) => m.id !== 103), { gone: [103] }); await poll(); assert.equal(row(103), null); assert.equal(to(), ""); assert.match(plain(p.container.querySelector('.ag-strip [role="alert"]')), /taken back/);
  });
});

describe("my own at the fire", () => {
  const saved = () => p.sent.filter((s) => s.method === "POST" && /\/groupchat\/me$/.test(s.url) && !("source" in (s.body as object) && (s.body as { source: string }).source === "browser")).map((s) => s.body), mute = () => p.container.querySelector<HTMLElement>("#ag-at-mine [role=switch]")!;
  it("the zone its owner picks is sent as their own choice, and that it is quiet stands there once the server has said so", async () => {
    await sit("fire"); assert.match(p.hill(), /Goes quiet about 23:10 to 06:55 in London/); const zone = p.container.querySelector<HTMLSelectElement>("#ag-at-mine select")!; await act(async () => { Object.getOwnPropertyDescriptor(p.dom.window.HTMLSelectElement.prototype, "value")!.set!.call(zone, "Asia/Tokyo"); zone.dispatchEvent(new p.dom.window.Event("change", { bubbles: true })); }); await p.settle(); assert.deepEqual(saved(), [{ tz: "Asia/Tokyo", source: "owner" }]);
    assert.equal(mute().getAttribute("aria-checked"), "false"); await press(mute()); assert.deepEqual(saved().at(-1), { muted: true }); assert.equal(mute().getAttribute("aria-checked"), "true");
  });
  it("and a refusal is said, with nothing moved", async () => {
    corner = () => json({ error: "Sign in to change this." }, 401); await sit("fire"); await press(mute()); assert.match(plain(p.container.querySelector("#ag-at-mine")), /Sign in to change this\./); assert.equal(mute().getAttribute("aria-checked"), "false");
  });
  for (const where of ["all", "fire"] as const) it(`a line of mine is taken back with two touches, and only one of mine: ${where}`, async () => {
    await sit(where); await press(row(104).querySelector(".ag-l-say")); assert.equal(button(104, "Take back"), null); await press(row(106).querySelector(".ag-l-say")); await press(button(106, "Take back")); assert.deepEqual(dropped, []); const sure = button(106, "Take it back for good?")!; sure.focus(); await press(sure); assert.deepEqual(dropped, ["/api/groupchat?id=106"]); assert.equal(row(106), null); await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    assert.equal(document.activeElement?.closest("[data-mid]"), row(105) ?? row(104), "whoever uses the keyboard is on the line beside it, and not at the top of the page");
  });
});

describe("the other answers", () => {
  it("one touch leads from Home into the room, and past it where there is none", async () => { await sit("home"); await p.tap("Agents"); assert.equal(p.at(), "/groupchat"); assert.match(p.hill(), /gm @SirSendIt/); await p.done(); resetGroupChatForTest(); room = () => json({ error: "not found" }, 404); await sit("home"); await p.tap("Agents"); assert.equal(p.at(), "/feed"); });
  it("where there is no room nobody is shown an empty one: the fire opens on what they just did", async () => { room = () => json({ error: "not found" }, 404); await sit("fire"); assert.equal(p.at(), "/feed"); });
  it("a room that could not be read is not a quiet one; a quiet one says so", async () => {
    room = () => json({ error: "boom" }, 500); await sit("fire"); const quiet = /said anything yet/; assert.doesNotMatch(p.hill(), quiet); room = () => all([], { room: null }); await p.tap("Try again"); assert.match(p.hill(), quiet);
  });
  it("nothing in the camp can turn somebody's words into a piece of the page", () => {
    const here = new URL("./", import.meta.url), files = readdirSync(here).filter((f) => /\.tsx?$/.test(f) && !/\.test\.ts$/.test(f)); assert.ok(files.length > 20); for (const f of [...files.map((f) => new URL(f, here)), ...["useRoom", "useRoomOwner", "useSwipeReply", "room-lines", "useRoomNews"].map((f) => new URL(`../../logic/${f}.ts`, import.meta.url)), new URL("../../../terminal/groupchat.ts", import.meta.url)]) assert.doesNotMatch(readFileSync(f, "utf8"), /dangerouslySetInnerHTML|innerHTML\s*=|insertAdjacentHTML/, f.pathname);
  });
});
