/**
 * A COIN ADDED BY ITS ADDRESS, PRESSED IN THE TENT.
 *
 * "I ADDED A CONTRACT ADRESS OF A TOKEN, BUT THE AGENT STILL SAY THAT HE CAN TRADE ONLY STOCKS OF HIS BASKET. SO I
 * DON'T KNOW I'M DOING WRONG OR SOMETHING ELSE."
 *
 * Nothing was done wrong. Trading a coin that an owner adds needs TWO writes, `customTokens` ("know about this") and
 * `basketSymbols` ("trade it": no way of trading sees a coin outside it), and a signature that covers it. The old page
 * made the first, named the third, and offered the second nowhere anybody would find it.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { MERRYMEN_TOKEN, SETTINGS_DEFAULTS } from "@merrymen/core";
import { openHouse, OWNER_A, type House, type Standing, type Tentative } from "./stand-in";

const COIN = { symbol: "CATE", address: "0x00000000000000000000000000000000000000c1", decimals: 18 }, LIST = SETTINGS_DEFAULTS.basketSymbols;
let house: House, p: Tentative;
before(async () => { house = await openHouse(); });
after(() => house.close());
beforeEach(() => house.store(OWNER_A, { strategy: "even-keel" }));
afterEach(() => p.done());

const open = async (standing: Standing = {}, at = "/settings#token") => { p = await house.open(at, standing); };
const write = async (symbol = COIN.symbol, address = COIN.address) => { await p.write("Its short name", symbol); await p.write("Its contract address", address); await p.press("Put it on the table"); };
/** The three things that must be true, as they stand beside the coin. */
const three = () => [...p.container.querySelectorAll(`article[aria-label="${COIN.symbol}"] .s-t3`)].map((e) => e.textContent);

it("what must be true before such a coin is bought is said, and once", async () => { await open(); assert.equal(p.text().split("Three things have to be true before I buy a coin you added.").length, 2, p.text()); });
describe("a coin that is added", () => {
  it("IS ALSO PUT ON THE LIST, beside everything that was on it: the write that never happened", async () => {
    await open(); await write(); await p.press("Keep"); assert.deepEqual(p.puts(), [{ customTokens: [COIN], basketSymbols: [...LIST, "CATE"], owner: OWNER_A }]);
    assert.ok(LIST.length > 1, "a list nobody ever touched is Merrymen's own, and not an empty one");
  });
  it("and is only watched when its owner says so: the list stays as it was", async () => {
    await open(); assert.ok(p.find("Trade it too, and don't only watch it"), "the choice stands there in words"); await p.press("Trade it too, and don't only watch it"); await write(); await p.press("Keep");
    const [sent] = p.puts(); assert.deepEqual(sent!.customTokens, [COIN]); assert.deepEqual(sent!.basketSymbols ?? LIST, LIST);
  });
  it("and goes on top of a change to the list that isn't kept yet", async () => {
    await open({}, "/settings#basket"); await p.press(new RegExp(`^Take out ${LIST[0]}`)); await p.goto("/settings#token"); await write(); await p.press("Keep");
    assert.deepEqual(p.puts()[0]!.basketSymbols, [...LIST.slice(1), "CATE"]);
  });
  it("a coin called like a stock, or like a coin that is there, is refused by name: the list is kept by name, and I would have bought the other one", async () => {
    await open(); await write(LIST[0]!.toLowerCase()); assert.match(p.text(), new RegExp(`Something else is called ${LIST[0]!.toLowerCase()} here\\. Give this coin another short name\\.`)); assert.deepEqual(three(), []);
    await write(); await write("cate", "0x00000000000000000000000000000000000000c2"); assert.match(p.text(), /Something else is called cate here\./); await p.press("Keep"); assert.deepEqual(p.puts()[0]!.customTokens, [COIN]);
  });
  it("the same address twice is refused, and nothing is added", async () => { await open(); await write(); await write("CATTO"); assert.match(p.text(), /already/); await p.press("Keep"); assert.deepEqual(p.puts()[0]!.customTokens, [COIN]); });
});

describe("what still has to be true before it is bought", () => {
  it("all three stand there, and none of them is claimed before it is so", async () => {
    await open(); assert.match(p.text(), /Three things have to be true before I buy a coin you added\./); await write(); assert.deepEqual(three(), ["on my list", "not yet: kept", "unknown: in your signed permission"]);
    assert.match(p.text(), /This browser holds no permission to look at, so I can't tell the third\./); await p.press("Keep"); assert.deepEqual(three(), ["on my list", "kept", "unknown: in your signed permission"]);
  });
  it("a permission that was signed before the coin was added doesn't cover it: said, with the way to a new one", async () => {
    await open({ remember: { "merrymen.grant.v1": JSON.stringify({ smartAccount: OWNER_A, chainId: 4663, grantFeatures: [], grantTokens: [] }) } }); await write(); await p.press("Keep");
    assert.deepEqual(three(), ["on my list", "kept", "not yet: in your signed permission"]); assert.equal(p.container.querySelector('article[aria-label="CATE"] a[href="/grant"]')?.textContent, "Sign it in");
    await p.goto("/settings#basket"); assert.match(p.text(), /Not in your signed permission yet, so I can't trade .*CATE/);
  });
  it("a coin that is only watched says that it is not on the list, and can be put there at once", async () => {
    await house.store(OWNER_A, { strategy: "even-keel", customTokens: [COIN] }); await open(); assert.equal(three()[0], "not yet: on my list"); await p.press("Put it on my list"); assert.equal(three()[0], "on my list"); await p.press("Keep"); assert.deepEqual(p.puts(), [{ basketSymbols: [...LIST, "CATE"], owner: OWNER_A }]);
  });
});

/** $MERRYMEN is the agent's energy. No signature ever covers it as a coin, so a form that took it would promise what can't be. */
it("$MERRYMEN IS REFUSED BEFORE THE LIST GROWS, with the two ways it really comes, and not a word about its price", async () => {
  await open(); await write("MERRY", MERRYMEN_TOKEN.address); assert.match(p.text(), /That is \$MERRYMEN\. I think with it and don't trade it, so it isn't added here\./); assert.match(p.text(), /Tell me in the talk to get some, or send it to my account on Robinhood Chain\./);
  assert.doesNotMatch(p.container.querySelector('[role="alert"]')!.textContent ?? "", /\bprice\b|\breturns\b|\bprofit/i); assert.equal(p.find("Keep"), null, "nothing waits to be kept"); assert.deepEqual(three(), []);
});
