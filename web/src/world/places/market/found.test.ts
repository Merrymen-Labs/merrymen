import assert from "node:assert/strict";
import test from "node:test";
import type { AnyRow } from "../../logic/market-rows";
import { almost, firstOf, sift, type Agent, type Coin } from "./found";
import type { Thing } from "./seek";

const A = `0x${"a1".repeat(20)}`, B = `0x${"b2".repeat(20)}`, N = `0x${"d0".repeat(20)}`, X = `0x${"77".repeat(20)}`;
const coin = (id: string, label: string, weight = 1): Thing<Coin> => ({ it: { row: { id, label, name: label, kind: "coin" } as AnyRow }, id, names: [label], weight });
const stock = (id: string, symbol: string, name: string): Thing<AnyRow> => ({ it: { id, label: name, name, symbol, kind: "stock" } as AnyRow, id, names: [symbol, name], weight: 3 });
const agent = (slug: string, name: string): Thing<Agent> => ({ it: { live: { a: { slug, name } }, gone: null } as unknown as Agent, id: null, names: [name], whole: slug, weight: 1 });
const all = { coins: [coin(A, "NVDA", 9999), coin(B, "Robin Coin")], stocks: [stock(N, "NVDA", "NVIDIA")], agents: [agent("robinrobinrobin0", "Robin")] };

test("the stock stands before a coin that only took its ticker, however many bought the coin", () => {
  const f = sift(all, "nvda"); assert.deepEqual(f.order, ["stocks", "coins"]); assert.equal(firstOf(f)!.id, N); assert.equal(firstOf(f)!.href, `/t/${N}`);
});
test("anything else goes by how well it fits", () => { const f = sift(all, "robin"); assert.deepEqual(f.order, ["agents", "coins"]); assert.equal(firstOf(f)!.href, "/a/robinrobinrobin0"); });
test("a whole address opens itself, also when it is in none of our lists, and never something that is only called like it", () => {
  const odd = { ...all, coins: [...all.coins, coin(B.replace("b2", "b3"), X)] }, f = sift(odd, X); assert.deepEqual(f.whole, [X]); assert.equal(firstOf(f)!.id, X); assert.equal(firstOf(f)!.kind, null);
});
test("an address we know is shown once, as what it is", () => { const f = sift(all, A.toUpperCase().replace("0X", "0x")); assert.deepEqual(f.whole, []); assert.equal(firstOf(f)!.id, A); assert.equal(f.many, 1); });
test("nothing is nothing, and a guess is never opened as if it had been meant", () => {
  const f = sift(all, "nvdia"); assert.equal(f.many, 0); assert.equal(firstOf(f), null); assert.equal(almost(all, "nvdia").stocks[0]!.id, N);
});
