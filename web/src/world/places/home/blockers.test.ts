/**
 * WHAT STOPS AN AGENT IS SAID WHERE ITS OWNER LOOKS, from the answer of `/api/grants` to what stands on Home and in the
 * talk. The whole app is drawn (stand-in.ts): nothing in between is taken on trust.
 *
 * Measured on the fleet once: ten agents on the practice chain and six with a dead policy, every one showing an ordinary
 * looking desk. Their owners were the ones reporting "it doesn't trade". The largest bucket had dollars and no ETH, and
 * its owners were reading "Send USDG to your agent's account" and doing exactly that, twice.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { isOwnerActionRule } from "@merrymen/core";
import { ADVISED_RULES, blockerAdvice } from "@/lib/live-blocker";
import { open, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { HOMETALK } from "./talk/words";
import { HOME } from "./words";

type Page = Awaited<ReturnType<typeof open>>;
const home = sayOf(HOME), talk = sayOf(HOMETALK);
/** As the worker publishes it (exec-mode.ts): what stands in the way comes beside "idle", and only selling beside "live". */
const held = (rule: string, more: Record<string, unknown> = {}): Server => ({ status: { mode: rule === "sells-only" ? "live" : "idle", liveBlocker: rule, ...more } });
const at = async (where: string, server: Server, look: (p: Page) => void | Promise<void>) => { const p = await open(where, server); try { await look(p); } finally { await p.done(); } };
const doors = (p: Page) => [...p.container.querySelectorAll<HTMLAnchorElement>(".fhill a[href]")].map((a) => a.getAttribute("href")!);
/** What asks for a signature, wherever it stands on the hill. */
const signs = (p: Page) => ["renew", "signChain"].map((k) => p.find(home(k as "renew"))).find(Boolean) ?? null;
/** The rules as core declares them, not as a list in here: one that is added later is asked for too. */
const RULES = (() => { const src = readFileSync(new URL("../../../../../packages/core/src/autonomy.ts", import.meta.url), "utf8"), from = src.indexOf("export type RefuseRule"); return [...src.slice(from, src.indexOf(";", from)).matchAll(/"([a-z-]+)"/g)].map((m) => m[1]!); })();
/** The sentence each one has, which nobody may mistake for a trade that went well. */
const SAYS: Record<string, keyof typeof HOME> = { "not-armed": "picked", "dead-policy": "old", "grant-too-wide": "wide", "wrong-chain": "chain", "no-executor": "noExecutor", "live-not-enabled": "switchedOff", "real-trading-not-open": "notOpen", "rollout-hold": "held", "sells-only": "sellsOnly", "no-gas": "noFee", "no-cash": "noMoney" };

it("there is a sentence for every rule there is, and the rules are the ones the advice knows", () => {
  assert.ok(RULES.length >= 11); assert.deepEqual([...RULES].sort(), Object.keys(SAYS).sort()); assert.deepEqual([...ADVISED_RULES].sort(), [...RULES].sort());
});

for (const rule of RULES) describe(rule, () => {
  const advice = blockerAdvice(rule)!, signature = advice.resign, money = advice.funding;
  for (const where of ["/home", "/agent"] as const) it(`${where === "/home" ? "Home" : "the talk"} says it, and offers what helps and nothing else`, () => at(where, held(rule), async (p) => {
    // In the talk, selling only is said in the talk's own words.
    if (!(rule === "sells-only" && where === "/agent")) assert.ok(p.hill().includes(rule === "not-armed" ? home("late") : home(SAYS[rule]!)), p.hill());
    // THE REMEDY IS STATED, never guessed from its opposite. The old screen inferred "a signature fixes it" from "money does
    // not", and offered owners a signature for what is Merrymen's to mend and for what is not broken.
    assert.equal(!!signs(p), signature, `${rule} at ${where}: a signature is ${signature ? "the" : "no"} remedy. ${p.hill()}`);
    assert.equal(doors(p).some((h) => h.startsWith("/deposit")), money, `${rule} at ${where}: money is ${money ? "the" : "no"} remedy. ${p.hill()}`);
    assert.equal(doors(p).includes("/settings#real-money"), rule === "live-not-enabled", `${rule} at ${where}`);
    // The one state that means "your agent is practising, exactly as you asked" was once delivered as an alarm, which is
    // how an owner came to believe that a working agent was broken.
    if (where === "/agent") assert.equal(p.text(".t-head h1").includes(talk("stNeeds")), isOwnerActionRule(rule), p.text(".t-head h1"));
    if (signature) { await p.tap(signs(p)!.textContent!.trim()); assert.deepEqual(p.left, [rule === "wrong-chain" ? "/grant?chain=4663#resign" : "/grant#resign"]); }
  }));
});

describe("what the words may not say", () => {
  it("no ETH: it is ETH that is asked for, and the fee is what it is for", () => at("/home", held("no-gas", { balances: { ethWei: "0", cashUsdg: "11400000", vaultUsdg: "0" } }), (p) => {
    assert.match(p.hill(), /ETH/); assert.match(p.hill(), /fee/); assert.ok(doors(p).includes("/deposit#ether")); assert.equal(doors(p).includes("/deposit"), false, "dollars would send its owner round the loop again");
  }));
  it("nor is it asked for where Merrymen pays the fee", () => at("/home", held("no-gas", { gasSponsored: true }), (p) => { assert.equal(doors(p).some((h) => h.startsWith("/deposit")), false, p.hill()); }));
  it("the wrong network: money that went there is not promised back", () => at("/home", held("wrong-chain"), (p) => {
    // An owner once sent $5 on another network. A new permission routes what comes later; it moves nothing that lies elsewhere.
    assert.match(p.hill(), /doesn't bring back money that was sent on the other network/); assert.match(p.hill(), /Robinhood Chain/);
  }));
  it("real trading switched off is no fault: the switch, and no word of practice, which the rule alone cannot know", () => at("/home", held("live-not-enabled"), (p) => { assert.match(p.hill(), /no real orders/); assert.doesNotMatch(p.hill(), /practi[cs]|simulat|wrong|broken|problem/i); }));
  for (const rule of ["real-trading-not-open", "rollout-hold", "sells-only"]) it(`${rule} is Merrymen's: nothing to sign, nothing to send, and no day is named`, () => at("/home", held(rule), (p) => {
    assert.match(p.hill(), /Merrymen/); assert.match(p.hill(), /Nothing for you to sign or send/); assert.doesNotMatch(p.hill(), /\bsoon\b|shortly|this week|tomorrow/i);
  }));
  it("a missing service is Merrymen's to fix, and says so", () => at("/home", held("no-executor"), (p) => { assert.match(p.hill(), /Merrymen's to fix/); }));
  it("a rule this page has never heard of is no guess: nothing is said to be wrong, and nothing is offered", () => at("/home", { status: { mode: "live", liveBlocker: "something-added-next-year" } }, (p) => {
    assert.ok(!signs(p)); assert.deepEqual(doors(p).filter((h) => /^\/(deposit|grant|settings)/.test(h) && h !== "/settings#name"), [], "asking for a name mends nothing and says so of nothing");
  }));
  it("nothing in the way says nothing of the kind", () => at("/home", {}, (p) => { for (const k of new Set(Object.values(SAYS))) assert.ok(!p.hill().includes(home(k)), k); }));
});

describe("a new permission that its worker has not seen yet", () => {
  it("is waited for, and nobody is asked to sign the same thing twice", async () => {
    // An owner who had just done what they were told watched the same banner tell them to do it again.
    for (const where of ["/home", "/agent"]) await at(where, held("wrong-chain", { workerAliveAt: Math.floor(Date.UTC(2027, 0, 13, 12, 58) / 1000), grant: { ...(await import("../../stand-in")).GRANT, grantedAt: Math.floor(Date.UTC(2027, 0, 13, 12, 59) / 1000) } }), (p) => { assert.ok(p.hill().includes(home("picked")), p.hill()); assert.equal(signs(p), null); assert.equal(p.hill().includes(home("chain")), false); });
  });
  it("but money that is missing is missing with any permission", () => at("/home", { status: { mode: "idle", liveBlocker: "no-gas", workerAliveAt: Math.floor(Date.UTC(2027, 0, 13, 12, 58) / 1000), grant: { smartAccount: "0x7a1F2b9C4d5E6f708192A3b4C5d6E7f8091a2B3c", chainId: 4663, grantedAt: Math.floor(Date.UTC(2027, 0, 13, 12, 59) / 1000), expiresAt: Math.floor(Date.UTC(2027, 1, 13) / 1000), caps: {} } } }, (p) => { assert.ok(p.hill().includes(home("noFee")), p.hill()); }));
});

describe("the address that takes the money", () => {
  // "Deposit to the account address above" once named no network at all. Naming is not warning: both stand in one breath.
  it("names its network and says what becomes of money sent on another", () => at("/deposit#usdg", {}, (p) => { assert.match(p.hill(), /on Robinhood Chain\..*On any other network it is not my address\. What is sent there is stuck, and no new permission brings it back\./); }));
});
