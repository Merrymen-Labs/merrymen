/** Which words go to the agent, and which must not: a stop, a yes, and whatever would have to wait. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement as h, useState } from "react";
import type { Proposal } from "@/terminal/chat-controller";
import { testDom } from "@/terminal/test-dom";
import { Framed, OwnerIs } from "../../../frame/frame";
import { Speak } from "../../../words";
import { stopFor, topOf } from "./room";
import { resetWayForTest, useNet, useWay, type Went } from "./way";
import { HOMETALK } from "./words";

let ui: ReturnType<typeof testDom>, way: (text: string, spoken: boolean) => Went, sent: string[], said: { role: string; text: string }[], confirmed: number, chat: { proposal: Proposal | null; sending: boolean; confirming: boolean; draft: string; setProposal(p: Proposal | null): void; set(more: object): void };
const BUY: Proposal = { id: "buy", args: { symbol: "PEPE", usdgAmount: 5 } };
function Talk() {
  const [s, set] = useState({ proposal: null as Proposal | null, sending: false, confirming: false, draft: "" });
  chat = { ...s, set: (more: object) => set((o) => ({ ...o, ...more })), setProposal: (proposal: Proposal | null) => set((o) => ({ ...o, proposal })), setDraft: (f: string | ((d: string) => string)) => set((o) => ({ ...o, draft: typeof f === "string" ? f : f(o.draft) })), say: (m: { role: string; text: string }) => { said.push(m); }, confirm: async () => { confirmed++; } } as never; return h(OwnerIs, { shell: { chat } as never, children: h(Words) });
}
function Words() { way = useWay({ send: async (q) => { sent.push(q); }, name: "Robin" }); useNet(chat as never); return null; }
beforeEach(async () => { ui = testDom(); ui.dom.window.history.replaceState(null, "", "/agent"); sent = []; said = []; confirmed = 0; resetWayForTest(); await ui.render(h(Speak, { tongue: null, children: h(Framed, { solana: false, perps: false, children: h(Talk) }) })); });
afterEach(async () => { await ui.close(); });
const says = async (text: string, spoken = false) => { let went!: Went; await act(async () => { went = way(text, spoken); }); return went; }, set = (more: object) => act(async () => { chat.set(more); }), where = () => ui.dom.window.location.pathname + ui.dom.window.location.hash;

describe("words that do not go to the agent", () => {
  it("stop opens the stop, spoken or written, also while an answer is on its way, and is sent nowhere", async () => {
    for (const [text, spoken] of [["stop", true], ["Stop!", false], ["Robin, stop trading please", true]] as const) { ui.dom.window.history.replaceState(null, "", "/agent"); await set({ sending: true }); assert.equal(await says(text, spoken), "stop"); assert.equal(where(), "/home#stop", text); } assert.deepEqual(sent, []); assert.equal(confirmed, 0);
  });
  it("a yes in words draws no bow: the question stays and says what does", async () => {
    await set({ proposal: BUY }); assert.equal(await says("yes, do it", true), "answered"); assert.equal(said.at(-1)!.text, HOMETALK.spokenYes); assert.equal(await says("ok", false), "answered"); assert.equal(said.at(-1)!.text, HOMETALK.writtenYes); assert.equal(chat.proposal, BUY); assert.equal(confirmed, 0); assert.deepEqual(sent, []);
  });
  it("a no puts the question away", async () => { await set({ proposal: BUY }); await says("no thanks", true); assert.equal(chat.proposal, null); assert.deepEqual(sent, []); });
  it("without a question, yes is a word like any other", async () => { assert.equal(await says("yes"), "sent"); assert.deepEqual(sent, ["yes"]); });
  it("a wish that has to wait for a price or a day is never passed on, and takes an open question with it", async () => {
    await set({ proposal: BUY }); assert.equal(await says("buy nvidia when it falls 3%", true), "answered"); assert.equal(said.at(-1)!.text, HOMETALK.waitBuy); assert.equal(chat.proposal, null); await says("sell half of pepe tomorrow"); assert.equal(said.at(-1)!.text, HOMETALK.laterSell); assert.deepEqual(sent, []);
  });
  it("while an answer is on its way the words stay where they are", async () => { await set({ sending: true, draft: "how are you" }); assert.equal(await says("how are you"), "waits"); assert.equal(chat.draft, "how are you"); assert.deepEqual(sent, []); });
});
describe("the second net", () => {
  it("a question about a price to come is sent, and an order that comes back for it never becomes a card", async () => {
    assert.equal(await says("should I buy pepe if it falls to a cent?"), "sent"); await set({ sending: true }); await set({ sending: false, proposal: BUY }); assert.equal(chat.proposal, null); assert.equal(said.at(-1)!.text, HOMETALK.waitBuy);
  });
  it("it holds for that one answer only, and never for a setting", async () => {
    await says("what if it falls below ten?"); await set({ sending: true }); await set({ sending: false }); await set({ proposal: BUY }); assert.equal(chat.proposal, BUY, "the next order is one"); await set({ proposal: null });
    const change: Proposal = { id: "set-slippage", args: { slippageBps: 50 } }; await says("sell everything if it falls 10%, can you set that?"); await set({ sending: true }); await set({ sending: false, proposal: change }); assert.equal(chat.proposal, change);
  });
});
it("only one place in the talk sends words, and it is this way", () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8"); for (const f of ["./talker.tsx", "./dock.tsx", "./horn.tsx", "./Middle.tsx", "./stage.tsx", "./ideas.tsx", "./thread.tsx", "./notes.tsx", "./index.tsx", "./mouth.ts"]) { const s = read(f); assert.doesNotMatch(s, /chat\.send\(|placeOrder|\/api\/orders|confirmWith|\.confirm\(/, f); }
});
describe("how high the hill stands", () => {
  const h = 844, of = (more: Partial<Parameters<typeof topOf>[0]> = {}) => topOf({ h, need: 200, fixed: 220, tall: false, writing: false, from: 0, ...more });
  it("low while little is said, higher when more is, and never over his face for an answer", () => { const low = of(), more = of({ need: 340 }), most = of({ need: 4000 }); assert.ok(low > more && more > most, `${low} ${more} ${most}`); assert.ok(most >= h * 0.23, "an answer leaves him seen"); assert.ok(of({ need: 4000, tall: true }) < most, "a question with money in it may cover more"); });
  it("a sentence that grows by one line does not move the hill every time", () => { const tops = new Set(Array.from({ length: 60 }, (_, i) => of({ need: 300 + i }))); assert.ok(tops.size <= 2, [...tops].join()); });
  it("a question that does not fit under the words over it is seen whole, and no line over it is cut in half", () => {
    const words = { at: 0, top: 130, starts: [0, 40, 90] }; assert.equal(stopFor({ ...words, foot: 400, room: 420 }), null, "all of it is there already");
    for (const [foot, stop] of [[430, 34], [450, 84], [490, 84], [530, 122], [700, 122]] as const) { const at = stopFor({ ...words, foot, room: 420 }); assert.equal(at, stop, String(foot)); assert.ok(foot - at! <= 420 || at === 122, "its foot is in the room, or it is higher than the room and begins at the top"); }
  });
  it("while a keyboard is up it begins where the window does", () => { assert.ok(of({ writing: true, from: 310 }) >= 310); assert.ok(of({ writing: true, from: 0 }) < 160); });
});
