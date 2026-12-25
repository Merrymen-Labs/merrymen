/**
 * WHEN THE SOUND ENGINE STARTS. With sound switched on in an earlier visit, the first touch after a new load has to start
 * it, whatever is touched, and a phone that put it to sleep in a pocket has to find it awake again. What happened before
 * that is never heard late: a bell rings when the trade lands, or not at all.
 */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { act, createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { forgetSoundForTest, play, setSound, useSound } from "./sound";
import { wait } from "./test-hand";

/** An engine as a browser gives it: asleep at first, and it wakes only when it is asked from a touch that counts. */
function browser() {
  const is = { made: [] as { state: string }[], asked: 0, planned: 0, allowed: false };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} }), node = () => ({ connect() {}, disconnect() {}, gain: param(), frequency: param(), Q: param(), delayTime: param(), type: "", buffer: null, loop: false, start() { is.planned++; }, stop() {} });
  class Fake { state = "suspended"; currentTime = 1; sampleRate = 800; destination = {}; constructor() { is.made.push(this); } createGain = node; createOscillator = node; createBufferSource = node; createBiquadFilter = node; createDelay = node; createDynamicsCompressor = node; createBuffer(_c: number, n: number) { const d = new Float32Array(n); return { getChannelData: () => d }; } resume() { is.asked++; if (!is.allowed) return new Promise<void>(() => {}); this.state = "running"; return Promise.resolve(); } }
  Object.defineProperty(globalThis, "AudioContext", { configurable: true, writable: true, value: Fake }); return is;
}
let page: ReturnType<typeof testDom> | null = null;
/** The page after a new load. `active`: whether the browser says itself that it was touched; older ones do not know. */
async function loaded(on: boolean, active = true) {
  const is = browser(); page = testDom(); if (on) page.dom.window.localStorage.setItem("merrymen.sound", "on");
  if (active) Object.defineProperty((page.dom.window as unknown as { navigator: object }).navigator, "userActivation", { configurable: true, value: { get hasBeenActive() { return is.allowed; } } });
  const Shell = () => h("i", null, String(useSound())); await page.render(h(Shell)); return { is, gesture: async (kind: string, el: Element = page!.dom.window.document.body) => { await act(async () => { el.dispatchEvent(new page!.dom.window.Event(kind, { bubbles: true })); await wait(5); }); } };
}
afterEach(async () => { await page?.close(); page = null; forgetSoundForTest(); delete (globalThis as Record<string, unknown>).AudioContext; });
const KINDS = ["pointerdown", "pointerup", "touchend", "click", "keydown"];

for (const kind of ["pointerup", "touchend", "click"]) test(`on a phone the finger that goes down may not start it yet, its ${kind} does`, async () => {
  const { is, gesture } = await loaded(true); await gesture("pointerdown"); assert.equal(play("bell"), false); is.allowed = true; await gesture(kind); assert.equal(is.made.length, 1); assert.equal(is.made[0]!.state, "running"); assert.equal(play("bell"), true, "and the next one is heard");
});
test("a touch that failed to start it is not the last chance", async () => {
  const { is, gesture } = await loaded(true, false); await gesture("pointerdown"); assert.equal(is.made[0]!.state, "suspended"); await gesture("click"); assert.equal(is.made[0]!.state, "suspended"); is.allowed = true; await gesture("pointerdown"); assert.equal(is.made[0]!.state, "running"); assert.equal(is.made.length, 1, "it is the same one");
});
test("a key starts it too, and so does a press on something that keeps its click to itself", async () => {
  for (const kind of ["keydown", "click"]) { const { is, gesture } = await loaded(true), menu = page!.dom.window.document.createElement("button"); menu.addEventListener("click", (e) => e.stopPropagation()); page!.dom.window.document.body.append(menu); is.allowed = true; await gesture(kind, menu); assert.equal(is.made[0]?.state, "running", kind); await page!.close(); page = null; forgetSoundForTest(); }
});
test("a phone that put it to sleep finds it awake after the next touch, and a bell on a sleeping one is not kept for later", async () => {
  const { is, gesture } = await loaded(true); is.allowed = true; await gesture("click"); assert.equal(play("bell"), true); is.made[0]!.state = "interrupted"; await gesture("touchend"); assert.equal(is.made[0]!.state, "running");
  is.made[0]!.state = "suspended"; is.allowed = false; const planned = is.planned, asked = is.asked; assert.equal(play("bell"), false); assert.equal(is.asked, asked + 1, "it asks for the one after this"); await wait(230); is.allowed = true; await gesture("click"); await wait(20); assert.equal(is.planned, planned, "nobody hears it now");
});
test("a trade that lands before the first touch is not heard, not then and not at the touch", async () => {
  const { is, gesture } = await loaded(true); assert.equal(play("bell"), false); assert.equal(is.made.length, 0); is.allowed = true; await gesture("click"); await wait(20); assert.equal(is.made[0]!.state, "running"); assert.equal(is.planned, 0);
});
test("with sound off a touch starts nothing, and switched off it starts nothing any more", async () => {
  const off = await loaded(false); off.is.allowed = true; for (const k of KINDS) await off.gesture(k); assert.equal(off.is.made.length, 0); await page!.close(); forgetSoundForTest();
  const on = await loaded(true); on.is.allowed = true; await act(async () => { setSound(false); }); for (const k of KINDS) await on.gesture(k); assert.equal(on.is.made.length, 0);
});
