import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createElement as h, Fragment } from "react";
import { testDom } from "@/terminal/test-dom";
import { widthOf, wideOf } from "./hand";
import { Big, Gold, Say, Why } from "./say";
import { Aside, Plate } from "./plate";
import { Address, inFours } from "./address";
import { Words, stepIn } from "./edge-words";
import { Row, Rows } from "./rows";
import { FollowWith } from "./touch";
import { key, nameOf, toldBy, wait } from "./test-hand";

test("a gold word is a real link or a real button, never a painted one", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Fragment, null, h(Gold, { href: "/market", current: true, children: "market" }), h(Gold, { onPress: () => { n++; }, children: "$25" }))); const a = d.container.querySelector("a")!; assert.equal(a.getAttribute("href"), "/market"); assert.equal(a.getAttribute("aria-current"), "page");
    await d.click("$25"); assert.equal(n, 1); assert.equal(d.container.querySelector("button")!.type, "button");
  } finally { await d.close(); }
});

test("a link goes through the app when the app can, and stays a link for everything else", async () => {
  const d = testDom(); const went: string[] = []; try {
    await d.render(h(FollowWith, { follow: (to: string) => { went.push(to); }, children: [h(Gold, { key: 1, href: "/market", children: "in" }), h(Gold, { key: 2, href: "https://example.test/x", children: "out" })] })); const [a, b] = [...d.container.querySelectorAll("a")] as [HTMLAnchorElement, HTMLAnchorElement];
    const seen: boolean[] = []; d.dom.window.document.addEventListener("click", (e) => { seen.push(e.defaultPrevented); e.preventDefault(); }); const press = (el: Element, o = {}) => el.dispatchEvent(new d.dom.window.MouseEvent("click", { bubbles: true, cancelable: true, ...o }));
    press(a); assert.deepEqual(went, ["/market"]); press(a, { metaKey: true }); press(b); assert.deepEqual(went, ["/market"], "a new tab and another site are the browser's business"); assert.deepEqual(seen, [true, false, false]); assert.equal(b.target, "_blank"); assert.equal(b.rel, "noreferrer"); assert.equal(a.target, "");
  } finally { await d.close(); }
});

test("the big number is read once, as it was written for the ear, and fits its box", async () => {
  const d = testDom(); try {
    await d.render(h(Big, { label: "$1,204, what you have now", children: "$1,204" })); const p = d.container.querySelector("p")!; assert.equal(p.querySelector(".mw-sr")!.textContent, "$1,204, what you have now"); assert.equal(p.querySelector("[aria-hidden]")!.textContent, "$1,204");
    const n = Number(d.container.querySelector<HTMLElement>(".mw-big")!.style.getPropertyValue("--n")); assert.ok(n > 2.5 && n < 3.4, String(n)); assert.ok(widthOf("Mmmm") > widthOf("iiii") * 2);
    let opened = 0; await d.render(h(Big, { label: "$9, open the bag", onPress: () => { opened++; }, children: "$9" })); const b = d.container.querySelector("button")!; assert.equal(nameOf(b), "$9, open the bag"); b.click(); assert.equal(opened, 1);
  } finally { await d.close(); }
});

test("digits roll only when asked to, only where they changed, and never through a number that was not true", async () => {
  const d = testDom(); const say = (t: string, roll?: boolean) => d.render(h(Big, { label: t, roll, children: t })); const turned = () => [...d.container.querySelectorAll("[data-was]")].map((e) => `${e.getAttribute("data-was")}>${e.textContent}`); try {
    await say("$1,204"); await say("$1,251"); assert.deepEqual(turned(), []); await say("$1,299", true); assert.deepEqual(turned(), ["5>9", "1>9"]); assert.equal(d.container.querySelector("[aria-hidden]")!.textContent, "$1,299"); await wait(960); assert.deepEqual(turned(), []);
  } finally { await d.close(); }
});

test("a sentence keeps its spaces, and a full stop stays with the gold word before it", async () => {
  const d = testDom(); try {
    await d.render(h(Say, null, "I bought ", h(Gold, { key: 1, onPress: () => {}, children: "$5" }), " of ", h(Gold, { key: 2, onPress: () => {}, children: "Pepe" }), ".")); const s = d.container.querySelector("h1")!; assert.equal(s.textContent, "I bought $5 of Pepe."); const last = [...s.querySelectorAll(".mw-w")].at(-1)!; assert.equal(last.textContent, "Pepe."); assert.ok(last.querySelector("button"));
    await d.render(h(Say, { as: "h2", children: "今天早上我买了五美元的佩佩。" })); assert.equal(d.container.querySelector("h2")!.querySelector(".mw-w"), null, "letters without spaces stay free to break");
    await d.render(h(Say, null, "今朝、", h(Gold, { key: 1, onPress: () => {}, children: "PEPE" }), "を買いました。")); assert.equal(d.container.querySelector("h1")!.textContent, "今朝、PEPEを買いました。"); assert.equal(d.container.querySelector(".mw-hold")!.textContent, "PEPEを", "but not between a drawn word and what belongs to it"); assert.equal(d.container.querySelector("button")!.textContent, "PEPE");
    await d.render(h(Say, null, h(Gold, { key: 1, onPress: () => {}, children: "PEPE" }), "에서 샀어요.")); assert.equal(d.container.querySelector(".mw-hold")!.textContent, "PEPE에서"); assert.equal(d.container.querySelector("h1")!.textContent, "PEPE에서 샀어요.");
  } finally { await d.close(); }
});

test("letters the big face does not have are measured apart, because they do not grow with it", () => {
  assert.deepEqual(wideOf("Buy $5").m, 0); assert.equal(wideOf("取引をまかせる").n, 0); assert.equal(wideOf("取引をまかせる").m, 7); const ru = wideOf("Да, 5 $"); assert.ok(ru.m > 1 && ru.n > 0.5, "a sign and a figure are the big face in every language"); assert.equal(widthOf("Да, 5 $"), ru.n + ru.m); assert.ok(Math.abs(widthOf("giao dịch") - widthOf("giao dich")) < 0.001, "a mark over a letter takes no room");
});

test("a long sentence is written smaller, never cut", async () => {
  const d = testDom(); const long = "This is a sentence of rather more than seventy letters, so it steps down one size."; try { await d.render(h(Say, { children: "Short." })); assert.ok(d.container.querySelector(".mw-say-l")); await d.render(h(Say, { children: long })); assert.ok(d.container.querySelector(".mw-say-m")); assert.equal(d.container.textContent, long); } finally { await d.close(); }
});

test("a reason that is folded says that there is more, and opens", async () => {
  const d = testDom(); Object.defineProperties(d.dom.window.HTMLElement.prototype, { scrollHeight: { configurable: true, get: () => 90 }, clientHeight: { configurable: true, get: () => 46 } }); try {
    await d.render(h(Why, { lines: 2, children: "A long reason." })); const b = d.container.querySelector("button")!; assert.equal(b.textContent, "more"); assert.equal(b.getAttribute("aria-expanded"), "false"); await d.click("more"); assert.equal(d.container.querySelector("button")!.textContent, "less"); assert.equal(d.container.querySelector("[data-fold]"), null);
  } finally { await d.close(); }
});

test("what was measured on other letters is measured again when the real ones arrive", async () => {
  const d = testDom(); let high = 46; const { HTMLElement: El, EventTarget: Target, Event: Ev } = d.dom.window, fonts = new Target(); Object.defineProperties(El.prototype, { scrollHeight: { configurable: true, get: () => high }, clientHeight: { configurable: true, get: () => 46 } }); Object.defineProperty(d.dom.window.document, "fonts", { configurable: true, value: fonts }); try {
    await d.render(h(Why, { lines: 2, children: "A reason that fits in two lines of the letters that came first." })); assert.equal(d.container.querySelector("button"), null); high = 70; await act(async () => { fonts.dispatchEvent(new Ev("loadingdone")); }); assert.equal(d.container.querySelector("button")!.textContent, "more");
  } finally { await d.close(); }
});

test("a board that is off never fires and says why; a busy one waits", async () => {
  const d = testDom(); let n = 0; const onPress = () => { n++; }; try {
    await d.render(h(Plate, { onPress, disabled: true, why: "There is nothing to take out yet.", children: "Take money out" })); await d.click("Take money out"); const b = d.container.querySelector("button")!; assert.equal(n, 0); assert.equal(b.getAttribute("aria-disabled"), "true"); assert.equal(toldBy(b), "There is nothing to take out yet."); assert.match(d.container.textContent!, /nothing to take out/);
    await d.render(h(Plate, { onPress, busy: true, children: "Go" })); await d.click("Go"); assert.equal(n, 0); await d.render(h(Plate, { onPress, children: "Go" })); await d.click("Go"); assert.equal(n, 1);
    await d.render(h(Plate, { href: "/in", disabled: true, why: "Not yet.", children: "Go" })); const a = d.container.querySelector("a")!; assert.equal(a.hasAttribute("href"), false); assert.equal(a.getAttribute("role"), "link"); await d.render(h(Aside, { onPress, disabled: true, why: "Only when I am stopped.", children: "Start over" })); await d.click("Start over"); assert.equal(n, 1); assert.equal(toldBy(d.container.querySelector("button")!), "Only when I am stopped.");
  } finally { await d.close(); }
});

test("the words on the edge are tabs: one stop for Tab, arrows inside", async () => {
  const d = testDom(); const picked: string[] = []; const items = [{ id: "a", label: "Coins" }, { id: "b", label: "Stocks" }, { id: "c", label: "New" }]; try {
    await d.render(h(Words, { items, value: "a", onPick: (i: string) => picked.push(i), label: "Market" })); const t = [...d.container.querySelectorAll<HTMLElement>('[role="tab"]')]; assert.equal(d.container.querySelector('[role="tablist"]')!.getAttribute("aria-label"), "Market"); assert.deepEqual(t.map((x) => x.tabIndex), [0, -1, -1]); assert.deepEqual(t.map((x) => x.getAttribute("aria-selected")), ["true", "false", "false"]);
    t[0]!.focus(); await key(d.dom, t[0]!, "keydown", "ArrowRight"); assert.equal(d.dom.window.document.activeElement, t[1]); await key(d.dom, t[0]!, "keydown", "ArrowLeft"); await key(d.dom, t[0]!, "keydown", "Home"); await d.click("New"); assert.deepEqual(picked, ["b", "c", "c"]); assert.equal(stepIn("End", 0, 3), 2); assert.equal(stepIn("x", 0, 3), null);
  } finally { await d.close(); }
});

test("rows are a list; a row that goes somewhere is one button with all its words", async () => {
  const d = testDom(); let n = 0; try {
    await d.render(h(Rows, { label: "Coins", children: [h(Row, { key: 1, title: "Pepe", under: "3 h old", right: "+42%", onPress: () => { n++; } }), h(Row, { key: 2, title: "Hood", href: "/hood" }), h(Row, { key: 3, title: "Only told" })] })); assert.equal(d.container.querySelectorAll("li").length, 3); const b = d.container.querySelector("button")!; b.click(); assert.equal(n, 1); assert.match(nameOf(b), /Pepe.*3 h old.*\+42%/); assert.equal(d.container.querySelectorAll("a,button").length, 2);
  } finally { await d.close(); }
});

test("nought is an answer and is written; what is not there leaves no empty line", async () => {
  const d = testDom(); try {
    await d.render(h(Rows, null, h(Row, { title: "Trades", under: 0, right: 0, rightUnder: 0, note: 0 }), h(Row, { title: "Fees", under: null, right: undefined, rightUnder: "", note: false }))); const [a, b] = d.container.querySelectorAll(".mw-row");
    assert.equal(a!.querySelector(".mw-row-n")!.textContent, "0"); assert.equal(a!.querySelectorAll(".mw-row-u").length, 2); assert.equal(a!.querySelector(".mw-row-note")!.textContent, "0");
    assert.equal(b!.textContent, "Fees"); assert.equal(b!.querySelector(".mw-row-r"), null);
  } finally { await d.close(); }
});

test("an address is shown whole and copied whole, and a copy that failed is not called a copy", async () => {
  const d = testDom(); const at = "0x7f3A9c1B22e04D5aF0b81C6632d9E1a4C05b77De"; let got = ""; try {
    assert.deepEqual(inFours(at).slice(0, 3), ["0x", "7f3A", "9c1B"]); assert.equal(inFours(at).join(""), at); await d.render(h(Address, { value: at, label: "My account" })); assert.equal(d.container.querySelector("code")!.textContent, at);
    await d.click("Copy"); await wait(5); assert.match(d.container.textContent!, /Not copied/); assert.doesNotMatch(d.container.textContent!, /Copied/);
    Object.defineProperty(d.dom.window.navigator, "clipboard", { configurable: true, value: { writeText: async (t: string) => { got = t; } } }); await d.click("Copy"); await wait(5); assert.equal(got, at); assert.match(d.container.textContent!, /Copied/); assert.equal(nameOf(d.container.querySelector("button")!), "Copy: My account");
  } finally { await d.close(); }
});

test("a sum is not torn from its sign where a language writes the sign behind it", async () => {
  const d = testDom(), sum = "3,40\u00a0$"; try {
    await d.render(h(Fragment, null, h(Say, { children: ["Take ", sum, " out"] }), h(Why, { children: ["Up to ", sum, " can go."] }))); assert.deepEqual([...d.container.querySelectorAll(".mw-say .mw-w")].map((w) => w.textContent), ["Take", sum, "out"]); assert.ok(d.container.querySelector(".mw-why")!.textContent!.includes(sum));
  } finally { await d.close(); }
});
