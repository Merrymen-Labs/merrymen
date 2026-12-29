/**
 * WHILE SOMETHING IS BEING SIGNED THE PAGE STAYS. Whoever pressed Back in the browser in the middle of a signature came to
 * another page and never read how it ended. Nothing in the app leads away then, Back comes back here, the window asks before
 * it closes; and it is all over at once when the signature is through, because what follows is often a page that is loaded.
 */
import assert from "node:assert/strict";
import { it } from "node:test";
import { act, createElement as h } from "react";
import { open } from "../stand-in";
import { Framed, useFrame } from "./frame";

it("holds against our own links, the browser's Back and the closing window, and lets go at once", async () => {
  let f!: ReturnType<typeof useFrame>; const Probe = () => { f = useFrame(); return h("p", null, f.locked ?? "free"); }, app = () => h(Framed, { solana: false, perps: false, children: h(Probe) });
  const p = await open("/money", {}, { app }), win = p.dom.window; try {
    const goes = async (href: string) => { await act(async () => f.go(href)); await p.settle(); }, asks = () => { const e = new win.Event("beforeunload", { cancelable: true }); win.dispatchEvent(e); return e.defaultPrevented; };
    const back = async () => { await act(async () => { const heard = new Promise((ok) => win.addEventListener("popstate", ok, { once: true })); win.history.back(); await heard; }); await p.settle(); };
    await goes("/deposit"); assert.equal(p.at(), "/deposit"); assert.equal(asks(), false);
    let one!: () => void, two!: () => void; await act(async () => { one = f.lock("I'm signing."); two = f.lock("I'm sending."); }); assert.match(p.text(), /^I'm sending\./, "the last one says why");
    await goes("/home"); assert.equal(p.at(), "/deposit"); await back(); assert.equal(p.at(), "/deposit", "Back comes back here"); await back(); assert.equal(p.at(), "/deposit", "as often as it is pressed"); assert.equal(asks(), true);
    await act(async () => { two(); assert.equal(asks(), true, "the other one still holds it"); one(); assert.equal(asks(), false, "in the same moment, not with the next picture"); });
    await back(); assert.equal(p.at(), "/money"); await goes("/home"); assert.equal(p.at(), "/home");
  } finally { await p.done(); }
});
