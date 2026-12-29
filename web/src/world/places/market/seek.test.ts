import assert from "node:assert/strict";
import { test } from "node:test";
import { addressesIn, agentIn, fit, fitAddress, lit, namesakes, near, seek, tradeIn, type Thing } from "./seek";

const A = "0x12ab00000000000000000000000000000089ef00", B = "0x34cd00000000000000000000000000000012aa00";
const thing = (it: string, id: string | null, names: string[], weight = 0): Thing<string> => ({ it, id, names, weight });

test("a pasted text gives up its address, whatever stands around it", () => {
  assert.deepEqual(addressesIn(A), [A]);
  assert.deepEqual(addressesIn(`https://robinhoodchain.blockscout.com/token/${A.toUpperCase().replace("0X", "0x")}?tab=holders`), [A]);
  assert.deepEqual(addressesIn(`look at ${A}, not ${B}. ${A}`), [A, B]);
  assert.deepEqual(addressesIn("0x12ab"), []);
  const S = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"; assert.deepEqual(addressesIn(`https://solscan.io/token/${S}?x=1 ${A}`, true), [A, S]); assert.deepEqual(addressesIn(S), [], "where nobody reads Solana it is no address");
  assert.deepEqual(addressesIn(`${S}${S}`, true), [], "the number of a trade is longer"); assert.deepEqual([fitAddress(S, S), fitAddress(S, S.toLowerCase()), fitAddress(S, "DezXAZ8z"), fitAddress(S, "DezX…B263"), fitAddress(S, "dez")], [0, null, 1, 0, null]);
});
test("the number of a trade is never taken for an address", () => {
  const tx = `0x${"ab".repeat(32)}`;
  assert.deepEqual(addressesIn(tx), []); assert.deepEqual(addressesIn(`https://x.dev/tx/${tx}`), []);
  assert.equal(tradeIn(tx), true); assert.equal(tradeIn(A), false);
});
test("a link to an agent is known", () => {
  assert.equal(agentIn("https://app.merrymen.dev/a/shogunshogun0000"), "shogunshogun0000"); assert.equal(agentIn("https://x.dev/about"), null);
});
test("this very name first, then what begins with it, then a word of it, then anywhere", () => {
  assert.equal(fit(["PEPE"], "$pepe"), 0); assert.equal(fit(["Pepe Classic"], "pepe"), 1); assert.equal(fit(["Little Pepe"], "pep"), 2); assert.equal(fit(["Superpepe"], "pepe"), 3); assert.equal(fit(["Frog"], "pepe"), null);
  assert.equal(fit(["NVDA", "NVIDIA"], "nvidia"), 0); assert.equal(fit(["🐸🐸🐸"], "🐸🐸🐸"), 0); assert.equal(fit(["a"], ""), null);
  assert.equal(fit(["Tesla"], "t"), 1); assert.equal(fit(["Little Tree"], "t"), 2); assert.equal(fit(["Alphabet"], "t"), null);
});
test("an address is found by its ends, as they stand on a row", () => {
  assert.equal(fitAddress(A, "0x12ab…ef00"), 0); assert.equal(fitAddress(A, "0x12ab...ef00"), 0); assert.equal(fitAddress(B, "0x12ab…ef00"), null);
  assert.equal(fitAddress(A, A.toUpperCase()), 0); assert.equal(fitAddress(A, "0x12"), 1); assert.equal(fitAddress(A, "0x"), null); assert.equal(fitAddress(A, "ef00"), 3);
});
test("both coins of one name are found, and the busier one stands first", () => {
  const all = [thing("quiet", A, ["Pepe"], 3), thing("busy", B, ["PEPE"], 900), thing("other", null, ["Moss"], 5)];
  assert.deepEqual(seek(all, "pepe").map((h) => h.it), ["busy", "quiet"]); assert.equal(namesakes(["Pepe", "PEPE", "Moss"]), 2); assert.equal(namesakes(["Pepe", "Moss", null]), 1);
});
test("a busy coin that only has the letters somewhere never stands before the one that is meant", () => {
  assert.deepEqual(seek([thing("inside", A, ["Superrobin"], 1e9), thing("meant", null, ["Robin"], 0)], "robin").map((h) => h.it), ["meant", "inside"]);
});
test("what a machine gave somebody counts only once most of it is written", () => {
  const all: Thing<string>[] = [{ ...thing("robin", null, ["Robin"]), whole: "pepepepe00001111" }];
  assert.deepEqual(seek(all, "pe"), []); assert.deepEqual(seek(all, "pepepepe0000").map((h) => h.it), ["robin"]);
});
test("a finger that slipped is forgiven, a short word is not guessed at", () => {
  const all = [thing("pepe", A, ["Pepe Classic"]), thing("frog", B, ["Frog Pond"]), thing("nvda", null, ["NVDA", "NVIDIA"])];
  assert.deepEqual(near(all, "pepw"), ["pepe"]); assert.deepEqual(near(all, "forg"), ["frog"]); assert.deepEqual(near(all, "nviida"), ["nvda"]); assert.deepEqual(near(all, "nv"), []); assert.deepEqual(near(all, "0x12ac"), []); assert.deepEqual(near(all, "elephant"), []);
});
test("the letters that were typed are marked where they stand, at the beginning of a word if they are there too", () => {
  assert.deepEqual(lit("Pepe Classic", "pe"), ["", "Pe", "pe Classic"]); assert.deepEqual(lit("Little Pepe", "$PEP"), ["Little ", "Pep", "e"]); assert.deepEqual(lit("Hoodin ogsnake", "o"), ["Hoodin ", "o", "gsnake"]); assert.deepEqual(lit("Superpepe", "pe"), ["Su", "pe", "rpepe"]); assert.equal(lit("Frog", "pe"), null); assert.equal(lit("Frog", " "), null);
});
