/** An answer that comes word by word: when its big first sentence is drawn, and that nothing of it moves afterwards. */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import type { ChatMessage } from "@/terminal/account";
import { Framed, OwnerIs } from "../../../frame/frame";
import { NowIs } from "../../../frame/now";
import { wait } from "../../../kit/test-hand";
import { Speak } from "../../../words";
import { useWhole } from "./mouth";
import { Newest } from "./thread";

let ui: ReturnType<typeof testDom>; beforeEach(() => { ui = testDom(); }); afterEach(async () => { await ui.close(); });
const said = (text: string): ChatMessage => ({ id: "m1", role: "agent", text, at: 1 } as ChatMessage);
function Talk({ streaming, done }: { streaming: string | null; done?: string }) {
  const now = useWhole(streaming); return h(Newest, { t: { key: "k", atMs: 1, ask: null, pieces: done ? [{ kind: "said", m: said(done) }] : [] }, streaming: now, thinking: !done && now === null, fresh: "m1", name: "Robin", onAgain: () => undefined, onFix() {} });
}
const show = (streaming: string | null, done?: string) => ui.render(h(Speak, { tongue: null, children: h(Framed, { solana: false, perps: false, children: h(OwnerIs, { shell: { chat: { messages: [] } } as never, children: h(NowIs, { value: { s: { kind: "quiet" }, feed: null, nowMs: 1 } as never }, h(Talk, { streaming, done })) }) }) }));
const big = () => ui.container.querySelector(".t-head-in")?.textContent ?? null, rest = () => ui.container.querySelector(".t-rest")?.textContent ?? null, stones = () => !!ui.container.querySelector(".t-thinks"), answer = () => ui.container.querySelector(".t-answer");

describe("an answer on its way", () => {
  it("its first sentence is thought to its end, and then stands there at once, in the letters it keeps", async () => {
    await show("I look for"); assert.equal(big(), null); assert.ok(stones()); await show("I look for coins that people trade."); assert.equal(big(), null, "nobody knows yet whether that was all of it");
    await show("I look for coins that people trade. First"); assert.equal(big(), "I look for coins that people trade."); assert.equal(rest(), "First"); assert.equal(stones(), false); const first = answer(), words = [...ui.container.querySelectorAll(".t-head-in .mw-w")];
    await show("I look for coins that people trade. First I check the pool."); assert.equal(rest(), "First I check the pool."); assert.equal(answer(), first); assert.deepEqual([...ui.container.querySelectorAll(".t-head-in .mw-w")], words, "none of its words is drawn anew");
    await show(null, "I look for coins that people trade. First I check the pool."); assert.equal(answer(), first, "and the whole answer is the same drawing"); assert.equal(first!.hasAttribute("data-slow"), false);
  });
  it("one short sentence is there when it is over", async () => { await show("PEPE it"); assert.ok(stones()); await show(null, "PEPE it is."); assert.equal(big(), "PEPE it is."); assert.equal(rest(), null); });
  it("a list, or a sentence too long to be said big, is read as it comes", async () => { await show("- one"); assert.equal(rest(), "one"); await show(null); await show("word ".repeat(40)); assert.equal(big(), null); assert.match(rest()!, /^word word/); });
  it("a mind that is slow is not waited for", async () => {
    await show("I look"); await act(async () => { await wait(1900); }); assert.equal(big(), "I look"); assert.ok(answer()!.hasAttribute("data-slow")); await show("I look for coins."); assert.equal(big(), "I look for coins.");
    await show(null, "I look for coins."); await show("Again"); assert.ok(stones(), "the next answer is waited for as before");
  });
});
