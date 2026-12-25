/**
 * Linking a wallet that holds $MERRYMEN, pressed through the old drawing: what
 * is asked of the server and of the wallet, in which order, and what is said
 * when either refuses. The words of a linked wallet are held next door, in
 * terminal/holder-link.test.ts.
 */
import assert from "node:assert/strict";
import { afterEach, before, beforeEach, describe, it } from "node:test";
import React, { act } from "react";
import { JSDOM } from "jsdom";

// React DOM decides whether `input` events exist when it first loads, so a DOM
// is in place before it (see terminal/deposit-ways.test.ts).
let testDom: typeof import("@/terminal/test-dom").testDom;
let HolderLink: typeof import("@/terminal/HolderLink").HolderLink;
before(async () => {
  const boot = new JSDOM("<!doctype html><p></p>", { pretendToBeVisual: true });
  Object.assign(globalThis as Record<string, unknown>, { window: boot.window, document: boot.window.document });
  ({ testDom } = await import("@/terminal/test-dom"));
  ({ HolderLink } = await import("@/terminal/HolderLink"));
});

const HOLDER = "0xAbC0000000000000000000000000000000000001";
const LINKED = "0x000000000000000000000000000000000000beef";
const MESSAGE = "Merrymen: this wallet powers my account. It moves no funds.";

type Sent = { url: string; method: string; body: unknown };
let ui: ReturnType<typeof import("@/terminal/test-dom").testDom>;
let sent: Sent[];
let asked: { method: string; params?: unknown[] }[];
let answers: { patch: unknown[]; get?: Response; post?: Response; delete?: Response };
const realFetch = globalThis.fetch;

beforeEach(() => {
  ui = testDom();
  sent = [];
  asked = [];
  answers = { patch: [] };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    sent.push({ url: String(input), method, body: init?.body ? JSON.parse(String(init.body)) : null });
    if (method === "PATCH") return Response.json(answers.patch.shift() ?? { linked: null, reads: "login", proof: null });
    if (method === "POST") return answers.post ?? Response.json({ ok: true });
    if (method === "DELETE") return answers.delete ?? Response.json({ ok: true });
    return answers.get ?? Response.json({ message: MESSAGE, nonce: "n-1" });
  }) as typeof fetch;
});
afterEach(async () => {
  await ui.close();
  globalThis.fetch = realFetch;
  Reflect.deleteProperty(globalThis, "ethereum");
});

const wallet = (answer: (method: string) => unknown) => Object.defineProperty(globalThis, "ethereum", {
  configurable: true,
  value: { request: async (call: { method: string; params?: unknown[] }) => { asked.push(call); const a = answer(call.method); if (a instanceof Error) throw a; return a; } },
});
const text = () => ui.container.textContent ?? "";
const said = (role: "alert" | "status") => ui.container.querySelector(`p[role="${role}"]`)?.textContent ?? null;
const box = (start: string) => Array.from(ui.container.querySelectorAll("input")).find((i) => i.placeholder.startsWith(start))!;
const button = (label: string) => Array.from(ui.container.querySelectorAll("button")).find((b) => b.textContent === label)!;
async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(ui.dom.window.HTMLInputElement.prototype, "value")!.set!;
  await act(async () => { setter.call(input, value); input.dispatchEvent(new ui.dom.window.Event("input", { bubbles: true })); });
}
const show = () => ui.render(React.createElement(HolderLink));
async function toTheMessage() {
  await show();
  await type(box("0x… the wallet"), ` ${HOLDER} `);
  await ui.click("link this wallet");
}

describe("linking a wallet", () => {
  it("asks for the message only for a whole address, and shows it whole", async () => {
    await show();
    assert.deepEqual(sent, [{ url: "/api/holder", method: "PATCH", body: null }]);
    assert.equal(button("link this wallet").disabled, true);
    await type(box("0x… the wallet"), HOLDER.slice(0, 41));
    assert.equal(button("link this wallet").disabled, true, "one character short is not an address");
    await type(box("0x… the wallet"), ` ${HOLDER} `);
    assert.equal(button("link this wallet").disabled, false);
    await ui.click("link this wallet");
    assert.equal(sent[1]!.url, `/api/holder?holder=${HOLDER}`);
    assert.equal(ui.container.querySelector("textarea")!.value, MESSAGE);
    assert.ok(text().includes(HOLDER.toLowerCase()), "and names the wallet it is for");
    assert.equal(button("finish linking").disabled, true, "nothing to send without a signature");
  });

  it("signs in this browser, and sends nothing before the second press", async () => {
    wallet((method) => (method === "personal_sign" ? "0xsigned" : [HOLDER]));
    await toTheMessage();
    await ui.click("sign with my wallet");
    assert.deepEqual(asked, [{ method: "eth_requestAccounts" }, { method: "personal_sign", params: [MESSAGE, HOLDER.toLowerCase()] }]);
    assert.equal(said("status"), "Signed. Submit it below to finish linking.");
    assert.equal(sent.filter((s) => s.method === "POST").length, 0);

    answers.patch = [{ linked: { address: HOLDER.toLowerCase(), at: 1 }, reads: "linked", proof: "counting" }];
    await ui.click("finish linking");
    assert.deepEqual(sent.slice(2), [
      { url: "/api/holder", method: "POST", body: { holder: HOLDER, signature: "0xsigned", nonce: "n-1" } },
      { url: "/api/holder", method: "PATCH", body: null },
    ]);
    assert.equal(said("status"), "Linked. Your tier now reads this wallet's balance.");
    assert.ok(!ui.container.querySelector("textarea"), "the message is done with");
    assert.match(text(), /Your tier reads 0xabc0+1, proved by a signature from that wallet\./);
  });

  it("takes a signature made anywhere else, and says when the wallet left another account", async () => {
    await toTheMessage();
    await ui.click("sign with my wallet");
    assert.equal(said("status"), "No wallet extension found here — sign the message elsewhere and paste it below.");
    await type(box("0x… paste"), " 0xpasted ");
    answers.post = Response.json({ moved: true });
    await ui.click("finish linking");
    assert.deepEqual(sent.find((s) => s.method === "POST")!.body, { holder: HOLDER, signature: "0xpasted", nonce: "n-1" });
    assert.match(said("status")!, /moved here from another merrymen account, where it no longer counts/);
  });

  it("a refusal keeps the message and the signature, and says the server's own words", async () => {
    await toTheMessage();
    await type(box("0x… paste"), "0xwrong");
    answers.post = Response.json({ error: "That signature is not from this wallet." }, { status: 400 });
    await ui.click("finish linking");
    assert.equal(said("alert"), "That signature is not from this wallet.");
    assert.equal(ui.container.querySelector("textarea")!.value, MESSAGE);
    assert.equal(box("0x… paste").value, "0xwrong");
    assert.equal(sent.filter((s) => s.method === "PATCH").length, 1, "nothing changed, so nothing is read again");
  });

  it("a wallet that says no is not a fault, and any other failure says what to try", async () => {
    wallet((method) => (method === "personal_sign" ? new Error("User rejected the request.") : [HOLDER]));
    await toTheMessage();
    await ui.click("sign with my wallet");
    assert.equal(said("alert"), "That request was rejected in your wallet.");
    wallet(() => new Error("unknown account"));
    await ui.click("sign with my wallet");
    assert.match(said("alert")!, /check it is set to the wallet you named, or paste a signature below/);
    assert.equal(sent.filter((s) => s.method === "POST").length, 0);
  });

  it("cancel throws the message away, and asks for a new one next time", async () => {
    await toTheMessage();
    await ui.click("cancel");
    assert.ok(!ui.container.querySelector("textarea"));
    await ui.click("link this wallet");
    assert.equal(sent.filter((s) => s.method === "GET").length, 2);
  });

  it("copies the message exactly, and a blocked clipboard breaks nothing", async () => {
    const copied: string[] = [];
    await toTheMessage();
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (v: string) => { copied.push(v); } } });
    await ui.click("copy message");
    assert.deepEqual(copied, [MESSAGE]);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
    await ui.click("copy message");
  });
});

describe("a wallet already linked", () => {
  it("links the same wallet again with a fresh message", async () => {
    answers.patch = [{ linked: { address: LINKED, at: 1 }, reads: "none", proof: "claimed-elsewhere" }];
    await show();
    await ui.click("link it again");
    assert.equal(sent[1]!.url, `/api/holder?holder=${LINKED}`);
    assert.ok(text().includes(`Sign this exact message with ${LINKED}`));
  });

  it("says what the tier reads after an unlink from the read that follows it, not from hope", async () => {
    answers.patch = [{ linked: { address: LINKED, at: 1 }, reads: "linked", proof: "counting" }, { linked: null, reads: "none", proof: null }];
    await show();
    await ui.click("unlink");
    assert.deepEqual(sent.map((s) => s.method), ["PATCH", "DELETE", "PATCH"]);
    assert.match(said("status")!, /^Unlinked\. The wallet you sign in with powers another merrymen account right now/);
  });

  it("a refused unlink is not an unlink", async () => {
    answers.patch = [{ linked: { address: LINKED, at: 1 }, reads: "linked", proof: "counting" }];
    answers.delete = Response.json({ error: "Try again in a minute." }, { status: 503 });
    await show();
    await ui.click("unlink");
    assert.equal(said("alert"), "Try again in a minute.");
    assert.deepEqual(sent.map((s) => s.method), ["PATCH", "DELETE"]);
    assert.ok(text().includes(LINKED), "it is still linked");
  });
});
