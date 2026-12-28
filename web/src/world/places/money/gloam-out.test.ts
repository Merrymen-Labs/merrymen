/** TAKING IT OUT PRIVATELY: what is said before the bow, that only the bow signs, and that the same payment is followed and never made twice. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../../kit/test-window";
import { createElement as h, useEffect, type ReactElement } from "react";
import { parseUnits, type Address, type Hex, type LocalAccount } from "viem";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { testDom } from "@/terminal/test-dom";
import "./stand-in-engine";
import { privy } from "./stand-in-privy";
import { Framed } from "../../frame/frame";
import { deafnessForTest } from "../../kit/calm";
import { tap, typed } from "../../kit/test-hand";
import { GRANT, ME, open, settle } from "./stand-in";
import type { GloamWithdrawalRecord } from "@/lib/gloam-withdrawal";
import type * as WithdrawalClient from "@/lib/gloam-withdrawal-client";
import type { BrowserWallet } from "@/lib/recover-client";
import type { useGloamWithdrawal } from "../../logic/useGloamWithdrawal";

// Whether a build offers it is read once, when its logic is loaded: so before that.
process.env.NEXT_PUBLIC_GLOAM_WITHDRAWALS_ENABLED = "1";

type G = ReturnType<typeof useGloamWithdrawal>; const ACCOUNT = "0x7a1f2b9c4d5e6f708192a3b4c5d6e7f8091a2b3c", TAG = `gloamr1${"q".repeat(60)}`;
const RECORD = { version: 2, state: "prepared", account: ACCOUNT, receiveTag: TAG, amount: "20000000" } as unknown as G["record"];
interface Seen { text: () => string; tap: (w: string) => Promise<void>; write: (label: RegExp, words: string) => Promise<void>; find: (w: string) => HTMLElement | undefined; box: () => HTMLInputElement | null; /** Presses the box. */ tick: () => Promise<void> }
/** One drawing in the real frame. */
const show = async (child: (its: typeof import("./gloam-out")) => ReactElement, look: (p: Seen) => Promise<void> | void) => {
  const page = testDom(), w = page.dom.window as unknown as Record<string, unknown>, all = globalThis as unknown as Record<string, unknown>, was = { ro: all.ResizeObserver, history: all.history };
  page.dom.reconfigure({ url: "https://app.example.test/withdraw#private" }); w.innerWidth = 390; w.innerHeight = 844; w.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} }); class Watch { observe() {} unobserve() {} disconnect() {} } all.ResizeObserver = w.ResizeObserver = Watch; all.history = page.dom.window.history; deafnessForTest(0);
  const proto = page.dom.window.HTMLElement.prototype as unknown as Record<string, unknown>; proto.animate = () => ({ finished: Promise.resolve(), cancel() {} }); proto.scrollTo = () => {}; proto.scrollIntoView = () => {};
  try {
    const its = await import("./gloam-out"); await page.render(h(PathnameContext.Provider, { value: "/withdraw" }, h(SearchParamsContext.Provider, { value: new URLSearchParams() as never }, h(Framed, { solana: false, perps: false, children: child(its) })))); await settle();
    const text = () => (page.container.textContent ?? "").replace(/\s+/g, " ").trim(), find = (x: string) => [...page.container.querySelectorAll<HTMLElement>("button,a")].find((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim() === x || e.getAttribute("aria-label") === x);
    const box = () => page.container.querySelector<HTMLInputElement>("input[type=checkbox]");
    await look({ text, find, box, tick: async () => { await tap(page.dom, box()!); await settle(); }, tap: async (x) => { const e = find(x); assert.ok(e, `nothing called ${x}: ${text()}`); await tap(page.dom, e!); await settle(); }, write: async (label, words) => { const e = [...page.container.querySelectorAll<HTMLInputElement>("input,textarea")].find((i) => label.test(i.labels?.[0]?.textContent ?? i.getAttribute("aria-label") ?? "")); assert.ok(e); await typed(page.dom, e!, words); await settle(); } });
  } finally { await page.close(); all.ResizeObserver = was.ro; all.history = was.history; deafnessForTest(1); }
};
/** Drawn from a state put together by hand. */
const draw = (g: Partial<G>, look: (p: Seen & { calls: string[] }) => Promise<void> | void) => {
  const calls: string[] = [], said = (n: string) => (() => { calls.push(n); }) as never, all_ = { phase: "form", busy: false, status: null, error: null, record: null, final: false, amount: "", receiveTag: "", confirmed: false, hasSigner: true, approveBlocked: true, clearBlocked: false, maxFeeEth: "0.00004", amountUsdg: "20", transactionUrl: null, setAmount: (v: string) => { calls.push(`amount ${v}`); }, setReceiveTag: (v: string) => { calls.push(`to ${v.length}`); }, setConfirmed: (v: boolean) => { calls.push(`tick ${v}`); }, setOpen() {}, review: said("review"), approve: said("approve"), clear: said("clear"), backup: said("backup"), ...g } as unknown as G;
  return show(({ Private }) => h(Private, { g: all_, onBack: said("back") }), (p) => look({ ...p, calls }));
};
const signs = (calls: string[]) => calls.filter((c) => c === "approve").length;

describe("taking it out privately", () => {
  it("says first what everybody can see, whose software it is, and that the agent gets no new right", () => draw({}, (p) => { for (const w of ["Into your private Gloam balance.", "I get no new right by it.", "can be seen by everybody", "Gloam is another company's beta software"]) assert.ok(p.text().includes(w), w); assert.equal(p.calls.length, 0); }));
  it("nothing is read back before both fields are filled", () => draw({}, async (p) => { await p.tap("Read it back to me"); assert.equal(p.calls.length, 0); await p.write(/How many dollars/, "20"); assert.ok(p.calls.includes("amount 20")); }));
  it("the amount, the whole address, the fee and that it is final stand there; without the box the bow is dead", () => draw({ phase: "prepared", record: RECORD, approveBlocked: true }, async (p) => { for (const w of ["20 USDG go into Gloam", TAG, "On Robinhood Chain. The network fee is 0.00004 ETH at most", "This is real. It can't be undone."]) assert.ok(p.text().includes(w), w); await p.tap("Send it privately"); assert.equal(signs(p.calls), 0); assert.equal(p.box()?.checked, false); }));
  it("the bow signs, once", () => draw({ phase: "prepared", record: RECORD, confirmed: true, approveBlocked: false }, async (p) => { const bow = p.find("Send it privately")!; await p.tap("Send it privately"); bow.click(); bow.click(); await settle(); assert.equal(signs(p.calls), 1); }));
  it("a fee nobody could tell is not called small", () => draw({ phase: "prepared", record: RECORD, maxFeeEth: "" as never }, (p) => assert.ok(p.text().includes("Nobody could say how high the network fee is."))));
  it("signed and not answered: the same payment is checked again, never a second one, and it cannot be thrown away", () => draw({ phase: "signed", record: { ...(RECORD as object), state: "signed" } as never }, async (p) => { assert.ok(p.text().includes("a lost connection can't make a second one")); assert.ok(!p.find("Don't send it")); assert.ok(!p.find("Send it privately")); await p.tap("Check it"); assert.equal(signs(p.calls), 1); }));
  it("arrived and came back are two different ends", async () => {
    await draw({ phase: "confirmed", final: true, record: { ...(RECORD as object), state: "confirmed" } as never, transactionUrl: "https://robinhoodchain.blockscout.com/tx/0x1" }, (p) => { assert.ok(p.text().includes("It is in Gloam.")); assert.ok(p.find("See it on the chain")); });
    await draw({ phase: "reverted" as never, final: true, record: { ...(RECORD as object), state: "reverted" } as never }, (p) => { assert.ok(p.text().includes("It came back.")); assert.ok(p.text().includes("No USDG went into Gloam. A network fee may have been spent.")); assert.ok(!p.text().includes("It is in Gloam.")); });
  });
  it("a saved one that cannot be read is no empty form", () => draw({ phase: "unreadable", error: "storage is shut" as never }, (p) => { assert.ok(p.text().includes("I can't read whether a private withdrawal is open.")); assert.ok(!p.find("Read it back to me")); }));
});

/**
 * The same page with its real logic behind it, and only the engine made up: it saves one payment, and refuses to write over it.
 */
describe("played through", () => {
  const OWNED = ACCOUNT as Address, RECEIVE = "gloamr1.OwnerReceiveAddressForViewTest", HASH = `0x${"ab".repeat(32)}` as Hex;
  // The page asks only whether there is a hand to sign; the wallet itself is never asked here, and no key exists.
  const signed: BrowserWallet = { smartAccount: OWNED, chainId: 4663, ownerAccount: { address: "0x2222222222222222222222222222222222222222", type: "local" } as unknown as LocalAccount };
  const saves = (state: GloamWithdrawalRecord["state"] = "prepared"): GloamWithdrawalRecord => ({
    version: 1, account: OWNED, chainId: 4663, amount: "17250000", receiveTag: RECEIVE, commitment: `0x${"cd".repeat(32)}`, memo: "0x00", hash: HASH, state, createdAt: "2026-10-29T12:00:00.000Z",
    operation: { sender: OWNED, nonce: "0x0", callData: "0x", signature: "0x01", callGasLimit: "0x186a0", verificationGasLimit: "0x186a0", preVerificationGas: "0x186a0", maxFeePerGas: "0x3b9aca00", maxPriorityFeePerGas: "0x3b9aca00" },
  });
  const made = (initial: GloamWithdrawalRecord | null = null) => {
    let saved = initial, clears = 0, loses = false; const prepares: { wallet: BrowserWallet; receiveTag: string; amount: string }[] = [], approvals: { wallet: BrowserWallet; hash: Hex }[] = [];
    const api: typeof WithdrawalClient = {
      loadGloamWithdrawal(account) { assert.equal(account, OWNED); return saved; },
      async prepareGloamWithdrawal(wallet, receiveTag, amount) { prepares.push({ wallet, receiveTag, amount }); assert.equal(saved, null, "an existing payment must never be overwritten"); saved = { ...saves(), amount: parseUnits(amount, 6).toString(), receiveTag }; return saved; },
      async approveGloamWithdrawal(wallet, hash) {
        approvals.push({ wallet, hash }); assert.ok(saved); assert.equal(hash, saved.hash);
        if (loses && approvals.length === 1) { saved = { ...saved, state: "signed" }; throw new Error("The connection was lost after submission. Check the saved withdrawal."); }
        saved = { ...saved, state: "confirmed", transactionHash: `0x${"ef".repeat(32)}` }; return saved;
      },
      async clearGloamWithdrawal() { clears += 1; saved = null; },
    };
    return { client: async () => api, prepares, approvals, saved: () => saved, clears: () => clears, losesReceipt: () => { loses = true; } };
  };
  /** Opened, as the golden word in the bag opens it. Every opening begins with what is saved and nothing else, like a reload. */
  const play = async (fake: ReturnType<typeof made>, look: (p: Seen) => Promise<void> | void, wallet = signed) => {
    const { useGloamWithdrawal } = await import("../../logic/useGloamWithdrawal");
    return show(({ Private }) => { const Played = () => { const g = useGloamWithdrawal({ wallet, client: fake.client }), { setOpen } = g; useEffect(() => setOpen(true), [setOpen]); return h(Private, { g, onBack() {} }); }; return h(Played); }, look);
  };
  const fill = async (p: Seen) => { await p.write(/How many dollars/, "17.25"); await p.write(/Your Gloam receive address/, RECEIVE); };

  it("the exact amount and destination are read back, then ticked, and only the bow signs", () => {
    const fake = made(); return play(fake, async (p) => {
      assert.equal(p.box(), null); assert.equal(p.find("Send it privately"), undefined); await fill(p); assert.equal(fake.prepares.length, 0, "typing is not preparation or approval");
      await p.tap("Read it back to me"); assert.deepEqual(fake.prepares, [{ wallet: signed, receiveTag: RECEIVE, amount: "17.25" }]); assert.equal(fake.approvals.length, 0, "review must not sign");
      for (const w of ["17.25 USDG go into Gloam", RECEIVE, ACCOUNT, "On Robinhood Chain. The network fee is 0.0003 ETH at most", "This is real. It can't be undone."]) assert.ok(p.text().includes(w), `${w} is not in ${p.text()}`);
      await p.tap("Send it privately"); assert.equal(fake.approvals.length, 0, "without the box the bow must not reach the signer");
      await p.tick(); await p.tap("Send it privately"); assert.deepEqual(fake.approvals, [{ wallet: signed, hash: HASH }]); assert.ok(p.text().includes("It is in Gloam."));
    });
  });
  it("a lost answer and a reload keep the signed payment, and offer only checking that one", async () => {
    const fake = made(); fake.losesReceipt();
    const only = (p: Seen) => { assert.ok(p.find("Check it"), p.text()); for (const w of ["Read it back to me", "Send it privately", "Don't send it", "Take out more"]) assert.equal(p.find(w), undefined, w); };
    await play(fake, async (p) => { await fill(p); await p.tap("Read it back to me"); await p.tick(); await p.tap("Send it privately"); assert.equal(fake.saved()?.state, "signed"); assert.ok(p.text().includes("The connection was lost after submission.")); only(p); });
    await play(fake, async (p) => { only(p); await p.tap("Check it"); assert.equal(fake.prepares.length, 1, "reload and check must not create a new note"); assert.equal(fake.clears(), 0); assert.deepEqual(fake.approvals.map((a) => a.hash), [HASH, HASH]); assert.ok(p.text().includes("It is in Gloam.")); });
  });
  it("a review that nobody signed is there again after a reload, and wants the box ticked afresh", () => {
    const fake = made(saves()); return play(fake, async (p) => { assert.equal(p.box()!.checked, false); await p.tap("Send it privately"); assert.equal(fake.approvals.length, 0); assert.equal(fake.prepares.length, 0); });
  });
  it("without a hand to sign nothing is read back and nothing is sent, and it says whose hand it needs", () => {
    const fake = made(); return play(fake, async (p) => { await fill(p); await p.tap("Read it back to me"); assert.ok(p.text().includes("Sign in as the owner first.")); assert.equal(fake.prepares.length, 0); assert.equal(fake.approvals.length, 0); }, { smartAccount: OWNED, chainId: 4663 });
  });
});
describe("in the page it belongs to", () => {
  const at = async (address: string, look: (p: Awaited<ReturnType<typeof open>>) => void, chainId = 4663) => { privy.set({ wallet: ME }); const p = await open(address, { status: { grant: { ...GRANT, chainId } } }); await settle(12); try { look(p); } finally { await p.done(); } };
  it("the bag has the way to it, and its own address opens it, also after a reload, when nobody has pressed anything", async () => {
    await at("/withdraw#all", (p) => { assert.ok(p.find("Take it out privately"), p.text()); assert.ok(!p.text().includes("Into your private Gloam balance.")); });
    await at("/withdraw#private", (p) => { assert.ok(p.text().includes("Into your private Gloam balance."), p.text()); assert.ok(p.find("Read it back to me")); });
  });
  it("on the test network it is not offered, and its address shows the bag", () => at("/withdraw#private", (p) => { assert.ok(!/gloam|privately/i.test(p.text()), p.text()); assert.ok(p.text().includes("Everything I can send from here.")); }, 46630));
});
