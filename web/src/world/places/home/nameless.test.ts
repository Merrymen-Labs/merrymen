/** The two lines for owners who were there before: a name of their own, and that it is still the same agent. On the whole page. */
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { act } from "react";
import { DEFAULT_AGENT_NAME } from "@merrymen/core";
import { FEED, open } from "../../stand-in";
import { isStockName } from "./nameless";

type Page = Awaited<ReturnType<typeof open>>; let p: Page | null = null; afterEach(async () => { await p?.done(); p = null; });
/** This browser has known the app as it looks now since a certain moment. */
const since = (at: number) => ({ before: (w: Window) => w.localStorage.setItem("merrymen.world.since", String(at)) });
const feed = (name: string, nameSource: string) => ({ feed: { ...FEED, agent: { ...FEED.agent, name, nameSource } } }), asks = () => /Give me a name of my own/.test(p!.hill());

it("only a starter name that was really read counts", () => {
  const a = { name: DEFAULT_AGENT_NAME, slug: "robin" };
  assert.equal(isStockName({ ...a, nameSource: "settings" }), true); assert.equal(isStockName({ ...a, name: " my merryman ", nameSource: "ledger" }), true);
  assert.equal(isStockName({ ...a, nameSource: "fallback" }), false); assert.equal(isStockName({ ...a, nameSource: null }), false); assert.equal(isStockName({ ...a, name: "Shogun", nameSource: "settings" }), false); assert.equal(isStockName(null), false);
});
it("asks on Home, leads to where names are given, and does not ask again after that", async () => {
  p = await open("/home", feed("My Merryman", "settings"), since(1)); await p.settle(); assert.equal(asks(), true);
  await p.tap("Give me a name of my own"); assert.equal(p.at(), "/settings#name");
  await p.go("/home"); await p.settle(); assert.equal(asks(), false);
});
it("asks nobody whose agent has a name, or whose name could not be read", async () => {
  p = await open("/home", feed("Shogun", "settings"), since(1)); await p.settle(); assert.equal(asks(), false); await p.done();
  p = await open("/home", feed("My Merryman", "fallback"), since(1)); await p.settle(); assert.equal(asks(), false);
});
it("no is an answer: put away, it is not asked again", async () => {
  p = await open("/home", feed("My Merryman", "settings"), since(1)); await p.settle(); const line = [...p.container.querySelectorAll('.home-notes li[data-kind="name"]')][0]!; assert.ok(line);
  await act(async () => line.querySelector<HTMLElement>(".home-x")!.click()); await p.settle(); assert.equal(asks(), false); assert.equal(p.dom.window.localStorage.getItem("merrymen.keep-name.robin") ?? p.dom.window.localStorage.getItem("merrymen.keep-name.unlinked"), "1");
});
it("an owner from before is told once that it is still the same agent; whoever signed in the new app is not", async () => {
  const says = () => /Everything looks new here/.test(p!.hill());
  p = await open("/home", feed("Shogun", "settings")); await p.settle(); assert.equal(says(), true, "signed long before this browser saw it as it is now"); await p.done();
  p = await open("/home", feed("Shogun", "settings"), since(1)); await p.settle(); assert.equal(says(), false);
});
