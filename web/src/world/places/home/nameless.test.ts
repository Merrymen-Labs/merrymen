/** The starter name: who is asked for a name of their own, and how often. On the whole page. */
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { DEFAULT_AGENT_NAME } from "@merrymen/core";
import { FEED, open } from "../../stand-in";
import { isStockName } from "./nameless";

type Page = Awaited<ReturnType<typeof open>>; let p: Page | null = null; afterEach(async () => { await p?.done(); p = null; });
const feed = (name: string, nameSource: string) => ({ feed: { ...FEED, agent: { ...FEED.agent, name, nameSource } } }), asks = () => /Give me a name of my own/.test(p!.hill());

it("only a starter name that was really read counts", () => {
  const a = { name: DEFAULT_AGENT_NAME, slug: "robin" };
  assert.equal(isStockName({ ...a, nameSource: "settings" }), true); assert.equal(isStockName({ ...a, name: " my merryman ", nameSource: "ledger" }), true);
  assert.equal(isStockName({ ...a, nameSource: "fallback" }), false); assert.equal(isStockName({ ...a, nameSource: null }), false); assert.equal(isStockName({ ...a, name: "Shogun", nameSource: "settings" }), false); assert.equal(isStockName(null), false);
});
it("asks on Home, leads to where names are given, and does not ask again after that", async () => {
  p = await open("/home", feed("My Merryman", "settings")); await p.settle(); assert.equal(asks(), true);
  await p.tap("Give me a name of my own"); assert.equal(p.at(), "/settings#name");
  await p.go("/home"); await p.settle(); assert.equal(asks(), false);
});
it("asks nobody whose agent has a name, or whose name could not be read", async () => {
  p = await open("/home", feed("Shogun", "settings")); await p.settle(); assert.equal(asks(), false); await p.done();
  p = await open("/home", feed("My Merryman", "fallback")); await p.settle(); assert.equal(asks(), false);
});
