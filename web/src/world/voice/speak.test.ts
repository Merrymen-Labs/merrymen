/** WHO SPEAKS WHEN, AND WHAT MAKES THEM FALL SILENT. With files that are made up; the recorded ones are held in files.test.ts. */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { act, createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { Bubble, play, setSound } from "../kit";
import { forgetSoundForTest } from "../kit/sound";
import { wait } from "../kit/test-hand";
import { forgetVoicesForTest, tableForTest } from "./player";
import { babble, giggle, hush, mouth, rest, shout, silence, speaker, spoken, utter } from "./speak";
import { testEngine, testVoice, type TestEngine } from "./test-engine";
import type { Utter, Voice } from "./types";

const HEY = "Hey there, stop that now.", TWO = "And this is another one.", WORDS = { [HEY]: { secs: 0.7, words: [0, 0.12, 0.3, 0.42, 0.55] }, [TWO]: { secs: 0.4, words: [0, 0.08, 0.16, 0.24, 0.32] } };
type Page = Awaited<ReturnType<typeof testDom>>;
let e: TestEngine | null = null, page: Page | null = null;
const touch = (yes = true) => Object.defineProperty((page!.dom.window as unknown as { navigator: object }).navigator, "userActivation", { configurable: true, value: { hasBeenActive: yes, isActive: yes } });
/** A page, an engine and Robin, whose sounds are as short as these. */
async function start(o: { on?: boolean; touched?: boolean; same?: Record<string, Utter>; more?: (e: TestEngine) => void } = {}): Promise<{ e: TestEngine; v: Voice; page: Page }> {
  page = await testDom(); e = testEngine(); touch(o.touched ?? true); if (o.on ?? true) page.dom.window.localStorage.setItem("merrymen.sound", "on");
  const v = testVoice(e, "robin", { hm: [0.1, 0.1], oh: [0.25], laugh: [0.3, 0.3, 0.3], yell: [0.4], oof: [0.15], hum: [0.8], sneeze: [[0.3, 0.1]], giggle: [0.2], whoa: [0.2] }, WORDS, o.same); o.more?.(e); tableForTest("robin", v); return { e, v, page };
}
afterEach(async () => { hush(); forgetSoundForTest(); forgetVoicesForTest(); e?.away(); await page?.close(); e = page = null; });
/** Robin stands there, the page was touched, and the player has come. */
async function ready() { speaker("robin"); play("tick"); utter("hm"); await wait(30); assert.equal(e!.heard.length, 0); }
const names = () => e!.heard.map((q) => q.file.replace("test:robin/", "").replace(/-\d$/, ""));

test("with sound off nothing is fetched, no engine is made and nobody is heard, and what is said is still written", async () => {
  const { e } = await start({ on: false }); speaker("robin"); assert.equal(utter("laugh"), false); shout("Got it!", "laugh"); giggle(); let letters = 0, ended = 0; babble(HEY, { pace: 0.02, onSyllable: () => { letters++; }, onEnd: () => { ended++; } }); await wait(700);
  assert.deepEqual([e.engines, e.fetched.length, e.heard.length], [0, 0, 0]); assert.ok(letters >= 5); assert.equal(ended, 1); assert.equal(mouth(), -1);
});

test("before the first touch nobody is heard either, and the first touch is answered", async () => {
  const { e } = await start({ touched: false }); speaker("robin"); await wait(480); utter("laugh"); babble(HEY); await wait(120); assert.equal(e.engines, 0); assert.equal(e.heard.length, 0);
  touch(); hush(); assert.equal(utter("hm"), true); await wait(60); assert.deepEqual(names(), ["hm"]);
});

test("a sentence that was recorded is spoken, and its words come when they are heard; then all of it stands there", async () => {
  const { e } = await start(); await ready(); const at: [string, number][] = []; let ended = 0; const t0 = e.now();
  babble(HEY, { onSyllable: (from, len) => at.push([HEY.slice(from, from + len), e.now() - t0]), onEnd: () => { ended++; } }); await wait(400); assert.equal(ended, 0); assert.ok(mouth() > 0.3, "the mouth goes with what is heard"); await wait(600);
  assert.deepEqual(at.map((x) => x[0]), ["Hey", "there,", "stop", "that", "now."]); assert.equal(ended, 1); assert.equal(e.heard.length, 1); assert.equal(mouth(), -1);
  const from = e.heard[0]!.from - t0; WORDS[HEY]!.words.forEach((w, i) => assert.ok(Math.abs(at[i]![1] - from - w) < 0.09, `"${at[i]![0]}" at ${at[i]![1].toFixed(2)}, spoken at ${(from + w).toFixed(2)}`));
});

test("whoever is about to say something keeps their mouth shut until they do, and the next one waits until it is said", async () => {
  const { e } = await start({ more: (q) => { q.slow = 0.25; } }); await ready(); let done = 0; babble(HEY, { patience: 1.2 }); void spoken().then(() => { done = e.now(); }); await wait(120); assert.equal(e.heard.length, 0); assert.equal(mouth(), 0, "no silent chatter before the voice");
  await wait(1200); assert.equal(e.heard.length, 1); assert.equal(mouth(), -1); assert.ok(done >= e.heard[0]!.to - 0.05, "it was over when it was said"); const t = e.now(); await spoken(); assert.ok(e.now() - t < 0.05, "where nobody speaks nobody waits");
});

test("what stands in the bubble is what is said, word for word, in the tempo of the voice", async () => {
  const { page, e } = await start(); await ready(); let ended = 0; await page.render(h(Bubble, { onEnd: () => { ended++; }, children: HEY })); await wait(330);
  const on = () => [...page.container.querySelectorAll(".mw-bubble-on")].map((q) => q.textContent), all = [...page.container.querySelectorAll(".mw-bubble-w")].map((q) => q.textContent); assert.deepEqual(all, HEY.split(" ")); assert.ok(on().length >= 2 && on().length <= 4, `not all of it yet, not none of it: ${on().join(" ")}`);
  await wait(620); assert.deepEqual(on(), HEY.split(" ")); assert.equal(ended, 1); assert.deepEqual(e.heard.map((q) => q.file), ["test:robin/line-1"]);
});

test("one at a time: a new sentence stops the one before, and nothing is ever heard over anything", async () => {
  const { e } = await start(); await ready(); let first = 0, second = 0; babble(HEY, { onEnd: () => { first++; } }); await wait(200); babble(TWO, { onEnd: () => { second++; } }); await wait(80); for (const k of ["hm", "laugh", "oh", "hum"] as const) { assert.equal(utter(k), false, `${k} waits its turn`); }
  await wait(600); assert.equal(first, 0, "whoever is stopped by the next one does not say that they are done"); assert.equal(second, 1); assert.equal(e.heard.length, 2); e.alone();
});

test("what happens to the body goes before what is said, and what is said waits for it", async () => {
  const { e } = await start(); await ready(); let ended = 0; babble(HEY, { onEnd: () => { ended++; } }); await wait(380); assert.equal(utter("yell"), true); await wait(120); assert.equal(ended, 1, "the words stand there whole"); babble(TWO); await wait(900);
  assert.deepEqual(names(), ["line", "yell", "line"]); e.alone(); const [, yell, line] = e.heard; assert.ok(line!.from >= yell!.to - 0.02, "nobody talks over their own yell");
});

test("a small remark gives way to a sentence, and a sentence nobody recorded gets one, not a second one right after", async () => {
  const { e } = await start(); await ready(); utter("hm"); babble(HEY); await wait(900); assert.equal(names().at(-1), "line"); e.alone(); const n = e.heard.length;
  let letters = 0; babble("Nobody has ever said this!", { pace: 0.05, onSyllable: () => { letters++; } }); await wait(500); assert.equal(e.heard.length, n, "somebody was heard only just now"); assert.ok(letters >= 5, "it is written all the same");
});

test("a laugh that is on its way is not pushed aside by the small sound for a sentence nobody recorded", async () => {
  const { e } = await start(); await ready(); utter("giggle"); babble("Nobody has ever said this!", { pace: 0.05 }); await wait(400); assert.deepEqual(names(), ["giggle"]);
});

test("somebody nobody has heard for a while lets out one small sound with a new sentence, and only one", async () => {
  const { e } = await start(); await ready(); babble("Nobody has ever said this!", { pace: 0.05 }); await wait(500); assert.deepEqual(names(), ["oh"]);
});

for (const [why, on, off] of [
  ["a question is open", () => { const d = page!.dom.window.document.createElement("dialog"); d.setAttribute("open", ""); page!.dom.window.document.body.append(d); return () => d.remove(); }, null],
  ["the tab is hidden", () => { const d = page!.dom.window.document; Object.defineProperty(d, "hidden", { configurable: true, value: true }); d.dispatchEvent(new page!.dom.window.Event("visibilitychange")); return () => Object.defineProperty(d, "hidden", { configurable: true, value: false }); }, null],
  ["everything is being stopped, or somebody holds the horn", () => silence(), null],
  ["sound is switched off", () => { setSound(false); return () => { setSound(true); }; }, null],
] as const) test(`whoever speaks falls silent at once when ${why}, and nobody begins`, async () => {
  void off; const { e } = await start(); await ready(); let ended = 0; babble(HEY, { onEnd: () => { ended++; } }); await wait(150); assert.equal(e.heard.length, 1); assert.ok(e.heard[0]!.to - e.now() > 0.3);
  const again = on(), at = e.now(); await wait(160); assert.ok(e.heard[0]!.to - at < 0.3, `it went on for ${(e.heard[0]!.to - at).toFixed(2)} s`); assert.equal(ended, 1, "what was being said stands there whole"); assert.equal(mouth(), -1);
  assert.equal(utter("yell"), false); shout("Got it!", "laugh"); let letters = 0; babble(TWO, { pace: 0.02, onSyllable: () => { letters++; } }); await wait(420); assert.equal(e.heard.length, 1); assert.ok(letters >= 4, "it is written");
  again(); await wait(20); assert.equal(utter("hm"), true, "and afterwards they may again"); await wait(40); assert.equal(e.heard.length, 2);
});

test("nobody hears the same take twice running, and a sneeze bursts when the picture does", async () => {
  const { e } = await start(); await ready(); for (let i = 0; i < 5; i++) { utter("laugh"); await wait(330); } const l = e.heard.map((q) => q.file); assert.equal(l.length, 5); l.forEach((f, i) => assert.notEqual(f, l[i - 1]));
  const at = e.now(); utter("sneeze", { hit: 0.4 }); await wait(500); const s = e.heard.at(-1)!; assert.match(s.file, /sneeze/); assert.ok(Math.abs(s.from + 0.1 - at - 0.4) < 0.05, `it bursts after ${(s.from + 0.1 - at).toFixed(2)} s`);
});

test("what nobody asked for is soft, gives way to everything, ends with what he was doing, and is not made for an empty chair", async () => {
  const { e, page } = await start(); await ready(); page.dom.window.dispatchEvent(new page.dom.window.Event("pointerdown")); assert.equal(utter("hum", { idle: true }), true); await wait(60); assert.ok(e.heard[0]!.loud < 0.7, "softer than anything somebody asked for"); assert.equal(utter("hum", { idle: true }), false);
  assert.equal(utter("hm"), true); await wait(60); assert.deepEqual(names(), ["hum", "hm"]); e.alone(); await wait(150); utter("hum", { idle: true }); await wait(50); const at = e.now(); rest(); await wait(20); assert.ok(e.heard.at(-1)!.to - at < 0.25);
  const real = performance.now; try { const now = real.call(performance); performance.now = () => now + 400_000; assert.equal(utter("hum", { idle: true }), false, "nobody has touched anything for minutes"); assert.equal(utter("sneeze", { idle: true, hit: 0.4 }), false); } finally { performance.now = real; }
});

test("a written yell is the yell itself; a big word nobody recorded gets the sound that means the same; and somebody else is not heard in this voice", async () => {
  const { e } = await start({ same: { "Waaah!": "yell" } }); await ready(); let letters = 0; babble("Waaah!", { pace: 0.05, onSyllable: () => { letters++; } }); await wait(460); assert.deepEqual(names(), ["yell"]); assert.ok(letters > 0);
  shout("¡Lo tengo!", "whoa"); await wait(260); assert.equal(names().at(-1), "whoa"); const n = e.heard.length; tableForTest("john", testVoice(e, "john", { hm: [0.1] })); babble(HEY, { body: "john", pace: 0.02 }); await wait(300); assert.ok(!e.heard.slice(n).some((q) => q.file.startsWith("test:robin")), "John has never said this, and Robin does not say it for him");
});

test("a recording that does not come in time is not waited for, and does not come late", async () => {
  const { e } = await start(), slow = globalThis.fetch; globalThis.fetch = (async (u: string) => { await new Promise((r) => setTimeout(r, 600)); return slow(u); }) as typeof fetch;
  speaker("robin"); play("tick"); await act(async () => {}); let letters = 0; babble(HEY, { pace: 0.02, onSyllable: () => { letters++; } }); await wait(560); assert.ok(letters >= 5, "the words are written without it"); await wait(500); assert.equal(e.heard.filter((q) => /line/.test(q.file)).length, 0); globalThis.fetch = slow;
});

test("whoever stands there now is heard, and whoever stood there before stops", async () => {
  const { e } = await start(); tableForTest("wren", testVoice(e, "wren", { hm: [0.1] })); await ready(); babble(HEY); await wait(120); const at = e.now(); speaker("wren"); await wait(120); assert.ok(e.heard[0]!.to - at < 0.2); assert.equal(utter("hm"), true); await wait(50); assert.equal(e.heard.at(-1)!.file, "test:wren/hm-1");
});
