/** A SENTENCE NOBODY RECORDED: when it may leave, how it is said, and that the words stand there whatever happens to the voice. */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { play } from "../kit";
import { forgetSoundForTest } from "../kit/sound";
import { wait } from "../kit/test-hand";
import { agree, find, forgetAllowedForTest, useAllowed } from "./allowed";
import { forgetLiveForTest, pieces } from "./live";
import { isOwn } from "./own";
import { forgetVoicesForTest, tableForTest } from "./player";
import { babble, hush, mouth, ready, speaker, speaksAll, spoken, utter } from "./speak";
import { testEngine, testVoice, type TestEngine } from "./test-engine";

const KNOWN = "This one was recorded.", NEW = "Bought $5 of PEPE just now.", MS = [0, 80, 160, 200, 260, 320];
type Page = Awaited<ReturnType<typeof testDom>>; let e: TestEngine, page: Page;
const text = (init?: RequestInit) => (JSON.parse(String(init!.body)) as { text: string; figure: string });
const on = (init?: RequestInit) => (init?.method === "POST" ? null : Response.json({ on: true, why: null, service: "ElevenLabs" }));
/** A page that was touched, with sound on, and Robin with one recorded sentence and a small remark. */
async function start(o: { yes?: string | null; lang?: string } = {}) {
  page = await testDom(); e = testEngine(); Object.defineProperty((page.dom.window as unknown as { navigator: object }).navigator, "userActivation", { configurable: true, value: { hasBeenActive: true, isActive: true } }); page.dom.window.localStorage.setItem("merrymen.sound", "on"); if (o.lang) page.dom.window.document.documentElement.lang = o.lang;
  if (o.yes !== null) page.dom.window.localStorage.setItem("merrymen.speak", o.yes ?? "ElevenLabs"); e.server = (init) => on(init) ?? e.voiced(0.4, MS); tableForTest("robin", testVoice(e, "robin", { hm: [0.1], mmm: [0.1], hmm: [0.1], oh: [0.1], yell: [0.2] }, { [KNOWN]: { secs: 0.3, words: [0, 0.05, 0.1, 0.2] } }));
  speaker("robin"); play("tick"); utter("hm"); await wait(40); if (o.yes !== null) await find(); hush(); await wait(5); e.heard.length = 0;
}
const clear = async () => { hush(); forgetSoundForTest(); forgetVoicesForTest(); forgetLiveForTest(); forgetAllowedForTest(); e.away(); await page.close(); };
/** Cleared after each test and not once more after the group: the next one has begun by then. */
const group = (name: string, all: () => void) => describe(name, () => { afterEach(clear); all(); });
/** A server that takes its time. (`wait` is for the test itself: two of them at once confuse React.) */
const late = (ms: number) => new Promise((f) => setTimeout(f, ms));
/** The machine may be busy: a moment is waited for, not guessed. */
const until = async (yes: () => boolean) => { for (let i = 0; i < 80 && !yes(); i++) await wait(10); };
const names = () => e.heard.map((q) => q.file.replace("test:robin/", "").replace(/-\d$/, "")), posts = () => e.asked.filter((x) => x !== "GET");

group("before anything leaves", () => {
  it("without the owner's yes the server is not even asked, and the small sound is there as before", async () => { await start({ yes: null }); babble(NEW, { any: 240, patience: 1, pace: 0.02 }); await wait(300); assert.deepEqual(e.asked, []); assert.equal(speaksAll(), false); assert.equal(e.heard.length, 1); });
  it("a yes to one company is no yes to another", async () => { await start({ yes: "Somebody Else" }); babble(NEW, { any: 240, patience: 1, pace: 0.02 }); await wait(200); assert.deepEqual(e.asked, ["GET"]); assert.equal(speaksAll(), false); });
  it("a server that is off, or not reached, is sent nothing", async () => { await start({ yes: null }); page.dom.window.localStorage.setItem("merrymen.speak", "ElevenLabs"); e.server = () => Response.json({ on: false, why: "speak-off", service: null }); await find(); babble(NEW, { any: 240, pace: 0.02 }); await wait(100); assert.deepEqual(posts(), []); forgetAllowedForTest(); e.server = null; await find(); babble(NEW, { any: 240, pace: 0.02 }); await wait(100); assert.deepEqual(posts(), []); });
  it("a server that could not be reached when the page opened is asked again with the next sentence", async () => { await start({ yes: null }); page.dom.window.localStorage.setItem("merrymen.speak", "ElevenLabs"); babble(NEW, { any: 240, pace: 0.02 }); await wait(60); assert.deepEqual(e.asked, ["GET"]); babble(NEW, { any: 240, patience: 1 }); await until(() => e.heard.length > 1); assert.deepEqual(posts(), [NEW]); assert.equal(names().at(-1), "made"); });
  it("a server whose voice is only resting is asked again after a minute", async () => { await start({ yes: null }); page.dom.window.localStorage.setItem("merrymen.speak", "ElevenLabs"); e.server = () => Response.json({ on: false, why: "speak-resting", service: "ElevenLabs" }); await find(); await find(); assert.deepEqual(e.asked, ["GET"]); assert.equal(speaksAll(), false); e.server = (init) => on(init) ?? e.voiced(0.2, MS); const real = performance.now; performance.now = () => real.call(performance) + 61_000; try { await find(); assert.equal(speaksAll(), true); } finally { performance.now = real; } });
  it("the switch is there only where somebody could give a voice, names them, and keeps the yes with the name", async () => {
    await start({ yes: null }); let seen: ReturnType<typeof useAllowed> | null = null; const Look = () => { seen = useAllowed(); return null; }; await page.render(h(Look)); await wait(20); assert.deepEqual(seen, { service: "ElevenLabs", yes: false });
    assert.equal(agree(true), true); assert.equal(page.dom.window.localStorage.getItem("merrymen.speak"), "ElevenLabs"); assert.equal(speaksAll(), true); agree(false); assert.equal(speaksAll(), false); babble(NEW, { any: 240, pace: 0.02 }); await wait(60); assert.deepEqual(posts(), []);
  });
  it("somebody who has picked another language hears no sentence at all, only the sounds without words, and is not asked about one", async () => {
    await start({ lang: "es" }); let seen: ReturnType<typeof useAllowed> | null = null; const Look = () => { seen = useAllowed(); return null; }; await page.render(h(Look)); await find(); await until(() => seen !== null); assert.deepEqual(seen, { service: null, yes: false }); assert.equal(speaksAll(), false);
    babble(KNOWN, { patience: 1, pace: 0.02 }); await wait(200); ready([NEW], undefined, 240); babble(NEW, { any: 240, patience: 1, pace: 0.02 }); await wait(150); assert.deepEqual(posts(), []); assert.equal(e.heard.length, 1); assert.doesNotMatch(names().join(), /line|made/);
  });
});

group("a sentence that was made just now", () => {
  it("is asked for once, in the voice of whoever stands there, and its words come when they are heard", async () => {
    await start(); let sent: unknown = null; e.server = (init) => { const o = on(init); if (o) return o; sent = text(init); return e.voiced(0.4, MS.map((x) => x + 300)); }; const at: [string, number][] = []; let ended = 0; babble(NEW, { any: 240, patience: 1, onSyllable: (from, len) => at.push([NEW.slice(from, from + len), e.now()]), onEnd: () => { ended++; } });
    let open = -1; await until(() => (open = Math.max(open, mouth())) > 0.3 || ended > 0); assert.ok(open > 0.3, `the mouth goes with it: ${open} ${JSON.stringify([e.now(), e.heard, e.asked, ended, speaksAll()])}`); await until(() => ended > 0); assert.deepEqual(sent, { text: NEW, figure: "robin" }); assert.deepEqual(names(), ["made"]); assert.equal(ended, 1); assert.deepEqual(at.map((x) => x[0]), NEW.split(" ")); const from = e.heard[0]!.from; MS.forEach((ms, i) => assert.ok(at[i]![1] - from - ms / 1000 > -0.04 && at[i]![1] - from - ms / 1000 < 0.2, `${at[i]![0]} at ${(at[i]![1] - from).toFixed(2)}, spoken at ${ms / 1000}: the breath before it is left out`));
    babble(NEW, { any: 240, patience: 1 }); await until(() => e.heard.length > 1); await wait(20); assert.deepEqual(names(), ["made", "made"]); assert.deepEqual(posts(), [NEW], "a second time nobody is asked");
  });
  it("is about as loud as the recorded ones", async () => { await start(); babble(NEW, { any: 240, patience: 1 }); await wait(300); const loud = e.heard[0]!.loud; assert.ok(loud > 0.5 && loud < 0.8, `the made one is at 0.2 where ours are at 0.13: ${loud}`); });
  it("is not asked for where it was recorded, nor where nobody said that it may", async () => { await start(); babble(KNOWN, { any: 240, patience: 1 }); await wait(420); babble("Somebody else said this.", { pace: 0.02 }); await wait(100); assert.deepEqual(posts(), []); assert.equal(names()[0], "line"); });
  it("is fetched ahead when it will be said in a moment", async () => { await start(); e.server = async (init) => on(init) ?? (await late(250), e.voiced(0.2, MS)); ready([NEW], undefined, 240); await wait(300); const t0 = e.now(); babble(NEW, { any: 240, patience: 1 }); await wait(60); assert.deepEqual(names(), ["made"]); assert.ok(e.heard[0]!.from - t0 < 0.05); assert.deepEqual(posts(), [NEW]); });
});

group("a longer one", () => {
  const LONG = "I bought a small piece today. The pool is deep, and more people came in the last hour than in the ten hours before it. I sell when it falls by a tenth. And that is all I have to say about the coin for now, because the rest is for reading.";
  it("comes in pieces, one after the other: the first at once, the next while the first is heard, each word at its place, and one end", async () => {
    await start(); const lead: number[] = []; e.server = (init) => { const o = on(init); if (o) return o; const n = text(init).text.split(" ").length; lead.push(e.now()); return e.voiced(0.3, Array.from({ length: n }, (_, i) => i * 5)); }; const words: string[] = []; let ended = 0, done = 0; babble(LONG, { any: 200, patience: 1, onSyllable: (from, len) => words.push(LONG.slice(from, from + len)), onEnd: () => { ended++; } }); void spoken().then(() => { done = e.now(); });
    await wait(1100); assert.equal(posts().length, 2); assert.equal(posts()[0], "I bought a small piece today."); assert.equal(posts().join(" "), LONG.slice(0, LONG.indexOf(" And that")), "about so many letters, to the end of a sentence"); assert.equal(words.join(" "), posts().join(" ")); assert.equal(ended, 1); e.alone(); assert.ok(lead[1]! < e.heard[0]!.to - 0.1, "the second is on its way while the first is heard"); assert.ok(done >= e.heard[1]!.to - 0.05, "it is over when all of it is said");
  });
  it("whoever interrupts it ends all of it, not only the piece that is heard", async () => { await start(); let ended = 0; babble(LONG, { any: 240, patience: 1, onEnd: () => { ended++; } }); await wait(150); hush(); await wait(700); assert.equal(e.heard.length, 1); assert.equal(ended, 1); assert.equal(mouth(), -1); });
  it("if a later piece does not come, what was said stands and nothing is added to it", async () => { await start(); let n = 0, ended = 0; e.server = (init) => on(init) ?? (++n > 1 ? new Response("{}", { status: 502 }) : e.voiced(0.3, MS)); babble(LONG, { any: 240, patience: 1, onEnd: () => { ended++; } }); await wait(700); assert.deepEqual(names(), ["made"]); assert.equal(ended, 1); });
});

group("when no voice comes", () => {
  it("too late is not at all: the small sound, the words, and nothing more afterwards", async () => { await start(); e.server = async (init) => on(init) ?? (await late(500), e.voiced(0.3, MS)); let ended = 0; babble(NEW, { any: 240, patience: 0.2, pace: 0.02, onEnd: () => { ended++; } }); await wait(900); assert.equal(e.heard.length, 1); assert.doesNotMatch(names()[0]!, /made/); assert.equal(ended, 1); });
  it("a server that has had enough is left alone for as long as it says; a single sentence that is refused says nothing about the next", async () => {
    await start(); let status = 403, wait_ = ""; e.server = (init) => on(init) ?? new Response("{}", { status, headers: wait_ ? { "retry-after": wait_ } : {} }); babble("One.", { any: 240, patience: 0.5, pace: 0.02 }); await wait(60); assert.equal(speaksAll(), true); status = 429; wait_ = "1"; babble("Two.", { any: 240, patience: 0.5, pace: 0.02 }); await wait(60); assert.equal(speaksAll(), false); babble("Three.", { any: 240, pace: 0.02 }); await wait(60); assert.deepEqual(posts(), ["One.", "Two."]); await wait(1000); assert.equal(speaksAll(), true);
  });
  it("signed out, or switched off meanwhile: nobody is asked for a long while", async () => { for (const status of [401, 503]) { await start(); e.server = (init) => on(init) ?? new Response("{}", { status }); babble(NEW, { any: 240, patience: 0.5, pace: 0.02 }); await wait(80); assert.equal(speaksAll(), false); if (status === 401) await clear(); } });
});

describe("how a text is parted", () => {
  const all = (t: string, most = 9_999) => pieces(t, most).map((p) => p.text);
  it("nothing is lost, nothing is too long for the server, and each piece knows how many words stand before it", () => {
    for (const t of ["Yes.", "No end to this one", "Hm. Yes. I think so. It is a good one, and it holds $1.25 more than yesterday.", `${"word ".repeat(130)}end.`, `${"a".repeat(700)}`, "¿Qué? ¡Nada! Hoy no. 今日は何も買いませんでした。静かな一日です。", `One. ${"and so it goes on, ".repeat(40)}until it stops. Then this.`]) {
      const p = pieces(t, 9_999); assert.equal(p.map((x) => x.text).join(" ").replace(/\s/g, ""), t.replace(/\s/g, "")); for (const x of p) { assert.ok(x.text.length <= 300, `${x.text.length}`); assert.equal(x.from <= t.split(/\s+/).length, true); } const w = t.split(/\s+/).filter(Boolean); if (!/[。]|a{99}/.test(t)) for (const x of p) assert.equal(w[x.from], x.text.split(" ")[0]);
    }
  });
  it("a sum, a time and a short word do not end a sentence", () => { assert.deepEqual(all("It cost $1.25 at 9.30 vs. two before."), ["It cost $1.25 at 9.30 vs. two before."]); });
  it("every piece of what a trade says is one the server takes for the agent's own", () => {
    const why = "340 wallets bought in the last hour. The pool is deep, so I can leave when I want."; for (const t of [`Bought $5 of PEPE just now. ${why}`, `Sold $6.10 of SUPERLONGCOIN at 14:10. That is $1.10 more than it cost, before the network fee. ${why}`, `My first. $5 of PEPE. It can fall as well as rise. ${why}`, "Tried to buy SUPERLONGCOIN. It was turned back. It was more than I may spend on one trade.", "The SUPERLONGCOIN trade didn't go through. A small network fee may be gone.", "I was out from yesterday, 14:10 to 15:20. I'm looking again.", "$25 came in. That's money in, not profit."]) for (const p of pieces(t, 240)) assert.ok(isOwn(p.text, [why]), p.text);
  });
});
