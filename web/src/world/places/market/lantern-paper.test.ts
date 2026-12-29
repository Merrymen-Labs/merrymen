import assert from "node:assert/strict";
import test from "node:test";
import { coinColours, hashOf as drawnHash } from "../../engine/coin";
import { coloursOf, hashOf, lanternOf } from "./lantern-paper";

/** The row and the sky show one lantern for one coin. The sums are written twice, so that a list of coins does not load the engine; this holds the two together. */
test("a coin's lantern on the page is the one in the sky", () => {
  for (let i = 0; i < 400; i++) { const seed = `0x${(i * 7919).toString(16).padStart(40, "0")}`; assert.equal(hashOf(seed), drawnHash(seed)); assert.deepEqual([...coloursOf(seed)], [...coinColours(seed)]); }
});
test("a lantern is always the same for its address, and coins differ", () => {
  const a = lanternOf("0x12ab00000000000000000000000000000089ef00"), all = new Set(Array.from({ length: 200 }, (_, i) => { const l = lanternOf(`0x${i.toString(16).padStart(40, "a")}`); return `${l.shape} ${l.colours.join()} ${l.holes}`; }));
  assert.deepEqual(a, lanternOf("0x12ab00000000000000000000000000000089ef00")); assert.ok(all.size > 120, `${all.size} of 200 look different`);
  for (const d of [a.body, a.holes, a.ribs]) assert.ok(!/NaN|undefined|Infinity/.test(d));
});
