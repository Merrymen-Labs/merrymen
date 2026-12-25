import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { GAS_FLOOR_USDG, preflight, verdict, type PreflightInput } from "./preflight";
import { SETTINGS_DEFAULTS } from "../../packages/core/src/index";

/**
 * THE DEFAULT MUST LEAD SOMEWHERE.
 *
 * /grant defaulted to testnet 46630, and preflight classifies exactly that as a
 * hard BLOCKER — not as a policy choice but as a fact: every token and router
 * address merrymen knows is a mainnet deployment, so on testnet a balance reads
 * as zero and every route is refused. The most likely outcome of accepting every
 * default was an agent that could never trade, and a user asking why.
 */

const NOW = 1_800_000_000;
const ACCOUNT = "0x00000000000000000000000000000000000000a1";

/** A fresh install that has signed, funded and turned Live trading on, and nothing else. */
function freshInstall(over: Partial<PreflightInput> = {}): PreflightInput {
  return {
    settings: {
      bundlerApiKey: "pim_x",
      basketSymbols: SETTINGS_DEFAULTS.basketSymbols as string[],
      buyPerTickUsdg: SETTINGS_DEFAULTS.buyPerTickUsdg,
      idleFloorUsdg: SETTINGS_DEFAULTS.idleFloorUsdg,
    },
    grant: {
      smartAccount: ACCOUNT,
      owner: ACCOUNT,
      sessionKeyAddress: ACCOUNT,
      serialized: "x",
      caps: { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 7, maxDrawdownPct: 5, maxOpsPerDay: 24 },
      grantedAt: NOW,
      expiresAt: NOW + 7 * 86_400,
      chainId: 4663,
      grantFeatures: ["tradeable-v2"],
    } as never,
    liveOn: true,
    nowSec: NOW,
    usdg: 100,
    ethWei: 10n ** 16n,
    bundlerReachable: true,
    missingPolicyContracts: [],
    deadPolicy: false,
    accountDeployed: true,
    ...over,
  };
}

const ids = (i: PreflightInput, level: string) =>
  preflight(i).filter((c) => c.level === level).map((c) => c.id);

const read = (file: string) => readFileSync(file, "utf8");
/** Everything the web app decides or draws, without its tests and what stands in for a server there. */
const APP = (readdirSync("web/src/world", { recursive: true, encoding: "utf8" }))
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.ts$|(^|\/)(stand-in|test-)[^/]*$/.test(f))
  .map((f) => [`web/src/world/${f}`, read(`web/src/world/${f}`)] as const);
const LOGIC = "web/src/world/logic/", MONEY = "web/src/world/places/money/";

test("the shipped chain default is one preflight calls tradeable", () => {
  assert.ok(APP.length > 300, `read ${APP.length} files`);
  assert.match(read(`${LOGIC}useSpotGrant.ts`), /useState<number>\(MAINNET\)/, "the permission page must open on mainnet");
  // Whoever makes an agent is asked for no network at all: it is this one.
  assert.match(read(`${LOGIC}useCreate.ts`), /mintOptions=\{[^\n]*\bchainId:4663,/, "and a new agent is signed for it");
  for (const [file, each] of APP) {
    assert.equal(
      /useState(<number>)?\((TESTNET|robinhoodTestnet\.id|46630)\)/.test(each),
      false,
      `${file}: the old default produced an agent that could never trade`,
    );
  }
});

test("a fresh mainnet install has NO blockers once Live trading is on", () => {
  const v = verdict(preflight(freshInstall()));
  assert.equal(v.ready, true, `blockers: ${ids(freshInstall(), "blocker").join(", ")}`);
});

test("with every default accepted, the owner's own Live switch is the only thing in the way", () => {
  assert.equal(SETTINGS_DEFAULTS.liveTradingEnabled, false, "real money is the owner's to turn on");
  assert.deepEqual(ids(freshInstall({ liveOn: SETTINGS_DEFAULTS.liveTradingEnabled }), "blocker"), ["live-switch"]);
});

test("the same install on the OLD default is blocked — which is the point", () => {
  const onTestnet = freshInstall({ grant: { ...freshInstall().grant!, chainId: 46630 } as never });
  assert.ok(ids(onTestnet, "blocker").includes("chain"));
});

test("the caps default is the scout, sized for an account with nothing in it yet", () => {
  // Caps are sealed BEFORE funding, so the default cannot be sized to capital
  // nobody has deposited. The outlaw's 50 x 48 is a four-figure ceiling to hand
  // someone who has not seen the thing trade once.
  assert.match(read(`${LOGIC}useSpotGrant.ts`), /useState<GrantCaps>\(PRESETS\[0\]!\.caps\)/);
  assert.match(read(`${LOGIC}grant-presets.ts`), /PRESETS[^=]*= \[\s*\{\s*id: "scout",[\s\S]*?caps: \{ perTradeUsdg: 10, dailyUsdg: 50,/, "the first set is the scout's");
  // And the limits a new agent is made with are the same.
  assert.match(read(`${LOGIC}useCreate.ts`), /INITIAL_CAPS: GrantCaps=\{perTradeUsdg:10,dailyUsdg:50,/);
  for (const [file, each] of APP) assert.equal(/useState<GrantCaps>\(DEFAULTS\)/.test(each), false, file);
});

test("nothing in web/ still falls back to testnet when a chain is unknown", () => {
  // These fired precisely during onboarding — before a chain had been chosen —
  // so the console stamped "testnet 46630" into its footer and offered a faucet
  // to someone the grant page was about to put on mainnet.
  //
  // The console was replaced twice since; the property belongs to whatever
  // renders an agent's chain, not to the file that used to. So the whole app is
  // read, however the test network is spelled.
  for (const [file, src] of [["web/src/lib/session.ts", read("web/src/lib/session.ts")] as const, ...APP]) {
    assert.equal(/(\?\?|\|\|)\s*(robinhoodTestnet\.id|TESTNET|46630)\b/.test(src), false, `${file} still falls back to the test network`);
  }
});

test("practice is still reachable — simplification is not removal", () => {
  // The owner's decision was to fix paper and KEEP practice, not to delete it.
  // A user who wants to watch before risking anything must still be able to:
  // practising is a line of its own in Settings (pressed in
  // web/src/world/places/settings/reach.test.ts).
  assert.match(read("web/src/world/places/settings/table.ts"), /^\s*practice: \{ thing: "box", keys: \["paperTradingEnabled"\]/m);
  // The test network can still be chosen where a permission is signed again and
  // where an old wallet is brought back (pressed in
  // web/src/terminal/chain-choice.test.ts).
  assert.match(read(`${MONEY}renewal.tsx`), /<Tick checked=\{moved\}[^\n]*g\.moveChain\([^\n]*"rnToTest" : "rnToReal"/, "the box that moves a permission must still be there");
  assert.match(read(`${MONEY}old-wallet.tsx`), /onPick=\{\(id\) => \{ g\.setChainId\(Number\(id\)\);[^\n]*\{ id: String\(TESTNET\), label: say\("netTest"\)/, "and the choice of a network for an old wallet");
  // Both are called by what they are. "Practice (testnet)" named the network
  // with the word the product also used for simulated trading, so choosing it
  // felt like choosing a mode, and its sibling said "Real money (mainnet)".
  const words = read(`${MONEY}words.ts`);
  for (const key of ["netReal", "netTest", "rnToTest", "rnToReal"]) {
    const said = new RegExp(`\\b${key}: "([^"]+)"`).exec(words)?.[1];
    assert.ok(said, `${key} is said`);
    assert.doesNotMatch(said, /practi[cs]|paper|simulat|real money|\blive\b/i, `${key}: ${said}`);
  }
});

test("the real-money acknowledgement survives the flip", () => {
  // Mainnet-by-default makes this MORE load-bearing, not less: it is now the
  // first thing standing between a new user and a real-funds wall. Deleting it
  // and calling that "one less step" would be trading a warning for a metric.
  assert.match(read(`${LOGIC}useSpotGrant.ts`), /const createBlocked = isMainnet && !mainnetAck;/);
  // It stands before the signature that brings an old wallet back, and before
  // the one that moves an agent from the test network to the real one, each in
  // its own words (held letter for letter in web/src/world/places/money/
  // consents.test.ts), and whoever signs without it is told what is missing.
  // Pressed in web/src/world/places/money/permission.test.ts.
  const words = read(`${MONEY}words.ts`), old = read(`${MONEY}old-wallet.tsx`), renewal = read(`${MONEY}renewal.tsx`);
  assert.match(old, /\{g\.isMainnet && <Tick checked=\{g\.mainnetAck\}[^\n]*onChange=\{g\.setMainnetAck\}>\{CONSENT\.realFunds\}<\/Tick>\}/);
  assert.match(old, /g\.createBlocked \|\| !g\.restoreRevocationAck \? \(g\.isMainnet \? "owTick"/);
  assert.match(words, /\bowTick: "Tick both boxes first\."/);
  assert.match(renewal, /\{toReal && <div[^\n]*<Tick checked=\{g\.mainnetAck\}[^\n]*onChange=\{g\.setMainnetAck\}>\{CONSENT\.toReal\}<\/Tick>/);
  assert.match(renewal, /toReal && !g\.mainnetAck \? "rnTickReal"/);
  assert.match(words, /\brnTickReal: "Tick the box about real money first\."/);
  // A new agent that starts with real money needs its owner's own yes to it.
  assert.match(read(`${LOGIC}useCreate.ts`), /if\(!practice&&!ack&&!liveConsent\)\{setError\(\{why:"consent"\}\);return;\}/);
  assert.match(read("web/src/world/places/first/words.ts"), /\bf_consent: "Tick the line about real funds first\."/);
});

test("GAS_FLOOR_USDG is still the floor Stage 4 has to clear", () => {
  // Not fixed here — recorded so the next stage has a failing expectation to
  // aim at rather than a paragraph to remember.
  const legs = (SETTINGS_DEFAULTS.basketSymbols as string[]).length;
  const perLeg = SETTINGS_DEFAULTS.buyPerTickUsdg / legs;
  assert.ok(perLeg < GAS_FLOOR_USDG, "if this ever passes, delete this test and the Stage 4 item");
});
