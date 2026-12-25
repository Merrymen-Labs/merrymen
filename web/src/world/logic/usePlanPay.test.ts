/**
 * FROM THE PRESS UNTIL THE SERVER HAS COUNTED IT, as the page goes through it. Whether one press is one payment is held in
 * lib/plan-pay.test.ts and, over the wire, in lib/plan-pay-wire.test.ts. Here: what is said meanwhile, what a page that
 * was loaded anew knows, and that "paid until" waits for the server.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { act, createElement } from "react";
import type { Paid } from "@/lib/plan-pay";
import type { BrowserWallet } from "@/lib/recover-client";
import { testDom } from "@/terminal/test-dom";
import { endOf, freeAs, mayPay, planNote, planOf, readOffer, shareOf, type OwnPlan } from "./plan";
import { forgetOut, leaveOut } from "./left-out";
import { keepPay, keptPay, usePlanPay, type PayFn } from "./usePlanPay";

const BOX = "0x1234567890abcdef1234567890abcdef12345678", TX = `0x${"a".repeat(64)}` as const, NOW = 1_800_000_000, DAY = 86_400;
const plan = (o: Partial<OwnPlan> = {}): OwnPlan => ({ state: "paid", until: NOW + DAY, credit: 0, price: 15, days: 30, freeDays: 7, payTo: "0x1111111111111111111111111111111111111111", paid: 1, fresh: true, last: null, ...o });
const wallet: BrowserWallet = { purpose: "spot", smartAccount: BOX, ownerKey: `0x${"31".repeat(32)}`, chainId: 4663 };

let ui: ReturnType<typeof testDom>;
beforeEach(() => { ui = testDom(); localStorage.clear(); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" }); });
afterEach(async () => { mock.timers.reset(); await ui.close(); });

/** The hook on a page. `ends`: how each payment ends, in the order they are pressed. */
async function page(o: { plan?: OwnPlan; wallet?: BrowserWallet | null; hand?: (tx: string) => Promise<boolean> } = {}) {
  const seen = { api: null as ReturnType<typeof usePlanPay> | null, asked: [] as Parameters<PayFn>[1][], held: null as (() => boolean) | null, sent: 0, counted: 0, ends: [] as ((r: Paid | Error) => void)[] };
  const pay: PayFn = (_w, p, held) => { seen.asked.push(p); seen.held = held; return new Promise((ok, no) => seen.ends.push((r) => (r instanceof Error ? no(r) : ok(r)))); }, hand = o.hand ?? (async () => false), onSent = () => { seen.sent += 1; }, onCounted = () => { seen.counted += 1; };
  function Probe({ p }: { p: OwnPlan }) { seen.api = usePlanPay({ plan: p, account: BOX, wallet: o.wallet === undefined ? wallet : o.wallet, onSent, onCounted, pay, hand }); return null; }
  const show = (p: OwnPlan) => ui.render(createElement(Probe, { p })); await show(o.plan ?? plan());
  return { seen, show, at: () => seen.api!.at, press: () => act(async () => { void seen.api!.press(); await Promise.resolve(); }), end: (r: Paid | Error) => act(async () => { seen.ends.shift()!(r); await new Promise((f) => setImmediate(f)); }) };
}

describe("paying, on the page", () => {
  it("pressed twice in a row: one payment is asked for, with the number after what the server counted", async () => {
    const p = await page(); await p.press(); await p.press(); assert.equal(p.seen.asked.length, 1); assert.deepEqual(p.seen.asked[0], { to: plan().payTo, usd6: 15_000_000n, nth: 2, fresh: true }); assert.equal(p.at().kind, "busy");
    await p.end({ kind: "gone", tx: TX }); assert.deepEqual(p.at(), { kind: "sent", tx: TX }); assert.equal(p.seen.sent, 1);
  });
  it("nobody here can sign: a press does nothing", async () => { const p = await page({ wallet: null }); await p.press(); assert.equal(p.seen.asked.length, 0); assert.equal(p.at().kind, "idle"); assert.equal(keptPay(BOX, 2).kind, "idle"); });
  it("loaded anew in between: the page knows that it was pressed, or that it went", async () => {
    const a = await page(); await a.press(); assert.equal(keptPay(BOX, 2).kind, "unsure"); await a.end({ kind: "gone", tx: TX }); assert.deepEqual(keptPay(BOX, 2), { kind: "sent", tx: TX });
    await ui.remount(createElement("i")); const b = await page(); assert.deepEqual(b.at(), { kind: "sent", tx: TX }); assert.equal(b.seen.asked.length, 0);
  });
  it("the server counted it: what was said is over, and the next one bears the next number", async () => {
    const p = await page(); await p.press(); await p.end({ kind: "gone", tx: TX }); await p.show(plan({ paid: 2, until: NOW + 31 * DAY })); assert.equal(p.at().kind, "idle"); await p.press(); assert.equal(p.seen.asked[1]!.nth, 3);
  });
  it("nothing was sent: it says why, and forgets it", async () => {
    for (const why of ["dollars", "ether", "turned", "unread", "refused"] as const) { const p = await page(); await p.press(); await p.end({ kind: "none", why }); assert.deepEqual(p.at(), { kind: "none", why }); assert.equal(keptPay(BOX, 2).kind, "idle"); assert.equal(p.seen.sent, 0); await ui.remount(createElement("i")); }
  });
  it("nobody knows how it ended, also when something broke: that is said, and a refusal after it does not undo it", async () => {
    const p = await page(); await p.press(); await p.end(new Error("line dropped")); assert.equal(p.at().kind, "unsure");
    await p.press(); await p.end({ kind: "none", why: "refused" }); assert.equal(p.at().kind, "unsure"); assert.equal(keptPay(BOX, 2).kind, "unsure");
    // That the chain turned one back is known of this very number, so there it is certain.
    await p.press(); await p.end({ kind: "none", why: "turned" }); assert.deepEqual(p.at(), { kind: "none", why: "turned" }); assert.equal(keptPay(BOX, 2).kind, "idle");
  });
  it("while it waits the transaction is handed in, and the owner's answer is read again once it was counted, not before", async () => {
    let counts = false; const handed: string[] = [], p = await page({ hand: async (tx) => { handed.push(tx); return counts; } }); await p.press(); mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() }); await p.end({ kind: "gone", tx: TX });
    const on = (ms: number) => act(async () => { mock.timers.tick(ms); await new Promise((f) => setImmediate(f)); });
    await on(8_000); assert.deepEqual([handed, p.seen.counted], [[TX], 0]); counts = true; await on(8_000); assert.equal(p.seen.counted, 1);
    // After a quarter of an hour nobody asks any more.
    await on(16 * 60_000); const many = handed.length; await on(60_000); assert.equal(handed.length, many);
  });
  it("money is being taken out, here or in another window: nothing is paid until that is settled", async () => {
    const other = (does: () => void) => act(async () => { does(); window.dispatchEvent(new window.Event("storage")); }), TO = plan().payTo;
    leaveOut(BOX, TO); const p = await page(); assert.equal(p.seen.api!.waits, "all"); await p.press(); assert.equal(p.seen.asked.length, 0); assert.equal(keptPay(BOX, 2).kind, "idle");
    await other(() => forgetOut(BOX)); assert.equal(p.seen.api!.waits, null); leaveOut(BOX, TO); await p.press(); assert.equal(p.seen.asked.length, 0, "it began a moment ago, and the page had not heard"); assert.equal(p.seen.api!.waits, "all");
    // It begins while the payment is being signed: the engine hears of it and hands nothing over, and the page says what it waits for.
    await other(() => forgetOut(BOX)); await p.press(); assert.equal(p.seen.held!(), false); await other(() => leaveOut(BOX, TO)); assert.equal(p.seen.held!(), true);
    await p.end({ kind: "none", why: "leaving" }); assert.equal(p.at().kind, "idle"); assert.equal(p.seen.api!.waits, "all"); assert.equal(p.seen.sent, 0); assert.equal(keptPay(BOX, 2).kind, "idle");
  });
  it("an earlier payment that nobody knows the end of stays that, and the dollars are not taken for gone twice", async () => {
    const p = await page(); await p.press(); await p.end({ kind: "unsure" }); assert.equal(p.seen.sent, 1); for (const why of ["leaving", "unread"] as const) { await p.press(); await p.end({ kind: "none", why }); assert.equal(p.at().kind, "unsure", why); } assert.equal(p.seen.sent, 1);
  });
  it("what this browser remembers is about one account and one number, and for an hour", () => {
    keepPay(BOX, { nth: 2, tx: TX, atMs: 1_000 }); assert.equal(keptPay(BOX, 2, 2_000).kind, "sent"); assert.equal(keptPay(BOX, 3, 2_000).kind, "idle"); assert.equal(keptPay(plan().payTo, 2, 2_000).kind, "idle"); assert.equal(keptPay(BOX, 2, 1_000 + 61 * 60_000).kind, "idle");
    localStorage.setItem(`merrymen.plan.sent.${BOX}`, "{"); assert.equal(keptPay(BOX, 2).kind, "idle");
  });
});

describe("what the server's answer means", () => {
  it("paying is offered at rest and in the last ten days, never before the first buy and never on an answer nobody could read", () => {
    for (const [o, yes] of [[{ until: NOW + 9 * DAY }, true], [{ until: NOW + 11 * DAY }, false], [{ state: "resting", until: NOW - DAY }, true], [{ state: "free", until: null }, false], [{ state: "unread", until: null }, false]] as const) assert.equal(mayPay(plan(o), NOW), yes, JSON.stringify(o));
  });
  it("Home hears of it three days before the end, and at rest", () => {
    assert.equal(planNote(null, NOW), null); assert.equal(planNote(plan({ until: NOW + 4 * DAY }), NOW), null); assert.equal(planNote(plan({ state: "unread", until: null }), NOW), null);
    assert.deepEqual(planNote(plan({ until: NOW + 3 * DAY }), NOW), { rests: false, end: "paid", until: NOW + 3 * DAY }); assert.deepEqual(planNote(plan({ state: "free", until: NOW + DAY, paid: 0 }), NOW), { rests: false, end: "free", until: NOW + DAY });
    assert.deepEqual([{ paid: 1 }, { paid: 0 }, { paid: 0, freeDays: 0 }].map((o) => endOf(plan({ state: "resting", ...o }))), ["paid", "free", "none"]);
  });
  it("no price, no plan, whatever stands there instead", () => { for (const s of [null, undefined, {}, { plan: null }, { plan: "x" }, { plan: { ...plan(), price: 0 } }, { plan: { ...plan(), payTo: "" } }]) assert.equal(planOf(s), null); assert.ok(planOf({ plan: plan() })); });
  it("a new owner's price is read only where it is one", () => {
    assert.deepEqual(readOffer({ plan: { price: 15, days: 30, freeDays: 7 } }), { price: 15, days: 30, freeDays: 7 }); for (const b of [null, {}, { plan: null }, { plan: { price: 0, days: 30, freeDays: 7 } }, { plan: { price: "15", days: 30, freeDays: 7 } }, { plan: { price: 15, days: 30 } }]) assert.equal(readOffer(b), null);
    assert.deepEqual([7, 14, 0].map(freeAs), ["week", "days", "none"]);
  });
  it("the share is worked out from what lies there, and left out where that is not known", () => { assert.equal(shareOf(15, 100), 15); assert.equal(shareOf(15, 10_000), 1); assert.equal(shareOf(15, null), null); assert.equal(shareOf(15, 10), null); });
});
