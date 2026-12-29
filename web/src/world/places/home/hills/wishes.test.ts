/** Which coins may be asked for, which wait for a signature, and what this device remembers of it. */
import assert from "node:assert/strict";
import test from "node:test";
import type { Proposal } from "@/app/api/proposals/route";
import { TAKEN, knownAs } from "../../../logic/shared-name";
import { readFileSync } from "node:fs";
import { LIST_HOLDS, allAtOnce, changeKept, inLine, onFrom, readKept, roomIn, stocksOnly, turnedDown, wishesOf, without } from "./wishes";

const at = (n: number) => `0x${n.toString(16).padStart(40, "a")}` as `0x${string}`, NOW = 1_800_000_000_000, DAY = 86_400_000;
const coin = (n: number, symbol: string, o: Partial<Proposal> = {}): Proposal => ({ token: at(n), symbol, decimals: 18, indexLabel: "whatever its maker wrote", conviction: 3, reason: "It moved.", onCurve: false, priceUsd: 1, fdvUsd: 1, volume24hUsd: 1, buyers24h: 1, watched: false, ...o });
const none = { names: TAKEN, added: new Set<string>(), settings: null, aside: new Set<string>(), open: null }, is = (list: Proposal[], o: Partial<Parameters<typeof wishesOf>[1]> = {}) => wishesOf(list, { ...none, ...o }).map((w) => w.is);

test("a new coin is asked for, one that was added waits, also when it was added on another day", () => {
  const list = [coin(1, "ACORN"), coin(2, "OWL"), coin(3, "BRIAR", { watched: true })], settings = { values: { basketSymbols: ["BRIAR"] } };
  assert.deepEqual(is(list), ["asked", "asked", "asked"]);
  assert.deepEqual(is(list, { added: new Set([at(2)]), settings }), ["asked", "waits", "waits"]);
  assert.deepEqual(is(list, { settings: { values: { basketSymbols: ["OWL"] } } }), ["asked", "asked", "asked"], "in the basket by name and not on the list is another coin of that name, or none");
  assert.deepEqual(is([coin(3, "BRIAR", { watched: true })], { settings: { values: { basketSymbols: [] }, defaults: { basketSymbols: ["BRIAR"] } } }), ["asked"], "on the list and taken out of the basket: the owner decides again");
});

test("a name that something else has is never asked for, not even when it is on the list", () => {
  assert.deepEqual(is([coin(1, "NVDA"), coin(2, "OWL")]), ["shared", "asked"]);
  assert.deepEqual(is([coin(1, "nvda", { watched: true })], { settings: { values: { basketSymbols: ["nvda"] } } }), ["shared"]);
  assert.deepEqual(is([coin(1, "OWL"), coin(2, "OWL"), coin(3, "ACORN")]), ["shared", "shared", "asked"], "two wishes with one name");
  assert.deepEqual(is([coin(1, "MOSS")], { names: [...TAKEN, ...knownAs(at(9), "mine", ["MOSS"])] }), ["shared"], "a coin that is held already has it");
  assert.deepEqual(is([coin(1, "MOSS")], { names: [...TAKEN, ...knownAs(at(1), "mine", ["MOSS"])] }), ["asked"], "it is that very coin");
});

test("put off means folded away, except for the one an address is about", () => {
  const list = [coin(1, "ACORN"), coin(2, "OWL")], aside = new Set([at(1)]);
  assert.deepEqual(is(list, { aside }), ["aside", "asked"]); assert.deepEqual(is(list, { aside, open: at(1).toUpperCase().replace("0X", "0x") }), ["asked", "asked"]);
  assert.deepEqual(is(list, { aside, added: new Set([at(1)]) }), ["waits", "asked"], "a yes is said louder than a not now");
});

test("what was put aside lies at the end, and what is looked at again opens right there", () => {
  const list = [coin(1, "ACORN"), coin(2, "OWL"), coin(3, "BRIAR"), coin(4, "WREN")], line = (aside: number[], looked: number[] = []) => inLine(wishesOf(list, { ...none, aside: new Set(aside.map(at)) }), looked.map(at)), names = (l: ReturnType<typeof line>) => l.map((w) => w.p.symbol).join(" ");
  assert.equal(names(line([])), "ACORN OWL BRIAR WREN"); assert.equal(names(line([1])), "OWL BRIAR WREN ACORN"); assert.equal(names(line([], [1])), "OWL BRIAR WREN ACORN", "it stays where it was touched"); assert.equal(names(line([2], [1])), "BRIAR WREN ACORN OWL"); assert.equal(names(line([], [2, 1])), "BRIAR WREN OWL ACORN");
  assert.equal(names(inLine(wishesOf(list, { ...none, added: new Set([at(2)]) }), [])), "ACORN BRIAR WREN", "what was said yes to hangs on the string and stands in no line");
  const all = line([]), last = line([1, 2, 3]); assert.equal(onFrom(all, all[0]!), at(2)); assert.equal(onFrom(all, all[3]!), at(3), "after the last one it is the one before"); assert.equal(onFrom(last, last[0]!), at(4), "nothing is left to answer: its own line");
});

test("one yes for several never means one that was put off, or that shares a name", () => {
  const all = (list: Proposal[], o: Partial<Parameters<typeof wishesOf>[1]> = {}) => allAtOnce(wishesOf(list, { ...none, ...o }), null).map((w) => w.p.symbol), three = [coin(1, "ACORN"), coin(2, "OWL"), coin(3, "BRIAR")];
  assert.deepEqual(all(three), ["ACORN", "OWL", "BRIAR"]); assert.deepEqual(all(three, { added: new Set([at(1)]) }), ["OWL", "BRIAR"]); assert.deepEqual(all(three, { added: new Set([at(1), at(2)]) }), [], "one is left: it has its own yes");
  assert.deepEqual(all(three, { aside: new Set([at(3)]) }), ["ACORN", "OWL"]); assert.deepEqual(all([...three, coin(4, "TSLA")]), ["ACORN", "OWL", "BRIAR"]); assert.deepEqual(all([coin(1, "ACORN")]), []);
});

test("the list has an end, and a yes that cannot fit is not offered", () => {
  const list = (n: number) => ({ values: { basketSymbols: Array.from({ length: n }, (_, i) => `S${i}`) } }), three = wishesOf([coin(1, "ACORN"), coin(2, "OWL"), coin(3, "BRIAR")], none);
  assert.equal(roomIn(null), null); assert.equal(roomIn({ values: {}, defaults: { basketSymbols: ["QQQ", "NVDA", "TSLA"] } }), 7, "who never chose has the list everybody starts with"); assert.equal(roomIn(list(10)), 0); assert.equal(roomIn(list(12)), 0);
  assert.equal(allAtOnce(three, roomIn(list(7))).length, 3); assert.equal(allAtOnce(three, roomIn(list(8))).length, 0); assert.equal(allAtOnce(three, roomIn(null)).length, 3, "nobody is turned away because the list was not read");
  assert.match(readFileSync(new URL("../../../../app/api/settings/route.ts", import.meta.url), "utf8"), new RegExp(`legs\\.length > ${LIST_HOLDS}\\) errors\\.push\\("basketSymbols: at most ${LIST_HOLDS} legs"`), "the settings' own limit and their words for it");
});

test("a refusal is said in words, not in the names of fields", () => {
  assert.equal(turnedDown("basketSymbols: at most 10 legs"), "full"); assert.equal(turnedDown("customTokens: symbol is already used basketSymbols: at most 10 legs"), "full");
  assert.deepEqual(turnedDown("customTokens: must be a list"), { said: "Must be a list" }); assert.deepEqual(turnedDown("could not read your settings"), { said: "Could not read your settings" }); assert.deepEqual(turnedDown("Failed to fetch"), { said: "Failed to fetch" });
});

test("stocks only is what the owner chose, never what was not read", () => {
  assert.equal(stocksOnly(null), false); assert.equal(stocksOnly({ values: {}, defaults: { assetMode: "all" } }), false); assert.equal(stocksOnly({ values: { assetMode: "stocks" }, defaults: { assetMode: "all" } }), true);
});

test("this device keeps it for each login apart, forgets it after a month, and survives whatever else is written there", () => {
  const box = new Map<string, string>(), store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) };
  changeKept(store, "0xAA", NOW, (k) => ({ ...k, aside: { ...k.aside, [at(1)]: NOW } })); changeKept(store, "0xbb", NOW, (k) => ({ ...k, yes: { ...k.yes, [at(2)]: { symbol: "OWL", atMs: NOW } } }));
  assert.deepEqual(readKept(store, "0xaa", NOW), { aside: { [at(1)]: NOW }, yes: {} }); assert.deepEqual(readKept(store, "0xBB", NOW).yes, { [at(2)]: { symbol: "OWL", atMs: NOW } });
  assert.deepEqual(readKept(store, "0xaa", NOW + 31 * DAY).aside, {});
  assert.deepEqual(changeKept(store, "0xaa", NOW, (k) => ({ ...k, aside: without(k.aside, [at(1)]) })), { aside: {}, yes: {} });
  for (const bad of ["", "[]", "null", "{", JSON.stringify({ "0xaa": { aside: { "not an address": NOW, [at(3)]: "soon" }, yes: { [at(4)]: null, [at(5)]: { symbol: 5, atMs: NOW } } } })]) { box.set("merrymen.wishes.v1", bad); assert.deepEqual(readKept(store, "0xaa", NOW), { aside: {}, yes: {} }, bad); }
  assert.deepEqual(readKept(null, "0xaa", NOW), { aside: {}, yes: {} });
  const refuses = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } }; assert.deepEqual(changeKept(refuses, "0xaa", NOW, (k) => ({ ...k, aside: { [at(1)]: NOW } })).aside, { [at(1)]: NOW }, "for this page it holds all the same");
});
