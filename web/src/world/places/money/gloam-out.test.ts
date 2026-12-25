/** TAKING IT OUT PRIVATELY: what is said before the bow, that only the bow signs, and that the same payment is followed and never made twice. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../../kit/test-window";
import { createElement as h } from "react";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { testDom } from "@/terminal/test-dom";
import "./stand-in-privy";
import { Framed } from "../../frame/frame";
import { deafnessForTest } from "../../kit/calm";
import { tap, typed } from "../../kit/test-hand";
import { settle } from "./stand-in";
import type { useGloamWithdrawal } from "../../logic/useGloamWithdrawal";

type G = ReturnType<typeof useGloamWithdrawal>; const ACCOUNT = "0x7a1f2b9c4d5e6f708192a3b4c5d6e7f8091a2b3c", TAG = `gloamr1${"q".repeat(60)}`;
const RECORD = { version: 2, state: "prepared", account: ACCOUNT, receiveTag: TAG, amount: "20000000" } as unknown as G["record"];
const draw = async (g: Partial<G>, look: (p: { text: () => string; tap: (w: string) => Promise<void>; write: (label: RegExp, words: string) => Promise<void>; find: (w: string) => HTMLElement | undefined; calls: string[]; box: () => HTMLInputElement | null }) => Promise<void> | void) => {
  const page = testDom(), w = page.dom.window as unknown as Record<string, unknown>, all = globalThis as unknown as Record<string, unknown>, was = { ro: all.ResizeObserver, history: all.history }, calls: string[] = [], said = (n: string) => (() => { calls.push(n); }) as never;
  page.dom.reconfigure({ url: "https://app.example.test/withdraw#private" }); w.innerWidth = 390; w.innerHeight = 844; w.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} }); class Watch { observe() {} unobserve() {} disconnect() {} } all.ResizeObserver = w.ResizeObserver = Watch; all.history = page.dom.window.history; deafnessForTest(0);
  const proto = page.dom.window.HTMLElement.prototype as unknown as Record<string, unknown>; proto.animate = () => ({ finished: Promise.resolve(), cancel() {} }); proto.scrollTo = () => {}; proto.scrollIntoView = () => {};
  const { Private } = await import("./gloam-out"), all_ = { phase: "form", busy: false, status: null, error: null, record: null, final: false, amount: "", receiveTag: "", confirmed: false, hasSigner: true, approveBlocked: true, clearBlocked: false, maxFeeEth: "0.00004", amountUsdg: "20", transactionUrl: null, setAmount: (v: string) => { calls.push(`amount ${v}`); }, setReceiveTag: (v: string) => { calls.push(`to ${v.length}`); }, setConfirmed: (v: boolean) => { calls.push(`tick ${v}`); }, setOpen() {}, review: said("review"), approve: said("approve"), clear: said("clear"), backup: said("backup"), ...g } as unknown as G;
  try {
    await page.render(h(PathnameContext.Provider, { value: "/withdraw" }, h(SearchParamsContext.Provider, { value: new URLSearchParams() as never }, h(Framed, { solana: false, perps: false, children: h(Private, { g: all_, onBack: said("back") }) })))); await settle();
    const text = () => (page.container.textContent ?? "").replace(/\s+/g, " ").trim(), find = (x: string) => [...page.container.querySelectorAll<HTMLElement>("button,a")].find((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim() === x || e.getAttribute("aria-label") === x);
    await look({ text, find, calls, box: () => page.container.querySelector<HTMLInputElement>("input[type=checkbox]"), tap: async (x) => { const e = find(x); assert.ok(e, `nothing called ${x}: ${text()}`); await tap(page.dom, e!); await settle(); }, write: async (label, words) => { const e = [...page.container.querySelectorAll<HTMLInputElement>("input,textarea")].find((i) => label.test(i.labels?.[0]?.textContent ?? i.getAttribute("aria-label") ?? "")); assert.ok(e); await typed(page.dom, e!, words); await settle(); } });
  } finally { await page.close(); all.ResizeObserver = was.ro; all.history = was.history; deafnessForTest(1); }
};
const signs = (calls: string[]) => calls.filter((c) => c === "approve").length;

describe("taking it out privately", () => {
  it("says first what everybody can see, whose software it is, and that the agent gets no new right", () => draw({}, (p) => { for (const w of ["Into your private Gloam balance.", "I get no new right by it.", "can be seen by everybody", "Gloam is another company's beta software"]) assert.ok(p.text().includes(w), w); assert.equal(p.calls.length, 0); }));
  it("nothing is read back before both fields are filled", () => draw({}, async (p) => { await p.tap("Read it back to me"); assert.equal(p.calls.length, 0); await p.write(/How many dollars/, "20"); assert.ok(p.calls.includes("amount 20")); }));
  it("the amount, the whole address, the fee and that it is final stand there; without the box the bow is dead", () => draw({ phase: "prepared", record: RECORD, approveBlocked: true }, async (p) => { for (const w of ["20 USDG go into Gloam", TAG, "The network fee is 0.00004 ETH at most", "This is real. It can't be undone."]) assert.ok(p.text().includes(w), w); await p.tap("Send it privately"); assert.equal(signs(p.calls), 0); assert.equal(p.box()?.checked, false); }));
  it("the bow signs, once", () => draw({ phase: "prepared", record: RECORD, confirmed: true, approveBlocked: false }, async (p) => { const bow = p.find("Send it privately")!; await p.tap("Send it privately"); bow.click(); bow.click(); await settle(); assert.equal(signs(p.calls), 1); }));
  it("a fee nobody could tell is not called small", () => draw({ phase: "prepared", record: RECORD, maxFeeEth: "" as never }, (p) => assert.ok(p.text().includes("Nobody could say how high the network fee is."))));
  it("signed and not answered: the same payment is checked again, never a second one, and it cannot be thrown away", () => draw({ phase: "signed", record: { ...(RECORD as object), state: "signed" } as never }, async (p) => { assert.ok(p.text().includes("a lost connection can't make a second one")); assert.ok(!p.find("Don't send it")); assert.ok(!p.find("Send it privately")); await p.tap("Check it"); assert.equal(signs(p.calls), 1); }));
  it("arrived and came back are two different ends", async () => {
    await draw({ phase: "confirmed", final: true, record: { ...(RECORD as object), state: "confirmed" } as never, transactionUrl: "https://robinhoodchain.blockscout.com/tx/0x1" }, (p) => { assert.ok(p.text().includes("It is in Gloam.")); assert.ok(p.find("See it on the chain")); });
    await draw({ phase: "reverted" as never, final: true, record: { ...(RECORD as object), state: "reverted" } as never }, (p) => { assert.ok(p.text().includes("It came back.")); assert.ok(p.text().includes("No USDG went into Gloam. A network fee may have been spent.")); assert.ok(!p.text().includes("It is in Gloam.")); });
  });
  it("a saved one that cannot be read is no empty form", () => draw({ phase: "unreadable", error: "storage is shut" as never }, (p) => { assert.ok(p.text().includes("I can't read whether a private withdrawal is open.")); assert.ok(!p.find("Read it back to me")); }));
});
