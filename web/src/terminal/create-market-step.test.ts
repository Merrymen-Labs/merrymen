/**
 * "IF SOMEONE WANT TO BUILD A STRATEGY ON PONS TOKENS OR LONG TOKENS OR STOCKS
 * ONLY, YOU SHOULD HAVE A STEP BY STEP SETTING THAT LET YOU CHOOSE THE BASKET
 * AND ALSO ADD ADRESSES."
 *
 * The wizard had four steps and asked about none of that. A new agent got the
 * three-symbol equity default, and every universe decision was deferred to
 * Settings — where the same owner then found a basket "full of all stocks",
 * added a coin, saved, re-signed, and still had an agent that traded only
 * stocks.
 *
 * THE REASON THIS STEP IS WORTH A WHOLE SCREEN is not that it saves clicks. It
 * is that it happens BEFORE the signature. `create()` seals `extraTokens` into
 * the grant it mints, so a coin named here is covered by the FIRST permission —
 * no re-sign, no coverage banner, and no `no-exit` refusal. The identical coin
 * added an hour later needs a second signature before it can be SOLD, and until
 * that lands every buy of it is refused. Same coin, same owner; the only
 * difference is which side of the signature they were on.
 *
 * The assertion that matters most in this file is the local merge: `settings` is
 * fetched BEFORE the PUT, so re-reading it for the mint would silently drop
 * every coin the owner just named — storing them and then leaving them out of
 * the signature, which is exactly the trap the step exists to remove.
 */
import { hand, privy, SIGNER } from "../world/places/first/stand-in-wallet";
import { json, open, settle } from "../world/places/first/stand-in";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, it } from "node:test";
import First from "../world/places/first/index";
import { FIRST_KEY, NOTHING } from "../world/places/first/kept";
import { FIRST } from "../world/places/first/words";
import { toldBy, typed } from "../world/kit/test-hand";

/** What whoever makes an agent knows and mints. */
const SRC = readFileSync(new URL("../world/logic/useCreate.ts", import.meta.url), "utf8");
/** Comments stripped — this file explains its own reasoning at length. */
const code = SRC.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");

// The same journey through the page an assistant's setup opens: places/outside/setup.test.ts.
type Page = Awaited<ReturnType<typeof open>>;
const COIN = { symbol: "TEST", address: `0x${"d".repeat(40)}`, decimals: 18 }, say = (k: keyof typeof FIRST) => FIRST[k].replaceAll("{name}", "Moss");
const answer = (url: string, init?: RequestInit) => {
  if (url === "/api/auth/session") return json({ hosted: true, address: SIGNER });
  if (url.startsWith("/api/grants")) return json({ exists: false, grant: null, tenant: SIGNER, balances: null });
  if (url === "/api/settings") return init?.method === "PUT" ? json({ ok: true, ignored: [] }) : json({ values: {} });
  return url.startsWith("/api/tier") ? json({ why: "unconfigured", agentTokens: null }) : url.startsWith("/api/opening") ? json({ level: "trade" }) : null;
};
/** Somebody who is signed in, met Moss, and picks a list of their own. */
async function coins(list: string[], look: (p: Page) => Promise<void>) {
  privy.set({ who: "email" });
  const p = await open("/create#coins", First, { signedIn: true }, { answer, before: () => { localStorage.setItem(FIRST_KEY, JSON.stringify({ ...NOTHING, name: "Moss", step: "coins", number: 10, list })); localStorage.setItem("merryman.look.v1:draft", '{"body":"wren","seed":7}'); } });
  try { await settle(12); assert.ok(p.text().includes(say("oHead")), p.text()); await look(p); } finally { await p.done(); }
}
async function add(p: Page, coin: { symbol: string; address: string }) {
  if (p.find(say("oAdd"))?.getAttribute("aria-expanded") !== "true") await p.press(say("oAdd"));
  for (const [label, words] of [[say("oAddress"), coin.address], [say("oSymbol"), coin.symbol]]) await typed(p.dom, [...p.container.querySelectorAll("input")].find((i) => [i.getAttribute("aria-label"), i.labels?.[0]?.textContent?.trim()].includes(label))!, words!);
  await p.press(say("oAddGo"));
}
afterEach(() => { privy.reset(); hand.reset(); });

describe("a coin named in the wizard is covered by the first signature", () => {
  it("THE MINT MERGES WIZARD TOKENS LOCALLY — it does not re-read settings", () => {
    // The whole payoff, and the one line that would silently undo it.
    // `settings` is fetched BEFORE the PUT, so re-reading
    // `settings.values.customTokens` here would miss everything just added:
    // stored, then left out of the signature, then refused on `no-exit`.
    const at = code.indexOf("const mintOptions=");
    assert.ok(at > 0, "the mint options must still be built here");
    const opts = code.slice(at, code.indexOf("};", at));
    assert.match(opts, /extraTokens:\[\.\.\.\(\(settings\.values\.customTokens\?\?\[\]\)/);
    assert.match(opts, /\.\.\.wizardTokens\]/, "the wizard's own coins travel with them");
  });

  it("and the settings write carries them too, so the worker sees the same list", () => {
    // Both, not either: the signature decides what CAN be sold, the settings
    // decide what the agent watches and proposes. A coin in one and not the
    // other is the two-gate trap in a new costume.
    const at = code.indexOf("/api/settings\",{method:\"PUT\"");
    assert.ok(at > 0);
    const put = code.slice(at, code.indexOf("});", at));
    assert.match(put, /customTokens:\[/);
    assert.match(put, /wizardTokens/);
    assert.match(put, /basketSymbols:strategy==="trencher"\?\[\]:basket/, "and what to trade");
    assert.match(put, /assetMode/, "and which markets");
  });

  it("so whoever names one on the first visit signs once, for what they saved", () => coins(["TSLA"], async (p) => {
    await add(p, COIN); await p.press(say("oKeep")); assert.ok(p.text().includes("It buys Tesla and TEST."), `the deal names it before anybody signs: ${p.text()}`); assert.deepEqual(p.asked(), []);
    await p.press("Let Moss trade real money"); await settle(20); const [put, ...more] = p.asked(); assert.deepEqual(more, []); const { customTokens, basketSymbols } = put!.body as { customTokens: unknown; basketSymbols: string[] };
    assert.deepEqual(customTokens, [COIN]); assert.deepEqual([...basketSymbols].sort(), ["TEST", "TSLA"]); assert.equal(hand.signed.length, 1); assert.deepEqual(hand.signed[0]!.extraTokens, [COIN]);
  }));

  it("ONE ROUND TRIP — the answers ride the write that was already happening", () => {
    assert.equal(
      (code.match(/requestJson\("\/api\/settings",\{method:"PUT"/g) ?? []).length,
      1,
      "a second PUT would be a second way for the two halves to disagree",
    );
  });
});

describe("adding a coin here does both writes, like everywhere else", () => {
  it("IT IS ADDED AND SELECTED", () => coins([], async (p) => {
    // Same rule as in Settings: "know about this" and "trade it" are two
    // different writes, and hiding the second is what made it a trap.
    assert.ok(p.text().includes(say("oCoinsNone"))); await add(p, COIN);
    const it = p.find("TEST"); assert.equal(it?.getAttribute("aria-pressed"), "true"); assert.ok(!p.text().includes(say("oCoinsNone")));
  }));

  it("and it refuses a malformed address rather than sealing one into a signature", () => coins(["TSLA"], async (p) => {
    // This list is minted into the wall. A bad entry here is not a typo in a
    // settings file, it is a permission.
    for (const address of ["0x1234", COIN.address.slice(0, -1), `${COIN.address}0`, "dddd"]) { await add(p, { ...COIN, address }); assert.match(p.text(), /a full 0x… address \(42 characters\)/, address); assert.equal(p.find("TEST"), null, address); }
    await add(p, COIN); await add(p, { symbol: "OTHER", address: COIN.address.toUpperCase().replace("0X", "0x") }); assert.match(p.text(), /That address is already on the list\./); assert.equal(p.find("OTHER"), null);
  }));

  it("and will not let the owner leave with nothing to trade", () => coins([], async (p) => {
    // A list with nothing on it resolves to zero legs — an agent that does
    // nothing, for a reason no screen would otherwise connect to a choice
    // made here.
    const on = p.find(say("oKeep"))!; assert.equal(on.getAttribute("aria-disabled"), "true"); assert.ok(toldBy(on).includes(say("oNothing"))); await p.press(say("oKeep")); assert.ok(p.text().includes(say("oHead")), "they are still on the page");
    await add(p, COIN); assert.notEqual(p.find(say("oKeep"))!.getAttribute("aria-disabled"), "true"); await p.press("TEST"); assert.equal(p.find(say("oKeep"))!.getAttribute("aria-disabled"), "true", "one that was put aside again counts for nothing");
    assert.match(readFileSync(new URL("../world/places/outside/setup-steps.tsx", import.meta.url), "utf8"), /disabled=\{c\.basket\.length === 0\}/, "nor on the page an assistant's setup opens");
  }));
});
