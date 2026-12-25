/** An answer in the talk, said out loud: its first sentence as soon as it is whole, the rest after it, and a list left to the eyes. */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { Framed } from "../../../frame/frame";
import { hush, play, speaker, utter } from "../../../kit";
import { forgetSoundForTest } from "../../../kit/sound";
import { wait } from "../../../kit/test-hand";
import { Speak } from "../../../words";
import { forgetAllowedForTest } from "../../../voice/allowed";
import { forgetLiveForTest } from "../../../voice/live";
import { forgetVoicesForTest, tableForTest } from "../../../voice/player";
import { testEngine, testVoice, type TestEngine } from "../../../voice/test-engine";
import { toTell, useMouth } from "./mouth";

let ui: ReturnType<typeof testDom>, e: TestEngine;
const Says = ({ streaming, whole, asked }: { streaming: string | null; whole: { id: string; text: string } | null; asked: boolean }) => { useMouth(streaming, whole, "robin", asked); return null; };
const show = (streaming: string | null, whole: string | null = null, asked = false) => ui.render(h(Speak, { tongue: null, children: h(Framed, { solana: false, perps: false, children: h(Says, { asked, streaming, whole: whole === null ? null : { id: "m1", text: whole } }) }) }));
const asked = () => e.asked.filter((x) => x !== "GET"), until = async (yes: () => boolean) => { for (let i = 0; i < 120 && !yes(); i++) await wait(10); };

describe("an answer that is said out loud", () => {
  beforeEach(async () => {
    ui = testDom(); e = testEngine(); Object.defineProperty((ui.dom.window as unknown as { navigator: object }).navigator, "userActivation", { configurable: true, value: { hasBeenActive: true, isActive: true } }); ui.dom.window.localStorage.setItem("merrymen.sound", "on"); ui.dom.window.localStorage.setItem("merrymen.speak", "ElevenLabs");
    e.server = (init) => (init?.method === "POST" ? e.voiced(0.25, Array.from({ length: (JSON.parse(String(init.body)) as { text: string }).text.split(" ").length }, (_, i) => i * 10)) : Response.json({ on: true, why: null, service: "ElevenLabs" })); tableForTest("robin", testVoice(e, "robin", { hm: [0.1], mmm: [0.1], hmm: [0.1], oh: [0.1] })); speaker("robin"); play("tick"); utter("hm"); await wait(40); hush(); await wait(5); e.heard.length = 0;
  });
  afterEach(async () => { hush(); forgetSoundForTest(); forgetVoicesForTest(); forgetLiveForTest(); forgetAllowedForTest(); e.away(); await ui.close(); });
  it("begins while the rest is still being thought, and goes on where it stopped", async () => {
    await show("I hold three"); await wait(40); assert.deepEqual(asked(), []); await show("I hold three coins. The"); await until(() => e.heard.length > 0); assert.deepEqual(asked(), ["I hold three coins."]);
    const all = "I hold three coins. The biggest is **PEPE**, and it went up today:\n\n- PEPE, $5\n- WIF, $3\n\nAsk me more."; await show(null, all); await until(() => e.heard.length > 1); await wait(320); assert.deepEqual(asked(), ["I hold three coins.", "The biggest is PEPE, and it went up today:"]); assert.equal(e.heard.length, 2); e.alone();
  });
  it("whoever leaves the talk hears no more of it", async () => { await show(null, "I hold three coins. The biggest is PEPE."); await until(() => e.heard.length > 0); await ui.render(null); await wait(500); assert.equal(e.heard.length, 1); assert.ok(e.heard[0]!.to - e.heard[0]!.from < 0.24, "it stops at once"); });
  it("a new question ends the old answer, and so does something real or a touch on him: the rest of it is not said later", async () => {
    const two = "I hold three coins. The biggest is PEPE.", cut = (i: number) => e.heard[i]!.to - e.heard[i]!.from < 0.24, begins = async (n: number) => { await until(() => e.heard.length > n); await wait(20); };
    await show(null, two); await begins(0); await show(null, two, true); await wait(400); assert.equal(e.heard.length, 1, "a new question"); assert.ok(cut(0));
    await show("None today. The", two, true); await begins(1); hush(); await show(null, "None today. The pool was thin."); await wait(400); assert.equal(e.heard.length, 2, "something real"); assert.ok(cut(1));
  });
  it("a touch on him makes him stop, a touch on the words does not", async () => {
    await show(null, "I hold three coins. The biggest is PEPE."); await until(() => e.heard.length > 0); await wait(20); const d = ui.dom.window.document, touch = (tag: string, name = "") => { const el = d.body.appendChild(d.createElement(tag)); el.className = name; el.dispatchEvent(new ui.dom.window.Event("pointerdown", { bubbles: true })); el.remove(); };
    touch("p"); await wait(20); assert.ok(e.heard[0]!.to > e.now() + 0.05, "he goes on"); touch("div", "fglass"); await wait(400); assert.equal(e.heard.length, 1); assert.ok(e.heard[0]!.to - e.heard[0]!.from < 0.24);
  });
  it("without a yes it is only the small sound, once, as before", async () => { ui.dom.window.localStorage.removeItem("merrymen.speak"); await show("I hold three coins. The"); await show(null, "I hold three coins. The biggest is PEPE."); await wait(400); assert.deepEqual(asked(), []); assert.equal(e.heard.length, 1); });
});
it("what is told in sentences is told, up to the first list, without the signs", () => {
  assert.equal(toTell(["The biggest is **PEPE**.", "It rose.", "1. one", "After."]), "The biggest is PEPE. It rose."); assert.equal(toTell(["- one", "two"]), ""); assert.equal(toTell([]), "");
});
