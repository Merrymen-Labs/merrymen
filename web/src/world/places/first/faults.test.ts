/**
 * WHAT GOES WRONG HAS A NAME IN THE LOGIC AND A SENTENCE ON THE PAGE. So a page is in one language down to its last refusal:
 * the hook that signs has no words of its own, every name it can give has a sentence here, and what a wallet or our service
 * said itself is read as it came.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import ts from "typescript";
import { isWallTooWide } from "@merrymen/core";
import { because, CreateError, faultOf, SETUP_STATUS, type CreateFault, type PlainFault } from "../../logic/create-fault";
import { sayOf } from "../../words";
import { coinWords, faultWords, statusWords } from "./readable";
import { FIRST } from "./words";

const say = sayOf(FIRST), read = (f: string) => readFileSync(new URL(`../../logic/${f}`, import.meta.url), "utf8"), told = (f: CreateFault) => faultWords(say, f);
const NAMES = [.../export type PlainFault =([\s\S]*?);/.exec(read("create-fault.ts"))![1]!.matchAll(/"(\w+)"/g)].map((m) => m[1] as PlainFault);

describe("every name has a sentence", () => {
  it("a whole one, that says what is so or what to do, and never the name itself", () => {
    assert.ok(NAMES.length >= 20, String(NAMES.length));
    for (const why of NAMES) { const words = told({ why }); assert.equal(words, FIRST[`f_${why}`]); assert.match(words, /^[A-Z].{15,}[.?]$/, why); assert.doesNotMatch(words, /[{}]|\bf_/, why); }
  });
  it("and no sentence lies there that nobody can come to", () => {
    const known = new Set<string>([...NAMES, "twoWays", "range", "amount", "leftOut", "away", "and", "approving", "checking", "coin_form", "coin_energy", "coin_twice", "coin_name"].map((k) => `f_${k}`));
    assert.deepEqual(Object.keys(FIRST).filter((k) => k.startsWith("f_") && !known.has(k)), []);
  });
  it("a coin that was refused is called by its name", () => {
    assert.equal(coinWords(say, { why: "name", coin: "TSLA" }), "Something else is called TSLA here. Give this coin another short name."); for (const why of ["form", "energy", "twice"] as const) assert.match(coinWords(say, { why, coin: "TEST" }), /\.$/, why);
  });
});

describe("an amount", () => {
  it("is asked about by the name of its field, with both ways to read it, and with the least and the most", () => {
    assert.equal(told({ why: "twoWays", field: "trade", a: 1000, b: 1 }), "The most for one buy: that reads as either 1000 or 1. Which did you mean?");
    assert.equal(told({ why: "range", field: "day", min: 0.01, max: 1_000_000 }), "The most in one day: between $0.01 and $1,000,000, please.");
    assert.match(told({ why: "amount", field: "trade" }), /^The most for one buy: an amount, please, for example 10 or 10[.,]50\.$/);
  });
});

describe("settings our service did not take", () => {
  const left = (...keys: string[]) => told({ why: "leftOut", keys });
  it("are named, one or many, and it is said that nothing was signed", () => {
    assert.match(left("liveTradingEnabled"), /left out "[^"]+"\. Nothing was signed\./); assert.match(left("liveTradingEnabled", "tickSeconds"), /left out "[^"]+" and "[^"]+"\. Nothing/); assert.match(left("liveTradingEnabled", "tickSeconds", "strategy"), /left out "[^"]+", "[^"]+" and "[^"]+"\. Nothing/);
    assert.match(left("aThingNobodyNamed"), /"aThingNobodyNamed"/);
  });
});

describe("what somebody else said", () => {
  it("is read as it came, without what their library writes under it", () => {
    assert.equal(told({ why: "said", words: "settings unavailable" }), "settings unavailable"); assert.equal(told({ why: "said", words: "The network is busy.\n\nRequest body: {}\nVersion: viem@2.0.0" }), "The network is busy.");
    assert.equal(told({ why: "said", words: "User rejected the request.\n\nVersion: viem@2.0.0" }), FIRST.hSaidNo);
    for (const words of ["Failed to fetch", "HTTP request failed.\n\nURL: https://rpc.example.org\nRequest body: {}\n\nDetails: Failed to fetch\nVersion: viem@2.0.0"]) assert.equal(told({ why: "said", words }), FIRST.f_away);
  });
  it("a permission that covers too much is still known by its words, so the way out stands beside them", () => assert.ok(isWallTooWide(told({ why: "said", words: "Your trading permission is too large to sign safely. Remove at least 2 custom tokens, then sign again." }))));
  it("what was thrown keeps its name on the way through a library, and silence is said as silence", async () => {
    const through = async (step: () => Promise<void>) => { try { await step(); return null; } catch (e) { return faultOf(e); } };
    assert.deepEqual(await through(async () => { throw because("another"); }), { why: "another" }); assert.ok(because("login") instanceof Error); assert.deepEqual(faultOf(new CreateError({ why: "leftOut", keys: ["x"] })), { why: "leftOut", keys: ["x"] });
    assert.deepEqual(faultOf(new Error("the wallet is locked")), { why: "said", words: "the wallet is locked" }); for (const nothing of [new Error(""), new Error("  "), "no", undefined]) assert.deepEqual(faultOf(nothing), { why: "other" });
  });
  it("while it signs, too: the hook's two are words of this place, the library's stand as they are", () => { assert.equal(statusWords(say, SETUP_STATUS.approving), FIRST.f_approving); assert.equal(statusWords(say, SETUP_STATUS.checking), FIRST.f_checking); assert.equal(statusWords(say, "sealing the permission grant…"), "sealing the permission grant…"); assert.equal(statusWords(say, ""), ""); });
});

describe("the hook that signs speaks no language", () => {
  /** What a new agent is called until somebody names it; and an answer that is not this login's, thrown away where it is read. */
  const NAMED = new Set(["My Merryman", "somebody else's settings"]);
  /** The word at the top of a file is for the tool that builds it. */
  const DIRECTIVE = "use client";
  for (const file of ["useCreate.ts", "useStartAgain.ts", "coin-fault.ts", "create-fault.ts"]) it(file, () => {
    const source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS), said: string[] = [];
    const walk = (n: ts.Node): void => {
      const text = ts.isStringLiteralLike(n) ? n.text : ts.isTemplateExpression(n) ? n.head.text + n.templateSpans.map((s) => `·${s.literal.text}`).join("") : null;
      if (text && /[a-z]{2,}[,.:]? [a-z]{2,}/i.test(text) && text !== DIRECTIVE && !NAMED.has(text)) said.push(text); ts.forEachChild(n, walk);
    };
    walk(source); assert.deepEqual(said, []);
  });
});
