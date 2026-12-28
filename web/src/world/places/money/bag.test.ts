/** WHAT LEAVES, WHERE TO, AND UNDER WHICH NAME: the parts of a withdrawal that can be worked out without a page. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { bagOf, endedWord, exact, noteWord, onceMore, pictureOf, saidOf, stuckWord, unreadName, whyStuck, needsEther } from "./bag";
import { NOTHING_LEFT } from "../../logic/may-have-gone";
import { ownName, short } from "./names";
import { cleaned, whereOf } from "./pay";
import { MONEY } from "./words";

type Look = Parameters<typeof bagOf>[0]; const none = { state: "none" } as const, USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168";
const look = (more: Partial<Look> = {}): Look => ({ balances: [{ symbol: "USDG", amount: "11.4" }], classHoldings: [], otherVaults: [], classVaults: [], unreadable: [], ethLeg: { recoverable: "0.000984", reserve: "0.000216" }, ...more }) as Look;

describe("how much", () => {
  it("every digit that counts, and no other", () => { for (const [raw, said] of [["1063408.120000", "1,063,408.12"], ["20.000000", "20"], ["0.000000000000000001", "0.000000000000000001"], ["0", "0"], ["007.5", "7.5"], ["1000", "1,000"]] as const) assert.equal(exact(raw), said); });
  it("what nobody could count is not called nought", () => assert.equal(exact("unknown"), null));
  it("a raw count is a number too, and anything unforeseen stays as it was written", () => { assert.equal(exact("1063408 raw units"), "1,063,408"); assert.equal(exact("1e21"), "1e21"); assert.equal(exact("-3"), "-3"); });
});

describe("may it say all", () => {
  it("only when everything was read and nothing is known to stay", () => assert.equal(bagOf(look(), none).all, true));
  const not: [string, Partial<Look>, Parameters<typeof bagOf>[1]][] = [
    ["something could not be read", { unreadable: ["PEPE"] }, none], ["the network fee could not be read", { unreadable: ["gas price"] }, none], ["another vault holds something", { otherVaults: [{ vault: "0x1", version: 1, note: null, holdings: [{ symbol: "FROG", token: "0x2", amount: "9" }] }] } as Partial<Look>, none],
    ["a vault's past is not complete", { classVaults: [{ vault: "0x1", version: 1, note: "3 of this vault's own log entries could not be decoded by this build, so its history is incomplete — update before trusting this list", holdings: [] }] } as Partial<Look>, none],
    ["the launch vault holds coins", {}, { state: "holds", coins: 2, usdg: 0 }], ["the launch vault could not be read", {}, { state: "unread" }], ["nobody has looked there yet", {}, { state: "reading" }],
  ];
  const inLaunch = (vault: string | null, unreadable: string[] = []) => ({ newCoinVault: { vault, note: null, holdings: vault ? [{ token: "0x2", symbol: "FROG", amount: "9" }] : [] }, unreadable }) as Partial<Look>;
  not.push(["nobody could find the launch vault", inLaunch(null, ["the vault for new coins"]), none], ["one coin in it could not be read", inLaunch("0x1", ["PEPE in the vault for new coins"]), none]);
  for (const [why, more, launch] of not) it(`not while ${why}`, () => assert.equal(bagOf(look(more), launch).all, false));
});

describe("what lies in the launch vault", () => {
  const coins = (n: number) => Array.from({ length: n }, (_, i) => ({ token: `0x${i}`, symbol: `C${i}`, amount: "1.50" })), of = (n: number, more: Partial<Look> = {}) => bagOf(look({ newCoinVault: { vault: "0x1", note: null, holdings: coins(n) }, ...more } as Partial<Look>), { state: "holds", coins: 3, usdg: 1 });
  it("goes along, and what the page read by itself no longer counts", () => { const b = of(2); assert.deepEqual([b.fresh.map((t) => [t.coin, t.n]), b.goes.length, b.launch.state, b.all, b.steps], [[["C0", "1.5"], ["C1", "1.5"]], 1, "none", true, 2]); });
  it("one that could not be found is one line, and not a coin nobody could read as well", () => { const b = bagOf(look({ newCoinVault: { vault: null, note: "no answer", holdings: [] }, unreadable: ["the vault for new coins", "PEPE"] } as Partial<Look>), none); assert.deepEqual([b.launch.state, b.unread, b.fresh], ["unread", ["PEPE"], []]); });
  it("there is none: nothing is said; nobody looked: what the page read stands", () => { assert.equal(bagOf(look({ newCoinVault: null } as Partial<Look>), { state: "holds", coins: 3, usdg: 1 }).launch.state, "none"); assert.equal(bagOf(look(), { state: "holds", coins: 3, usdg: 1 }).launch.state, "holds"); });
  it("so many transactions, as the engine makes them", () => {
    const engine = readFileSync(new URL("../../../../../worker/src/recover.ts", import.meta.url), "utf8"); assert.match(engine, /const MOST_LEGS = 60;/); assert.match(engine, /const MOST_BACK = 20;/);
    assert.equal(bagOf(look(), none).steps, 1); assert.deepEqual([1, 20, 21, 45].map((n) => of(n).steps), [2, 2, 3, 4]); assert.equal(of(3, { classHoldings: [{ token: "0x9", symbol: "GRUB", amount: "1" }] } as Partial<Look>).steps, 3);
  });
  it("a coin that lies in both places is one disc in the picture", () => { const p = pictureOf(bagOf(look({ balances: [{ symbol: "FROG", address: "0x0", amount: "1" }], newCoinVault: { vault: "0x1", note: null, holdings: coins(2) } } as unknown as Partial<Look>), none)); assert.deepEqual(p.goes.map((d) => d.id), ["0x0", "0x1", "eth"]); });
});

describe("the engine's remarks", () => {
  it("are said in words people use", () => {
    for (const [note, key] of [["Morpho vault shares, shown at their USDG value. The shares move; redeem them at your leisure.", "nSavings"], ["Morpho vault shares — held, but the vault would not price them. They sweep regardless.", "nSavingsNo"], ["held, but the token would not state its decimals, so this is its raw count. It sweeps regardless.", "nRaw"], ["the vault's history could not be read in full, so this list may be short — there may be more in the vault than it shows", "nShort"]] as const) {
      const w = noteWord(note); assert.deepEqual(w, { word: key }); assert.ok(MONEY[key].length > 20);
    }
  });
  it("and one that nobody foresaw is shown as it is, not swallowed", () => assert.deepEqual(noteWord("the coin charges a tax on every transfer"), { text: "the coin charges a tax on every transfer" }));
  it("what could not be read has a name", () => { for (const [label, key] of [["ETH", "uEth"], ["gas price", "uFee"], ["vault value", "uSavings"], ["class vault factory 0xabc", "uVault"], ["class vault", "uVault"], ["the account", "uAccount"]] as const) assert.deepEqual(unreadName(label), { word: key }); assert.deepEqual(unreadName("PEPE"), { coin: "PEPE" }); for (const vault of ["the vault for new coins", "what the vault for new coins gave back"]) assert.deepEqual(unreadName(vault), { word: "uLaunch" }); assert.deepEqual(unreadName("PEPE in the vault for new coins"), { word: "uLaunchCoin", coin: "PEPE" }); });
});

describe("why it didn't go", () => {
  it("a coin's own reason is taken out of the machinery around it", () => {
    assert.equal(whyStuck('The contract function "transfer" reverted with the following reason: transfer is switched off by this coin Contract Call: address: 0x12'), "transfer is switched off by this coin");
    assert.equal(whyStuck("the following reason: paused."), "paused"); assert.equal(whyStuck("it would not move"), "it would not move");
  });
  it("no reason is no reason, and nothing is made up", () => { for (const r of ['The contract function "transfer" reverted with the following signature: 0x3ee5aeb5', "execution reverted", "", "the following reason: 0x"]) assert.equal(whyStuck(r), null); });
  it("the engine's own reasons are said in our words: it can come next time, or it doesn't let itself be moved", () => {
    const engine = readFileSync(new URL("../../../../../worker/src/recover.ts", import.meta.url), "utf8"), at = "It is still in the vault 0x7a1f2b9c4d5e6f708192a3b4c5d6e7f8091a2b3c.";
    for (const [reason, word] of [["this coin does not let itself be moved out of the vault. ", "stuckNo"], ["this coin does not let itself be moved: the chain turned it back, operation 0xabc. ", "stuckNo"], ["it turns back every operation it is part of, so the rest goes without it. It is still in your account.", "stuckNo"], ["the vault for new coins did not give it back (this relay only carries withdrawals). Take money out once more for it. ", "stuckLater"], ["there is not enough ETH in your account to pay for bringing it. Send a little ETH there first, then take money out once more for it. ", "stuckGas"], ["its balance could not be read when the rest was sent, so it is still in your account. Take money out once more for it.", "stuckLater"], ["one operation moves 60 tokens at most. It is still in your account: take money out once more for it.", "stuckLater"], ["it has left the vault, but your account does not show it yet. Take money out once more for it.", "stuckLater"], ["the vault sweep did not go through: busy. Your tokens are still in that vault — rerun this command.", "stuckLater"]] as const) {
      assert.deepEqual(stuckWord(reason + at), { word }, reason); assert.equal(onceMore(reason), word !== "stuckNo"); assert.equal(needsEther(reason), word === "stuckGas"); assert.ok(MONEY[word].length > 10);
    }
    for (const words of ["does not let itself be moved out of the vault", "does not let itself be moved: ", "turns back every operation it is part of", "Take money out once more for it.", "take money out once more for it.", "rerun this command.", "there is not enough ETH in your account to pay", "its balance could not be read when the rest was sent"]) assert.ok(engine.includes(words), words);
    assert.deepEqual([stuckWord("it would not move"), stuckWord("execution reverted")], [{ text: "it would not move" }, { word: "noReason" }]);
  });
  it("a try that ended early says that nothing went to that address, and never that nothing moved at all", () => {
    for (const [error, key] of [["recovery UserOp reverted on-chain: 0xabc", "chainNo"], ["refusing to continue: the class vault sweep you approved failed (timed out). The account sweep has NOT been attempted, so nothing has moved. Your tokens are still in the vault.", "vaultNo"], ["a first step was sent, operation 0xabc, and no answer has come yet. Nothing has left your account and nothing else was sent. Open recovery again in a few minutes.", "vaultNo"]] as const) {
      const w = endedWord(error); assert.equal(w?.say, key); assert.ok(NOTHING_LEFT.some((start) => error.startsWith(start)), "only what the careful list knows"); assert.match(`${MONEY[w!.say]} ${MONEY[w!.why]}`, /Nothing went to that address/); assert.doesNotMatch(`${MONEY[w!.say]} ${MONEY[w!.why]}`, /nothing (has )?moved|still in the vault/i);
    }
    assert.equal(endedWord("the site would not issue a recovery ticket"), null);
  });
});

describe("the picture", () => {
  it("has a disc for everything that goes and lays aside what stays", () => { const b = bagOf(look({ otherVaults: [{ vault: "0x1", version: 1, note: null, holdings: [{ symbol: "$FROGGYFROG", token: "0x2", amount: "9" }] }] } as Partial<Look>), none), p = pictureOf(b); assert.deepEqual(p.goes.map((d) => d.tag), ["USDG", "ETH"]); assert.deepEqual(p.stays.map((d) => d.tag), ["FROGGY"]); });
  it("never more than the bag can hold", () => { const p = pictureOf(bagOf(look({ balances: Array.from({ length: 30 }, (_, i) => ({ symbol: `C${i}`, amount: "1" })) }), none)); assert.equal(p.goes.length, 8); assert.equal(p.goes.at(-1)!.tag, "ETH"); });
});

describe("where it may go", () => {
  const ME = "0x3f5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE", BOX = "0x7a1f2b9c4d5e6f708192a3b4c5d6e7f8091a2b3c", known = { account: BOX, coins: [USDG, null, undefined] };
  it("a whole address, however it was written", () => { for (const a of [ME, ME.toLowerCase(), `  ${ME}\n`]) assert.equal(whereOf(a, known), "ok"); assert.equal(whereOf(cleaned(`0x${ME.slice(2).toUpperCase()}`), known), "ok"); });
  it("nothing, half of one, one letter wrong", () => { assert.equal(whereOf("  ", known), "none"); assert.equal(whereOf("0x3f5C", known), "part"); assert.equal(whereOf("robin.eth", known), "part"); assert.equal(whereOf(ME.slice(0, -1) + "F", known), "typo"); assert.equal(whereOf(ME.replace("CE5", "cE5"), known), "typo"); });
  it("nor what belongs to nobody: nought, where coins are burnt, a program of the chain, a vault of their own", () => {
    for (const a of [`0x${"0".repeat(40)}`, `0x${"0".repeat(39)}1`, `0x${"0".repeat(36)}dEaD`, `0x${"f".repeat(40)}`, "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE", "0x0000000071727De22E5E9d8BAf0edAc6f37da032", "0xcaf681a66d020601342297493863e78c959e5cb2"]) assert.equal(whereOf(a, known), "nobodys", a);
    assert.equal(whereOf(ME, { ...known, vaults: [undefined, ME.toLowerCase()] }), "nobodys"); assert.equal(whereOf(ME, known), "ok");
  });
  it("neither where it already is nor a coin", () => { assert.equal(whereOf(BOX, known), "own"); assert.equal(whereOf(USDG, known), "coin"); });
  it("what was typed is never changed into something else", () => { assert.equal(cleaned("0x12"), "0x12"); assert.equal(cleaned(ME), ME); });
});

describe("a coin's name", () => {
  it("one that calls itself like the dollar coin is only a coin called so", () => { assert.equal(ownName("USDG", "0x9900000000000000000000000000000000000099"), "a coin called USDG"); assert.equal(ownName("USDG", USDG), "USDG"); });
  it("an address, nothing at all, or signs nobody sees are no name", () => { for (const said of ["0x7a1f2b9c4d", "", null, 12, "​"]) assert.equal(ownName(said, "0x99"), null); });
  it("beside a name the ends of its address are enough", () => assert.equal(short("0x7A1F2B9C4D5E6F708192A3B4C5D6E7F8091A2B3C"), "0x7a1f…2b3c"));
});

it("no sentence that the way out writes for engineers is read out as it was written", () => {
  // "that isn't a 32-byte owner key (0x + 64 hex chars)." stood on the page of somebody who had come to take their money out.
  const src = readFileSync(new URL("../../logic/useRecover.ts", import.meta.url), "utf8"), route = readFileSync(new URL("../../../app/api/recover/route.ts", import.meta.url), "utf8"), say = (k: keyof typeof MONEY) => `*${MONEY[k]}`;
  const own = [...src.matchAll(/setError\((?:j\.error \?\? )?\s*"([^"]+)"/g)].map((m) => m[1]!), theirs = [...route.matchAll(/error: "((?:recovery needs|no owner key|destination is|The selected)[^"]*)"/g)].map((m) => m[1]!);
  assert.ok(own.length >= 9 && theirs.length >= 4, `${own.length} and ${theirs.length} found`); for (const e of [...own, ...theirs]) assert.ok(saidOf(e, say).startsWith("*"), e);
  assert.equal(saidOf("the pool is asleep.", say), "The pool is asleep.", "one that nobody foresaw is said as it came");
  assert.equal(saidOf("HTTP request failed.\n\nURL: https://rpc.example.org\nRequest body: {}\n\nDetails: Failed to fetch\nVersion: viem@2.57.8", say), `*${MONEY.rawChain}`);
});
