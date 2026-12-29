import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LISTS, waitsFor, wishOf, type Lists } from "./wish";
import { HOMETALK } from "./words";

const EN: Lists = HOMETALK, ask = (text: string, asked = false, name: string | null = "Robin") => wishOf(text, [EN], { asked, name });
/** What a translator would write for a language with spaces, and one without. */
const ES = { ...EN, wStop: "para|detente|para de operar", wYes: "sí|hazlo", wNo: "no|ahora no", wBuy: "compra|cómprame", wSell: "vende", wWhen: "cuando|si", wLater: "mañana|en # días", wAsk: "por qué|qué", wCan: "puedes", wPolite: "por favor|oye" } as unknown as Lists;
const ZH = { ...EN, wStop: "停止|停", wBuy: "买", wSell: "卖", wWhen: "如果|跌到|当", wLater: "明天", wAsk: "为什么", wCan: "能不能", wPolite: "请" } as unknown as Lists;

describe("stop", () => {
  it("is heard however it is said, and never passed on", () => {
    for (const t of ["stop", "Stop!", "STOP.", "stop trading", "Robin, stop", "please stop now", "Stop please.", "hey Robin stop trading right now", "stop everything", "pause", "halt", "shut it down", "  stop  ", "Stop, Robin!"]) assert.equal(ask(t), "stop", t);
  });
  it("is not heard in a sentence about something else", () => {
    for (const t of ["what is your stop loss?", "set the stop loss to 5%", "why did you stop?", "don't stop", "stop loss", "how do I stop you?", "stop buying PEPE", "is the market closed or did you stop trading"]) assert.notEqual(ask(t), "stop", t);
  });
  it("is heard in the reader's own language, and in English besides", () => {
    for (const t of ["para", "¡Para!", "detente, por favor", "oye Robin, para", "stop"]) assert.equal(wishOf(t, [ES, EN], { asked: false, name: "Robin" }), "stop", t);
    for (const t of ["停止", "停止。", "请停止", "stop"]) assert.equal(wishOf(t, [ZH, EN], { asked: false, name: null }), "stop", t);
  });
});

describe("a yes", () => {
  it("is not taken from words while a question is open", () => { for (const t of ["yes", "Yes, do it", "ok", "go ahead", "do it now", "Confirm.", "yes please", "buy it", "Robin, yes"]) assert.equal(ask(t, true), "yes", t); });
  it("is an ordinary word when nothing was asked", () => { for (const t of ["yes", "ok", "do it"]) assert.equal(ask(t, false), "send", t); });
  it("a longer sentence is a new wish and not a yes", () => { for (const t of ["yes but make it $10", "ok what about FROG", "buy it for $3 instead"]) assert.equal(ask(t, true), "send", t); });
  it("a no puts the question away", () => { for (const t of ["no", "not now", "never mind", "Cancel that, please"]) assert.equal(ask(t, true), "no", t); assert.equal(ask("no", false), "send"); });
});

describe("an order that is to wait", () => {
  it("is never passed on as a buy or a sale", () => {
    for (const t of ["buy Nvidia when it falls 3%", "Buy $5 of PEPE if it drops to $0.00001", "when NVDA hits 120 buy $10 of it", "can you buy PEPE once it dips?", "please buy MOSS below $0.01", "Could you buy me some NVDA as soon as it falls?", "buy PEPE whenever it falls 5%"]) assert.equal(ask(t), "wait-buy", t);
    for (const t of ["sell PEPE when it doubles", "sell half if it falls 10%", "if FROG drops 20% sell it all"]) assert.equal(ask(t), "wait-sell", t);
    for (const t of ["buy $5 of PEPE tomorrow", "buy $10 of NVDA every friday", "buy PEPE in 2 hours", "purchase MOSS in 15 minutes please"]) assert.equal(ask(t), "later-buy", t);
    assert.equal(ask("sell my PEPE tonight"), "later-sell");
  });
  it("a plain order goes through", () => { for (const t of ["buy $5 of PEPE", "buy five dollars of pepe", "sell half of FROG", "sell everything", "buy $5 of PEPE please", "can you buy $5 of PEPE?", "Buy 5 bucks of moss right now", "sell it all now"]) assert.equal(ask(t), "send", t); });
  it("a question about buying goes through", () => { for (const t of ["why did you buy PEPE when it fell?", "what happens if I buy PEPE?", "when did you buy FROG", "tell me when you buy something", "will it go up if I buy it?", "how do you decide when to sell?", "should I sell when it doubles?", "do you sell when a coin falls 10%?"]) assert.equal(ask(t), "send", t); });
  it("in other languages too", () => {
    assert.equal(wishOf("Compra Nvidia cuando caiga un 3%", [ES, EN], { asked: false, name: null }), "wait-buy"); assert.equal(wishOf("vende PEPE mañana", [ES, EN], { asked: false, name: null }), "later-sell"); assert.equal(wishOf("compra 5 dólares de PEPE", [ES, EN], { asked: false, name: null }), "send");
    assert.equal(wishOf("如果跌了3%就买英伟达", [ZH, EN], { asked: false, name: null }), "wait-buy"); assert.equal(wishOf("买5美元的PEPE", [ZH, EN], { asked: false, name: null }), "send"); assert.equal(wishOf("为什么跌到这里你还买？", [ZH, EN], { asked: false, name: null }), "send");
  });
  it("the wait itself is found in any sentence, for whoever looks at the answer", () => { assert.equal(waitsFor("Nvidia, but only when it falls 3%", [EN]), "price"); assert.equal(waitsFor("same again tomorrow", [EN]), "day"); assert.equal(waitsFor("five dollars of pepe if you like it", [EN]), null); });
});

it("odd input breaks nothing", () => { for (const t of ["", "   ", "???", "$", "()[]{}*+?.\\^|", "#", "a".repeat(2000), "🏹🏹", "' ' '"]) assert.equal(ask(t, true, "R.(ob)*"), "send", JSON.stringify(t)); });
it("every list is there and none is empty", () => { for (const k of LISTS) assert.ok(HOMETALK[k].split("|").every((p) => p.trim().length > 0), k); });
