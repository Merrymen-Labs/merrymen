/** Asking them: every question has its page and its answer, nothing that is written leaves this page, and nothing can be started from it. */
import { hand, privy, SIGNER } from "../stand-in-wallet";
import { json, largeLetters, open, settle, type Standing } from "../stand-in";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { act } from "react";
import { LINE, readyToWrite } from "../../home/talk/arrive";
import First from "../index";
import { FIRST_KEY, NOTHING, type Kept } from "../kept";
import Visitor from "../visitor";
import { FIRST } from "../words";
import { askHref } from "./address";
import { answerOf, BOOK, IDS, questionOf } from "./book";
import "./index";
import { ASK } from "./words";

const LOOK = '{"body":"wren","seed":7}', SIGNED = { standing: { signedIn: true }, before: () => privy.set({ who: "email" }) };
type Page = Awaited<ReturnType<typeof open>>;
const answers = (o: { opening?: string; session?: string }) => (url: string): Response | null => {
  if (url === "/api/auth/session") return json({ hosted: true, address: o.session ?? null }); if (url.startsWith("/api/grants")) return json({ exists: false, grant: null, tenant: o.session ?? null, balances: null }); if (url === "/api/settings") return json({ values: {} });
  if (url.startsWith("/api/opening")) return o.opening ? json({ level: o.opening }) : null; if (url.startsWith("/api/tier")) return json({ why: "unconfigured", agentTokens: null }); if (url.startsWith("/api/look")) return json({ slug: null, look: null, looks: [] }); return null;
};
async function visit(at: string, o: { kept?: Partial<Kept>; standing?: Standing; opening?: string; wide?: boolean; height?: number; sent?: boolean; before?: () => void }, look: (p: Page) => Promise<void> | void) {
  const p = await open(at, First, o.standing ?? {}, { wide: o.wide, height: o.height, sent: o.sent, answer: answers({ opening: o.opening ?? "trade", session: o.standing?.signedIn ? SIGNER : undefined }), before: () => { if (o.kept) { localStorage.setItem(FIRST_KEY, JSON.stringify({ ...NOTHING, name: "Moss", ...o.kept })); localStorage.setItem("merryman.look.v1:draft", LOOK); } o.before?.(); } });
  try { await settle(20); assert.doesNotMatch(p.text(), /\{\w+\}|undefined|NaN|\[object/); await look(p); } finally { await p.done(); }
}
const says = (p: Page, ...words: string[]) => { for (const x of words) assert.ok(p.text().includes(x), `"${x}" is not in: ${p.text()}`); }, never = (p: Page, ...words: string[]) => { for (const x of words) assert.ok(!p.text().includes(x), `"${x}" is in: ${p.text()}`); };
const at = () => window.location.pathname + window.location.hash;
const write = async (p: Page, words: string) => { const f = p.container.querySelector<HTMLInputElement>(".fi-ask-line input, .fi-ask-line textarea")!; await act(async () => { const kind = f.tagName === "INPUT" ? window.HTMLInputElement : window.HTMLTextAreaElement; Object.getOwnPropertyDescriptor(kind.prototype, "value")!.set!.call(f, words); f.dispatchEvent(new window.Event("input", { bubbles: true })); }); };
const slips = (p: Page) => [...p.container.querySelectorAll<HTMLElement>(".fi-slip")];
afterEach(() => { privy.reset(); hand.reset(); });

describe("asking them", () => {
  it("stands there without a sign-in, says what can be asked, and has the first questions of this step ready", () => visit("/create#ask", { kept: {} }, async (p) => {
    says(p, ASK.head, ASK.aHere, ASK.bHere); assert.deepEqual(slips(p).map((s) => s.textContent), [ASK.qWhat, ASK.qLose, ASK.qCost]); assert.ok(p.find(ASK.all)); assert.ok(p.find(ASK.goOn)); assert.deepEqual(p.asked(), []); assert.deepEqual(privy.asked, []);
  }));
  it("every question has its own page, and it says all of its answer", async () => {
    await visit("/create#ask", { kept: {} }, async (p) => { for (const id of IDS) { await act(async () => { window.history.replaceState(null, "", askHref(id)); window.dispatchEvent(new window.Event("hashchange")); }); await settle(); const { a, b } = answerOf(id, "trade"); says(p, ASK[questionOf(id)], ASK[a], ASK[b]); const go = BOOK[id].go; if (go) assert.equal(p.find(ASK[go.word])?.getAttribute("href"), go.href, id); } assert.deepEqual(p.asked(), []); });
  });
  it("a slip is a question: it is answered, it takes the place of the last one in the address, and there is something to ask next", () => visit("/create#ask", { kept: {} }, async (p) => {
    const long = window.history.length; await p.press(ASK.qLose); assert.equal(at(), "/create#ask-lose"); assert.equal(window.history.length, long); says(p, ASK.aLose, ASK.bLose); never(p, ASK.aHere);
    const next = slips(p).map((s) => s.textContent); assert.equal(next.length, 3); assert.ok(!next.includes(ASK.qLose)); await p.press(next[0]!); assert.ok(!slips(p).some((s) => s.textContent === ASK.qLose), "what was asked already does not come again at once");
  }));
  it("somebody writes it in their own words, and none of them leave this page", () => visit("/create#ask", { kept: {} }, async (p) => {
    const before = p.sent.length; await write(p, "can u steal my money??"); await p.press(ASK.send); assert.equal(at(), "/create#ask-whose"); says(p, ASK.qWhose, ASK.aWhose, ASK.bWhose);
    assert.equal(p.sent.length, before, "a question went over the line"); assert.doesNotMatch(window.location.href, /steal/); assert.equal(p.container.querySelector<HTMLInputElement>(".fi-ask-line input, .fi-ask-line textarea")!.value, ""); for (let i = 0; i < localStorage.length; i++) assert.doesNotMatch(localStorage.getItem(localStorage.key(i)!)!, /steal/);
  }));
  it("what it doesn't know it says, with their own words, a person to write to and something else to ask", () => visit("/create#ask", { kept: {} }, async (p) => {
    await write(p, "what is the weather in Paris"); await p.press(ASK.send); assert.equal(at(), "/create#ask"); says(p, "“what is the weather in Paris”", ASK.aNone, ASK.bNone); assert.equal(p.find(ASK.goMail)?.getAttribute("href"), "mailto:support@merrymen.dev"); assert.equal(slips(p).length, 3); never(p, ASK.aHere);
  }));
  it("while somebody writes, what they mean lies there already, and one touch asks it", () => visit("/create#ask", { kept: {} }, async (p) => {
    const before = p.sent.length; await write(p, "how do i get my money bac"); assert.equal(slips(p)[0]!.textContent, ASK.qOut); assert.equal(at(), "/create#ask"); await p.press(ASK.qOut); assert.equal(at(), "/create#ask-out"); says(p, ASK.aOut); assert.equal(p.sent.length, before); await write(p, "xq"); assert.ok(slips(p).length === 3);
  }));
  it("whoever came by the quill has the caret in the line, and nobody else gets a keyboard", async () => {
    await visit("/create#ask", { kept: {} }, () => { assert.notEqual(document.activeElement?.id, LINE); }); await visit("/create#ask", { kept: {}, before: () => readyToWrite() }, (p) => { assert.equal(document.activeElement?.id, LINE); assert.equal(p.container.querySelectorAll(`#${LINE}`).length, 1); });
  });
  it("a phone's keyboard covers neither the line nor what it seems to mean, and a slip can be pressed without the caret leaving first", () => visit("/create#ask", { kept: {}, height: 664 }, async (p) => {
    const own = window as unknown as { EventTarget: typeof EventTarget; Event: typeof Event; MouseEvent: typeof MouseEvent }, view = new own.EventTarget(); let covers = 0;
    for (const [k, get] of Object.entries<() => number>({ height: () => 664 - covers, offsetTop: () => 0, scale: () => 1 })) Object.defineProperty(view, k, { get }); Object.defineProperty(window, "visualViewport", { value: view, configurable: true });
    const line = document.getElementById(LINE)!, risen = () => p.container.querySelector(".fi-sky-ask")!.classList.contains("is-under"), wait = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    await act(async () => { line.focus(); }); await wait(); assert.equal(risen(), false, "a keyboard that is no part of the window covers nothing");
    covers = 300; await act(async () => { view.dispatchEvent(new own.Event("resize")); }); await wait(); assert.equal(risen(), true);
    const down = new own.MouseEvent("mousedown", { bubbles: true, cancelable: true }); await act(async () => { slips(p)[0]!.dispatchEvent(down); }); assert.equal(down.defaultPrevented, true); assert.equal(document.activeElement, line);
    await p.press(slips(p)[0]!.textContent!); await wait(); assert.notEqual(document.activeElement, line); assert.equal(risen(), false); assert.match(at(), /^\/create#ask-/);
  }));
  it("nothing written, nothing asked", () => visit("/create#ask", { kept: {} }, async (p) => { await write(p, "   "); await p.press(ASK.send); says(p, ASK.aHere); never(p, ASK.aNone); }));
  it("all questions stand in one list, each once", () => visit("/create#ask", { kept: {} }, async (p) => {
    assert.equal(p.container.querySelector(".fi-all"), null); await p.press(ASK.all); for (const g of [ASK.gMe, ASK.gMoney, ASK.gSafe, ASK.gHouse]) { assert.equal(p.find(g)?.getAttribute("aria-expanded"), "false"); await p.press(g); } const all = [...p.container.querySelectorAll(".fi-all li")].map((e) => e.textContent); assert.equal(new Set(all).size, all.length); for (const id of IDS) if (!["hi", "thanks", "joke", "like", "rude"].includes(id)) assert.ok(all.includes(ASK[questionOf(id)]), id); await p.press(ASK.qTax); says(p, ASK.aTax); assert.equal(p.container.querySelector(".fi-all"), null);
  }));
  it("when it starts to trade is what Merrymen says today, and nothing where nobody could read it", async () => {
    await visit("/create#ask-start", { kept: {}, opening: "trade" }, (p) => { says(p, ASK.aStart); never(p, ASK.aStartHeld, ASK.aStartUnread); });
    for (const opening of ["held", "observe", "paper", "exits-only"]) await visit("/create#ask-start", { kept: {}, opening }, (p) => { says(p, ASK.aStartHeld, ASK.bStartHeld); never(p, ASK.aStart); });
    await visit("/create#ask-start", { kept: {}, opening: "" }, (p) => { says(p, ASK.aStartUnread, ASK.bStartUnread); never(p, ASK.aStart, ASK.aStartHeld); });
  });
  it("from the sign beside them one asks, and goes on where one was", () => visit("/create#number", { kept: { step: "number", number: 25 }, ...SIGNED }, async (p) => {
    says(p, FIRST.nHead.replace("{name}", "Moss")); await p.press(FIRST.askMe); assert.equal(at(), "/create#ask"); await settle(20); assert.deepEqual(slips(p).map((s) => s.textContent), [ASK.qNumber, ASK.qLimit, ASK.qBegin]); never(p, FIRST.nHead.replace("{name}", "Moss"));
    await p.press(ASK.qNumber); assert.equal(at(), "/create#ask-number"); assert.equal((JSON.parse(localStorage.getItem(FIRST_KEY)!) as Kept).number, 25); assert.deepEqual(hand.signed, []); assert.deepEqual(p.asked(), []);
  }));
  it("whoever came straight to a question goes on to their step", () => visit("/create#ask-cost", { kept: { step: "number", number: 25 }, ...SIGNED }, async (p) => { says(p, ASK.aCost); await p.press(ASK.goOn); assert.equal(at(), "/create#number"); says(p, FIRST.nHead.replace("{name}", "Moss")); }));
  it("a question that doesn't exist, or one made up in an address, is the talk itself", async () => { for (const x of ["nothing", "__proto__", "constructor"]) await visit(`/create#ask-${x}`, { kept: {} }, (p) => says(p, ASK.head, ASK.aHere)); });
  it("in the lowest window and beside the picture everything is said too", async () => { await visit("/create#ask-limit", { kept: {}, height: 553 }, (p) => { says(p, ASK.qLimit, ASK.aLimit, ASK.bLimit); assert.equal(p.container.querySelector(".finsky"), null); }); await visit("/create#ask-limit", { kept: {}, wide: true }, (p) => { says(p, ASK.qLimit, ASK.aLimit, ASK.bLimit); assert.equal(slips(p).length, 4); }); });
  it("with large letters it stands on the hill, where it has room to grow", async () => {
    const said = (p: Page) => p.container.querySelector(".fi-said")?.textContent ?? null, inTheSky = (p: Page) => !!p.container.querySelector(".fi-sky-ask");
    await visit("/create#ask-lose", { kept: {}, height: 844 }, (p) => { assert.equal(said(p), null); assert.ok(inTheSky(p)); }); await visit("/create#ask-lose", { kept: {}, height: 844, before: largeLetters }, (p) => { assert.equal(said(p), ASK.aLose); assert.ok(!inTheSky(p)); says(p, ASK.qLose, ASK.bLose); });
  });
  it("wakes up as the server sent it", () => visit("/create#ask-lose", { sent: true }, (p) => { assert.deepEqual(p.broken, []); says(p, ASK.aLose); }));
});

describe("asking aloud", () => {
  type Fake = { started: number; stopped: number; lang: string; onresult?: (e: unknown) => void; onerror?: (e: unknown) => void; onend?: () => void };
  const ear = () => { const f: Fake = { started: 0, stopped: 0, lang: "" }; class Hearer { start() { f.started++; Object.defineProperties(f, { onresult: { configurable: true, value: (this as unknown as Fake).onresult }, onerror: { configurable: true, value: (this as unknown as Fake).onerror }, onend: { configurable: true, value: (this as unknown as Fake).onend } }); } stop() { f.stopped++; f.onend?.(); } abort() { f.onend?.(); } } return { f, before: () => { (window as unknown as Record<string, unknown>).webkitSpeechRecognition = Hearer; } }; };
  const heard = (words: string) => ({ results: [Object.assign([{ transcript: words }], { isFinal: true })] });
  it("there is no horn where the browser has no ear", () => visit("/create#ask", { kept: {} }, (p) => { assert.equal(p.find(ASK.hear), null); }));
  it("nor in our own phone apps, whatever the browser in them can do", async () => { for (const mark of ["Safari/537.36 MerrymenAndroid/1 MerrymenShell/1 (android; 1.0.0)", "Mobile/15E148 MerrymenShell/1 (ios; 1.0.0)"]) { const { before } = ear(); await visit("/create#ask", { kept: {}, before: () => { before(); Object.defineProperty(navigator, "userAgent", { configurable: true, value: `Mozilla/5.0 ${mark}` }); } }, (p) => { assert.equal(p.find(ASK.hear), null, mark); }); } });
  it("before the first time it says who gets the sound, and hears nothing until that is allowed", async () => { const { f, before } = ear(); await visit("/create#ask", { kept: {}, before }, async (p) => {
    await p.press(ASK.hear); assert.equal(f.started, 0); says(p, ASK.hearConsent); await p.press(ASK.hearNo); assert.equal(f.started, 0); never(p, ASK.hearConsent); await p.press(ASK.hear); await p.press(ASK.hearYes); assert.equal(f.started, 1); assert.ok(p.find(ASK.hearEnd));
    await act(async () => { f.onresult!(heard("how do I stop you")); f.onend!(); }); await settle(); assert.equal(at(), "/create#ask-stop"); says(p, ASK.aStop); assert.deepEqual(p.asked(), []); await p.press(ASK.hear); assert.equal(f.started, 2, "it was allowed once, that is enough");
  }); });
  it("where it is not let in, or hears nothing, one can write instead", async () => { for (const [error, words] of [["not-allowed", ASK.hearRefused], ["network", ASK.hearRefused], ["no-speech", ASK.hearNothing]] as const) { const { f, before } = ear(); await visit("/create#ask", { kept: {}, before: () => { before(); localStorage.setItem("merrymen.ask.ear", "1"); } }, async (p) => { await p.press(ASK.hear); await act(async () => { f.onerror!({ error }); f.onend!(); }); says(p, words); assert.ok(p.find(ASK.hear)); assert.ok(p.container.querySelector(".fi-ask-line input, .fi-ask-line textarea")); }); } });
});

describe("Home of somebody who has none", () => {
  const home = (o: { wide?: boolean }, look: (p: Page) => Promise<void> | void) => (async () => { const p = await open("/home", Visitor, {}, { wide: o.wide, answer: () => null }); try { await settle(); await look(p); } finally { await p.done(); } })();
  it("what a friend would ask leads to whoever is about to be theirs, and the answer there says it all", async () => {
    await home({}, (p) => { for (const [q, id] of [["vQWhat", "what"], ["vQCost", "cost"], ["vQWhose", "whose"], ["vQStop", "stop"], ["vQWrong", "lose"]] as const) assert.equal(p.find(FIRST[q])?.getAttribute("href"), `/create#ask-${id}`); assert.ok(p.find(FIRST.askMe)); });
    await home({ wide: true }, (p) => { assert.equal(p.find(FIRST.vAsk)?.getAttribute("href"), "/create#ask"); assert.ok(p.find(FIRST.askMe)); });
  });
});
