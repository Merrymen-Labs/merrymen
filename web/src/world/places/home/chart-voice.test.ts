import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { act, createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { Framed, OwnerIs } from "../../frame/frame";
import { hush, setSound, silence, speaker } from "../../kit";
import { forgetSoundForTest } from "../../kit/sound";
import { wait } from "../../kit/test-hand";
import { forgetAllowedForTest } from "../../voice/allowed";
import { forgetLiveForTest } from "../../voice/live";
import { forgetVoicesForTest, tableForTest } from "../../voice/player";
import { testEngine, testVoice, type TestEngine } from "../../voice/test-engine";
import { Speak, sayOf } from "../../words";
import { chartCopy } from "./chart-reply";
import { CHART } from "./words-chart";
import { CHART_STEP } from "../../logic/chart-reading";
import { ChartVoice } from "./chart-voice";

const chart = "Pepe (per 1,000) closed at $0.007884. Up 3.9% in 24 hours.";
const doge = "Dogecoin closed at $0.136650. Up 3.9% in 24 hours.";
let ui: ReturnType<typeof testDom>, e: TestEngine;
const storage = () => ui.dom.window.localStorage;
const page = (text: string | null = chart, visit = text) => ui.render(h(Speak, { tongue: null, children: h(Framed, {
  perps: false, solana: false, children: h(OwnerIs, { shell: { mineSlug: "robin" } as never,
    children: h(ChartVoice, { key: visit, text }) }),
}) }));
const asked = () => e.asked.filter(x => x !== "GET");
const until = async (predicate: () => boolean) => {
  for (let i = 0; i < 80 && !predicate(); i++) await wait(10);
  assert.ok(predicate());
};
const on = () => Response.json({ on: true, service: "ElevenLabs", why: null });

beforeEach(() => {
  ui = testDom();
  e = testEngine();
  Object.defineProperty(ui.dom.window.navigator, "userActivation", { configurable: true, value: { hasBeenActive: true, isActive: true } });
  storage().setItem("merrymen.sound", "on");
  storage().setItem("merrymen.speak", "ElevenLabs");
  e.server = init => init?.method === "POST" ? e.voiced(.25, [0, 100, 200]) : on();
  tableForTest("robin", testVoice(e, "robin", { hm: [.1], mmm: [.1], hmm: [.1], oh: [.1] }));
  speaker("robin");
});
afterEach(async () => {
  await ui.close();
  hush(); forgetSoundForTest(); forgetVoicesForTest(); forgetLiveForTest(); forgetAllowedForTest(); e.away();
});
it("checks both consents when the powered speaker is still cold, once per visit", async () => {
  await page();
  await until(() => e.heard.length === 1);
  await page();
  await wait(650);
  assert.deepEqual(asked(), ["Pepe (per 1,000) closed at $0.007884.", "Up 3.9% in 24 hours."]);
  assert.deepEqual(e.heard.map(x => x.file), ["made-1", "made-2"]);
  e.alone();
});
it("makes no request for a reading with missing or mismatched consent", async () => {
  storage().removeItem("merrymen.speak");
  await page();
  await wait(100);
  assert.deepEqual(e.asked, []);
  storage().setItem("merrymen.speak", "Another service");
  await page(doge);
  await wait(100);
  assert.deepEqual(asked(), []);
  assert.deepEqual(e.heard, []);
});
it("does not speak over a hold or ask for sound while muted", async () => {
  const release = silence();
  try { await page(); await wait(50); } finally { release(); }
  await act(async () => { setSound(false); });
  await page(doge);
  await wait(120);
  assert.deepEqual(asked(), []);
  assert.deepEqual(e.heard, []);
});
it("a late service check cannot start a page the owner already left", async () => {
  let resolve!: (r: Response) => void;
  e.server = init => init?.method === "POST" ? e.voiced(.2, [0]) : new Promise(r => { resolve = r; });
  await page();
  await until(() => e.asked.includes("GET"));
  await ui.render(null);
  resolve(on());
  await wait(100);
  assert.deepEqual(asked(), []);
  assert.deepEqual(e.heard, []);
});
it("changing the market interrupts a reading and never resumes its tail", async () => {
  await page();
  await until(() => e.heard.length === 1);
  await page(doge);
  await wait(800);
  const heard = e.heard.map(x => asked()[Number(x.file.split("-")[1]) - 1]);
  assert.deepEqual(heard, ["Pepe (per 1,000) closed at $0.007884.", "Dogecoin closed at $0.136650.", "Up 3.9% in 24 hours."]);
  assert.ok(e.heard[0]!.to - e.heard[0]!.from < .24);
  e.alone();
});
it("muting then turning sound on never resumes the chart on its own", async () => {
  await page();
  await until(() => e.heard.length === 1);
  await act(async () => { setSound(false); });
  await wait(50);
  await act(async () => { setSound(true); });
  await wait(680);
  assert.equal(e.heard.filter(x => x.file.startsWith("made-")).length, 1);
});

it("touching the agent while the answer loads cancels even its first sentence", async () => {
  let resolve!: (r: Response) => void;
  e.server = init => init?.method === "POST" ? e.voiced(.2, [0]) : new Promise(r => { resolve = r; });
  await page();
  await until(() => e.asked.includes("GET"));
  const d = ui.dom.window.document;
  const face = d.body.appendChild(d.createElement("div"));
  face.className = "fglass";
  await act(async () => { face.dispatchEvent(new ui.dom.window.Event("pointerdown", { bubbles: true })); });
  resolve(on());
  await wait(150);
  assert.deepEqual(asked(), []);
  assert.deepEqual(e.heard, []);
});

it("the whole answer is heard to its last sentence: the lean, how often that was right, then the two places", async () => {
  const bars = Array.from({ length: 180 }, (_, i) => { const at = (k: number) => 60_000 + 2_000 * Math.sin(k / 6), open = at(i - 1), close = at(i); return { timeMs: i * CHART_STEP, open, close, low: Math.min(open, close) - 90, high: Math.max(open, close) + 90 }; });
  const speech = chartCopy({ bars, asOfMs: bars.length * CHART_STEP, late: false }, "HYPE", true, sayOf(CHART)).speech!;
  assert.match(speech, /^I'd (lean long on|lean short on|wait with) Hyperliquid\. (The last weeks don't agree with each other\. )?Reading it this way was right on \d+ of \d+ days\. (That is no better than tossing a coin\. )?Long from \$[\d,]+ to \$[\d,]+\. Below \$[\d,]+ I was wrong\. Short from \$[\d,]+ to \$[\d,]+\. Above \$[\d,]+ I was wrong\.$/); assert.doesNotMatch(speech, /[–—]| - /);
  await page(speech);
  const heard = () => e.heard.map(x => asked()[Number(x.file.slice(5)) - 1]).join(" ");
  for (let i = 0; i < 100 && heard() !== speech; i++) await wait(20);
  await wait(300);
  assert.equal(heard(), speech);
  e.alone();
});

it("Escape stops the voice and the page stays; after that Escape is a key like any other", async () => {
  await page();
  await until(() => e.heard.length === 1);
  const press = async () => { const k = new ui.dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }); await act(async () => { ui.dom.window.document.body.dispatchEvent(k); }); return k.defaultPrevented; };
  assert.equal(await press(), true);
  await wait(700);
  assert.equal(e.heard.length, 1);
  assert.ok(e.heard[0]!.to - e.heard[0]!.from < .24, "in the middle of its first sentence");
  assert.equal(await press(), false);
});

it("prices that come new while the page is open are not read out a second time, and what is old is not read at all", async () => {
  await page(null, "visit");
  await wait(120);
  assert.deepEqual(asked(), []);
  await page(chart, "visit");
  await until(() => e.heard.length === 2);
  await wait(300);
  await page(null, "visit");
  await page(doge, "visit");
  await wait(400);
  assert.equal(asked().join(" "), chart);
});

it("an interruption before the quote cancels that visit but leaves the next visit available", async () => {
  await page(null, "waiting");
  const d = ui.dom.window.document;
  const face = d.body.appendChild(d.createElement("div"));
  face.className = "fglass";
  await act(async () => { face.dispatchEvent(new ui.dom.window.Event("pointerdown", { bubbles: true })); });
  await page(chart, "waiting");
  await wait(200);
  assert.deepEqual(asked(), []);
  assert.deepEqual(e.heard, []);
  await page(chart, "fresh");
  await until(() => e.heard.length > 0);
  assert.match(asked()[0]!, /Pepe/);
});

it("a chart that beats the initial speaker to the page is read once when the voice arrives", async () => {
  forgetSoundForTest();
  tableForTest("robin", testVoice(e, "robin", { hm: [.1], mmm: [.1], hmm: [.1] }));
  await page();
  await wait(60);
  assert.deepEqual(asked(), []);
  await act(async () => speaker("robin"));
  await until(() => e.heard.length === 2 && e.heard[1]!.to <= e.now());
  assert.equal(asked().join(" "), chart);
  assert.equal(e.heard.length, 2);
});
