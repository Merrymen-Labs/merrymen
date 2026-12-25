/**
 * THE WALLET THAT SIGNED A CHAIN NOBODY CHOSE.
 *
 * Reported from the beta, and reproducible: create an agent, pick "paper mode",
 * go to Wallet & permissions to re-sign — and it lands on the Backup step with
 * MAINNET selected. Re-sign back to testnet and the chat then says "This
 * agent's permission is for a different network than the one trading happens
 * on… funds sent here will sit unused." The tester found the trigger, too: it
 * happens after "discard & start over".
 *
 * THREE THINGS COMBINED, and each is defensible alone.
 *
 * One: "paper mode" in the create wizard is `paperTradingEnabled`, a SETTING.
 * The chain there is a hardcoded 4663 and the step even prints "Network:
 * Robinhood Chain". A reasonable person reads "paper" as "test network".
 *
 * Two: `chainId` on the wallet screen initialises to MAINNET, and the mount
 * effect only overwrites it `if (stored)`. That default is deliberate — the
 * comment there explains that defaulting to testnet would let a mainnet owner
 * click renew and silently re-sign onto the sandbox.
 *
 * Three: `discard()` reset six pieces of state and not those two. So after a
 * start-over there is no stored grant, the selector falls back to its initial
 * value, and the next signature seals a chain the owner never picked on that
 * screen — in either direction.
 *
 * A signature is the one thing here that cannot be undone by an edit, so the
 * state that decides what it seals must not survive a "start over".
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { KEY, KEY_OWNER, signing } from "../world/places/money/stand-in-signing";
import { GRANT, settle } from "../world/places/money/stand-in";
import { has, hasNot, nothing, OTHER, paper, when, type Page } from "../world/places/money/stand-in-papers";
import { CONSENT } from "../world/places/money/consents";
import { toldBy } from "../world/kit/test-hand";

/** What a signature seals is decided here, and nowhere in a drawing. */
const SRC = readFileSync(new URL("../world/logic/useSpotGrant.ts", import.meta.url), "utf8");
/** What a new agent is made with. */
const CREATE = readFileSync(new URL("../world/logic/useCreate.ts", import.meta.url), "utf8");
const ON_TEST = { ...GRANT, chainId: 46630 }, TO_REAL = "Sign it for Robinhood Chain, where I trade", box = (p: Page, words: string | RegExp) => p.find(words) as HTMLInputElement | null;

/** The body of a named function, so a rule cannot be matched from a neighbour. */
const fn = (name: string): string => {
  const at = SRC.indexOf(`function ${name}(`);
  assert.ok(at > 0, `${name} went missing`);
  return SRC.slice(at, SRC.indexOf("\n  }", at));
};

describe("start over starts the chain over too", () => {
  it("DISCARD RESETS THE CHAIN", () => {
    // Without this the next re-sign seals whatever the discarded wallet had.
    assert.match(fn("discard"), /setChainId\(MAINNET\)/);
  });

  it("AND THE CAPS, which a signature also seals", () => {
    assert.match(fn("discard"), /setCaps\(PRESETS\[0\]!\.caps\)/);
  });

  it("and it still resets everything it already did", () => {
    // A regression here would be silent: the grant would clear and some other
    // piece of the discarded wallet would persist into the next signature.
    const d = fn("discard");
    for (const call of ["setGrant(null)", "setBackedUp(false)", "setMainnetAck(false)", "setFunding(null)"]) {
      assert.ok(d.includes(call), `discard no longer does ${call}`);
    }
  });
});

describe("the re-sign button's promise reaches the screen it opens", () => {
  /**
   * EVERY FIX IN THIS FILE SO FAR IS PREVENTIVE — they stop an owner LANDING on
   * testnet. None of them helps someone already there, and that is the case a
   * second beta owner reported: "I'm resigning but this banner keeps appearing."
   *
   * His agent's grant was on 46630. The banner said "Re-sign on Robinhood
   * Chain". The button opened this screen, whose mount effect pins the selector
   * to the grant being replaced — so the prominent control read "re-sign this
   * key (free)" and sealed another testnet grant, forever.
   */
  it("THE SCREEN READS THE CHAIN IT WAS ASKED TO OPEN ON", () => {
    assert.match(SRC, /function requestedChain\(\)/, "the intent has to be readable here");
    assert.match(SRC, /searchParams|URLSearchParams/, "and it arrives as a query");
  });

  it("every mount arm honours it, including verified stopped-wallet recovery", () => {
    // The second arm serves a hosted Privy owner signed in from a browser that
    // did not mint the agent, which is most of them and exactly the cohort with
    // no other way to re-sign. An intent applied to one arm would miss them.
    assert.equal(
      (SRC.match(/requestedChain\(\) \?\?/g) ?? []).length,
      3,
      "the stored-grant, verified recovery, and server-grant arms",
    );
  });

  it("but a URL still cannot sign anything", () => paper({ status: { grant: ON_TEST } }, async (p) => {
    // It PRE-SELECTS and nothing more. The move stays an explicit ticked
    // checkbox, the mainnet acknowledgement stays required, and the change is
    // written out — otherwise a link would be able to walk somebody onto real
    // money, which is a worse bug than the one being fixed.
    assert.equal(box(p, TO_REAL)!.checked, true, "the move stays visible as a tick"); has(p, "Network: The test network, then Robinhood Chain", CONSENT.toReal); assert.equal(box(p, CONSENT.toReal)!.checked, false); assert.equal(box(p, CONSENT.renew)!.checked, false); nothing(p);
    await p.tap("Sign it"); nothing(p); await p.tap(CONSENT.renew); await p.tap("Sign it"); nothing(p); assert.match(toldBy(p.find("Sign it")!), /Tick the box about real money first\./);
    await p.tap(TO_REAL); hasNot(p, "then Robinhood Chain", CONSENT.toReal); assert.equal(box(p, TO_REAL)!.checked, false, "and it can be taken back");
  }, { at: "/grant?chain=4663#resign", grant: ON_TEST }));

  it("and an unrecognised chain in the URL is ignored, not trusted", async () => {
    // It is input. The fallback is the behaviour that was already correct.
    assert.match(SRC, /id === MAINNET \|\| id === TESTNET \? id : null/);
    for (const wrong of ["1", "4663x", "", "-46630"]) await paper({ status: { grant: ON_TEST } }, (p) => { assert.equal(box(p, TO_REAL)!.checked, false, wrong); hasNot(p, "then Robinhood Chain"); }, { at: `/grant?chain=${wrong}#resign`, grant: ON_TEST });
  });
});

describe("the chain a hosted owner cannot use says so before they pick it", () => {
  // The worker trades Robinhood Chain, so a hosted key signed for the sandbox
  // cannot trade at all. That was only discoverable afterwards, from the chat.
  const NO_USE = "I can't trade there, and this service can't use it for anything.";
  it("THE MOVE TO THE TEST NETWORK SAYS IT, and stands behind a word for experts", () => paper({}, async (p) => {
    hasNot(p, "test network"); await p.tap("Edit signed limits"); await p.tap("For experts"); const move = box(p, /^Sign it for the test network instead/)!;
    assert.equal(move.checked, false); assert.ok(p.text().includes(`Sign it for the test network instead. ${NO_USE}`), p.text()); nothing(p);
  }, { at: "/grant#renew" }));
  it("AND SO DOES THE CHOICE WHERE AN OLD WALLET IS BROUGHT BACK", () => {
    when(() => { signing.look = async () => ({ smartAccount: OTHER, owner: KEY_OWNER }); });
    return paper({ status: { exists: false, grant: undefined } }, async (p) => {
      hasNot(p, "The test network"); await p.tap("For experts"); await settle(2); has(p, "The test network", NO_USE);
      await p.write("Your recovery key", KEY); await p.tap("Take a look"); await settle(8); assert.deepEqual(signing.did, ["look 4663"], "the network an agent trades on is the one that stands there first");
    }, { at: "/you#old-wallet", grant: null });
  });
});

describe("and the wizard stops reading like a network choice", () => {
  const pages = ["first", "outside"].flatMap((d) => (readdirSync(new URL(`../world/places/${d}/`, import.meta.url)) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => [`${d}/${f}`, readFileSync(new URL(`../world/places/${d}/${f}`, import.meta.url), "utf8")] as const));
  it("PRACTICE SAYS IT IS A SETTING, NOT A CHAIN", () => {
    // An owner asking for practice must not be sent looking for a different
    // network: somebody who thinks they must migrate somewhere will not switch
    // at all. Which words stand on the page: places/outside/setup.test.ts.
    const [, steps] = pages.find(([f]) => f === "outside/setup-steps.tsx")!;
    assert.match(steps, /Pretend money at live market prices, and no real orders\. You can switch to real money any time in Settings, without a new signature\./);
    assert.match(steps, /\["Network", "Robinhood Chain"\]/, "the network stands beside it, whichever of the two is chosen");
  });

  it("and whoever makes an agent still mints on the one chain it always did", () => {
    // The fix is in the words, not the behaviour: creation has never had a
    // chain choice, and adding one here would be a new way to get this wrong.
    assert.match(CREATE, /const mintOptions=\{[^\n]*chainId:4663/); assert.doesNotMatch(CREATE, /46630|setChainId/);
    for (const [f, src] of pages) assert.doesNotMatch(src, /46630|setChainId|moveChain|TESTNET/, `${f} offers another network`);
  });
});
