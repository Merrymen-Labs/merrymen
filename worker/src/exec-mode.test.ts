import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { TRADEABLE_CHAIN_ID } from "./preflight";
import {
  PERPS_MODE_RULES,
  SELLS_ONLY_NOTICE,
  canTradeForReal,
  execModeOf,
  executionBlockerNotice,
  liveBlocker,
  perpsExposureKeepsExitsLive,
  perpsModeOf,
  publishedBlocker,
  type ExecInputs,
  type ExecMode,
  type PerpsMode,
  type PerpsModeInputs,
} from "./exec-mode";
import type { PerpExposure } from "../../packages/core/src/perps";

/**
 * PAPER IS A CAPABILITY, and this is the function that decides it.
 *
 * The predecessor of this file modelled the rule and pinned the SOURCE against
 * the model with four regexes. That was the right instinct and it still missed
 * the bug, because it pinned where the rule was DEFINED and the bug was where
 * the rule was USED: the execution fork asked `!executor` — a fifth question
 * nobody had noticed was a separate question at all — and hosted, where the
 * house bundler key is always injected, it answered "live" for a fleet the tick
 * had already decided was paper.
 *
 * So the rule now lives in a real function and these tests call it. The source
 * pin at the bottom pins the CALL SITES, which is the half that was missing.
 */

const base: ExecInputs = {
  armed: true,
  executor: true,
  chainId: TRADEABLE_CHAIN_ID,
  cashUsdg: 100_000_000n,
  gasWei: 10_000_000_000_000n,
  gasSponsored: false,
  deadPolicy: false,
  paperTradingEnabled: true,
  // CONSENT GIVEN. Every case in this file is about the RAIL — which leg of the
  // machinery carries a trade and which stops it — so the owner's own decision
  // is held constant at yes. The cases where it is NO live in live-intent.test.ts.
  liveTradingEnabled: true,
};

/** What every caller in index.ts derives. */
const isPaper = (a: ExecInputs) => execModeOf(a).mode === "paper";

test("THE REGRESSION THAT MATTERED: a funded mainnet agent trades for real", () => {
  // paperTradingEnabled defaults to TRUE. Reading it as a mode selector rather
  // than as permission would put every funded agent in the fleet into
  // simulation while its owner believed it was trading — the single worst
  // outcome available here, and an easy mistake to make while fixing the other
  // direction. First in the file because it is the one that must never break.
  assert.deepEqual(execModeOf(base), { mode: "live" });
  assert.equal(isPaper(base), false);
});

test("A SPONSORED AGENT WITH ZERO ETH TRADES FOR REAL", () => {
  // The most dangerous line in this file. Sponsorship means the paymaster
  // settles with the EntryPoint and the account never handles ETH at all, so a
  // zero balance is the NORMAL state of a sponsored agent — not a fault. Drop
  // `gasSponsored` from the predicate and every sponsored agent in the fleet
  // goes to paper at once, silently, while its owner watches it stop trading.
  assert.deepEqual(execModeOf({ ...base, gasWei: 0n, gasSponsored: true }), { mode: "live" });
});

test("an account read as gasless is paper — an unpaid operation never reaches the chain", () => {
  // The leg that was missing. It lived 2,100 lines downstream in the gas
  // pre-flight, AFTER the paper fork had been taken, so an armed, USDG-funded,
  // zero-ETH agent was routed live and refused every tick forever while its
  // owner had paper selected and the product said "Paper trading".
  assert.equal(isPaper({ ...base, gasWei: 0n }), true);
  assert.deepEqual(execModeOf({ ...base, gasWei: 0n, paperTradingEnabled: false }), {
    mode: "refuse",
    rule: "no-gas",
  });
});

test("UNKNOWN IS NOT UNFUNDED — for gas as well as for cash", () => {
  // lastGasWei is null until a read lands. If null counted as empty, every
  // worker would spend its opening window simulating.
  assert.equal(isPaper({ ...base, gasWei: null }), false);
});

test("GAS IS NAMED BEFORE CASH, because it blocks the exit too", () => {
  // Both are fixed by sending money, so the tie-break is reach: with no ETH
  // nothing at all can be submitted, including a sell; with no USDG only a buy
  // is blocked. Naming the narrower problem first would send an owner to buy
  // USDG for an account that could not have spent it.
  assert.deepEqual(
    execModeOf({ ...base, gasWei: 0n, cashUsdg: 0n, paperTradingEnabled: false }),
    { mode: "refuse", rule: "no-gas" },
  );
  // And still after the legs that funding cannot fix at all.
  assert.deepEqual(
    execModeOf({ ...base, gasWei: 0n, chainId: 46630, paperTradingEnabled: false }),
    { mode: "refuse", rule: "wrong-chain" },
  );
});

test("a testnet grant is paper, whatever the bundler key says", () => {
  assert.equal(isPaper({ ...base, chainId: 46630 }), true);
  assert.equal(
    isPaper({ ...base, chainId: 46630, executor: true }),
    true,
    "an executor does not make a dead chain tradeable",
  );
});

test("no signer is still paper — the original case, unbroken", () => {
  assert.equal(isPaper({ ...base, executor: false }), true);
});

test("an account read as empty is paper, because a swap needs something to sell", () => {
  assert.equal(isPaper({ ...base, cashUsdg: 0n }), true);
});

test("INVESTED IS NOT UNFUNDED: with real shares or a vault balance behind it, a wallet at zero stays on the live rail", () => {
  // Moved to practice, it lost its take-profit, its stop and the way back out of
  // the vault, while pretend fills went on as if nothing had happened.
  assert.deepEqual(execModeOf({ ...base, cashUsdg: 0n, holdsAssets: true }), { mode: "live" });
  assert.deepEqual(execModeOf({ ...base, cashUsdg: 0n, holdsAssets: true, paperTradingEnabled: false }), { mode: "live" });
  // Nothing held, or nobody said: as before.
  for (const holdsAssets of [false, undefined]) {
    assert.deepEqual(execModeOf({ ...base, cashUsdg: 0n, holdsAssets }), { mode: "paper", rule: "no-cash" });
  }
  // It lifts the empty wallet and nothing else.
  assert.deepEqual(execModeOf({ ...base, cashUsdg: 0n, holdsAssets: true, gasWei: 0n }), { mode: "paper", rule: "no-gas" });
  assert.equal(isPaper({ ...base, cashUsdg: 0n, holdsAssets: true, liveTradingEnabled: false }), true);
  assert.equal(isPaper({ ...base, cashUsdg: 0n, holdsAssets: true, realMoneyHeld: true }), true);
});

test("UNKNOWN IS NOT UNFUNDED", () => {
  // lastCashUsdg is null until the first balance read of the process. If null
  // counted as broke, every worker would spend its first tick simulating — and
  // worse, a funded agent whose balance read failed would quietly start writing
  // pretend fills. Only a READ zero counts.
  assert.equal(isPaper({ ...base, cashUsdg: null }), false);
});

test("paperTradingEnabled is permission to simulate, not a request to", () => {
  assert.equal(isPaper({ ...base, chainId: 46630, paperTradingEnabled: false }), false);
  assert.equal(isPaper({ ...base, executor: false, paperTradingEnabled: false }), false);
  assert.equal(isPaper({ ...base, paperTradingEnabled: false }), false);
});

test("nothing is paper when nothing is armed", () => {
  assert.equal(isPaper({ ...base, armed: false }), false);
  assert.equal(isPaper({ ...base, armed: false, executor: false }), false);
});

/**
 * THE HOLE THE OLD TESTS LEFT OPEN.
 *
 * They asserted such an agent was not PAPER. They never asserted it did not
 * TRADE — and it did: with paper trading off, the fork's `!executor` was false,
 * so a wrong-chain or empty account fell straight through to the live rail and
 * built a swap against a dead chain. "Not simulating" was silently read as
 * "fine to execute".
 */
test("paper OFF refuses — it does not fall through to the live rail", () => {
  assert.deepEqual(execModeOf({ ...base, executor: false, paperTradingEnabled: false }), {
    mode: "refuse",
    rule: "no-executor",
  });
  assert.deepEqual(execModeOf({ ...base, chainId: 46630, paperTradingEnabled: false }), {
    mode: "refuse",
    rule: "wrong-chain",
  });
  assert.deepEqual(execModeOf({ ...base, cashUsdg: 0n, paperTradingEnabled: false }), {
    mode: "refuse",
    rule: "no-cash",
  });
  assert.deepEqual(execModeOf({ ...base, armed: false }), { mode: "refuse", rule: "not-armed" });
  // Named ahead of no-executor, no-cash and wrong-chain, because it is the only
  // one of the five that funding, a bundler key and a chain switch all fail to
  // fix. A signature is frozen; only re-signing clears it.
  assert.deepEqual(execModeOf({ ...base, deadPolicy: true, paperTradingEnabled: false }), {
    mode: "refuse",
    rule: "dead-policy",
  });
  assert.deepEqual(
    execModeOf({ ...base, deadPolicy: true, executor: false, paperTradingEnabled: false }),
    { mode: "refuse", rule: "dead-policy" },
  );
});

test("the refusal names the most fundamental broken leg first", () => {
  // A missing signer cannot be fixed by funding, and a dead chain cannot be
  // fixed by either. Telling an owner to deposit when the grant is on the wrong
  // chain sends them to do work that will not help.
  assert.deepEqual(
    execModeOf({ ...base, executor: false, chainId: 46630, cashUsdg: 0n, paperTradingEnabled: false }),
    { mode: "refuse", rule: "no-executor" },
  );
  assert.deepEqual(execModeOf({ ...base, chainId: 46630, cashUsdg: 0n, paperTradingEnabled: false }), {
    mode: "refuse",
    rule: "wrong-chain",
  });
});

test("every input lands in exactly one mode — there is no fourth state", () => {
  // The old fork HAD a fourth state (fall through to live) and nothing noticed,
  // because no test enumerated the space. This one does.
  const modes = new Set<ExecMode["mode"]>();
  for (const armed of [true, false]) {
    for (const executor of [true, false]) {
      for (const chainId of [TRADEABLE_CHAIN_ID, 46630]) {
        for (const cashUsdg of [100_000_000n, 0n, null]) {
          for (const gasWei of [1_000_000n, 0n, null]) {
           for (const gasSponsored of [false, true]) {
            for (const deadPolicy of [false, true]) {
             for (const paperTradingEnabled of [true, false]) {
              // CONSENT IS A DIMENSION OF THE SPACE, not a constant held at the
              // convenient value. It was added as a required term of
              // canTradeForReal, and the entire purpose of this test is that a
              // new term cannot open a fourth state unnoticed — which it would
              // do here if the enumeration simply pinned it to true.
              for (const liveTradingEnabled of [true, false]) {
              // AND THE OPERATOR'S HOLD, for the same reason. Absent is a third
              // value, not a spelling of false: every caller but the hosted
              // worker leaves it out, and it must mean "not held".
              for (const realMoneyHeld of [undefined, false, true]) {
              for (const holdsAssets of [undefined, true]) {
              const a: ExecInputs = {
                armed,
                executor,
                chainId,
                cashUsdg,
                holdsAssets,
                gasWei,
                gasSponsored,
                deadPolicy,
                paperTradingEnabled,
                liveTradingEnabled,
                realMoneyHeld,
              };
              const m = execModeOf(a);
              assert.ok(
                m.mode === "paper" || m.mode === "live" || m.mode === "refuse",
                "unreachable mode",
              );
              // live and canTradeForReal are the same claim; if they ever part,
              // the fork's executor invariant becomes reachable at runtime.
              assert.equal(m.mode === "live", canTradeForReal(a));
              // A DEAD POLICY IS NEVER LIVE, whatever else is true. This is the
              // whole point of the field: the grant that carries it arms, prices
              // and looks healthy, and every operation it signs fails validation
              // against an address with no code.
              if (deadPolicy) assert.notEqual(m.mode, "live", "a dead policy cannot trade");
              // A SPONSORED AGENT'S ETH NEVER DECIDES ANYTHING. The paymaster
              // settles with the EntryPoint; the account does not handle ETH,
              // so its balance says nothing about whether it can trade.
              if (gasSponsored) {
                assert.equal(
                  m.mode,
                  execModeOf({ ...a, gasWei: 10n ** 18n }).mode,
                  "a sponsored agent's mode must not move with its ETH balance",
                );
              }
              // NOBODY GOES LIVE WITHOUT ASKING — asserted over the whole space
              // rather than in one hand-picked case, because the defect this
              // term fixes was precisely that some corner of the space reached
              // the live rail without anyone choosing it.
              if (!liveTradingEnabled) assert.notEqual(m.mode, "live", "consent is required");
              // NOR WHILE THE SERVICE HOLDS REAL TRADING BACK, whatever else is
              // true: this is the lock the `paper` admission level rests on.
              if (realMoneyHeld) {
                assert.notEqual(m.mode, "live", "held on pretend money");
                // And it only ever restricts. Whatever was not live without it
                // is the same mode with it, except that a wall too wide to
                // install no longer stops the practising (below).
                if (execModeOf({ ...a, realMoneyHeld: false }).mode === "paper") assert.equal(m.mode, "paper");
                // IT CHANGES THE REASON, NEVER WHAT THE AGENT DOES. Armed, the
                // hold is what every owner is told; and whether it practises
                // is their practice setting's to say, not their Live switch's.
                assert.equal(m.mode === "live" ? null : m.rule, armed ? "real-trading-not-open" : "not-armed");
                if (armed) assert.equal(m.mode, paperTradingEnabled ? "paper" : "refuse");
                assert.equal(m.mode, execModeOf({ ...a, liveTradingEnabled: !liveTradingEnabled }).mode, "the Live switch moves nothing while held");
              } else {
                assert.deepEqual(m, execModeOf({ ...a, realMoneyHeld: undefined }), "false and absent are one answer");
              }
              // WHAT IT HOLDS DECIDES NOTHING BUT AN EMPTY WALLET, and that only
              // towards the rail its holdings are on.
              if (cashUsdg !== 0n) assert.deepEqual(m, execModeOf({ ...a, holdsAssets: !holdsAssets }));
              else if (holdsAssets) assert.equal(m.mode, execModeOf({ ...a, cashUsdg: 1n }).mode, "an invested account is judged as a funded one");
              modes.add(m.mode);
              }
              }
              }
             }
            }
           }
          }
        }
      }
    }
  }
  assert.deepEqual([...modes].sort(), ["live", "paper", "refuse"], "all three modes are reachable");
});

/**
 * HELD ON PRETEND MONEY (worker-admission.ts `paper`). The operator's switch, and
 * the one term here nobody but the operator can clear, so what it must never do
 * is move an agent towards real money, or tell its owner to do something about it.
 */
test("HELD: a funded agent whose owner has asked for real trading practises instead", () => {
  assert.deepEqual(execModeOf(base), { mode: "live" });
  assert.deepEqual(execModeOf({ ...base, realMoneyHeld: true }), { mode: "paper", rule: "real-trading-not-open", wouldBlockLive: null });
  assert.equal(canTradeForReal({ ...base, realMoneyHeld: true }), false);
});

test("HELD, with practice turned off: it does nothing at all, and says whose hold it is", () => {
  assert.deepEqual(execModeOf({ ...base, realMoneyHeld: true, paperTradingEnabled: false }),
    { mode: "refuse", rule: "real-trading-not-open", wouldBlockLive: null });
});

test("HELD is said before every fault, and what would still be in the way is measured behind it", () => {
  // An owner told to buy ETH for an account that would still not trade has been
  // misled, so the hold comes first; the ETH is there for whoever lifts it.
  for (const [broken, rule] of [
    [{ gasWei: 0n }, "no-gas"],
    [{ cashUsdg: 0n }, "no-cash"],
    [{ chainId: 46630 }, "wrong-chain"],
    [{ executor: false }, "no-executor"],
    [{ deadPolicy: true }, "dead-policy"],
    [{ wallTooWide: true }, "grant-too-wide"],
  ] as const) {
    assert.deepEqual(execModeOf({ ...base, ...broken, realMoneyHeld: true }), { mode: "paper", rule: "real-trading-not-open", wouldBlockLive: rule }, rule);
  }
});

/**
 * AHEAD OF THE OWNER'S OWN SWITCH, unlike every fault. `live-not-enabled` puts a
 * "Start live trading" button on their screen, and while the service holds real
 * trading back that button leads them through a real-money warning to nothing.
 */
test("HELD, and never asked for real trading: the hold is what they are told, with their own switch behind it", () => {
  const a = { ...base, liveTradingEnabled: false, realMoneyHeld: true };
  assert.deepEqual(execModeOf(a), { mode: "paper", rule: "real-trading-not-open", wouldBlockLive: "live-not-enabled" });
  assert.deepEqual(execModeOf({ ...a, paperTradingEnabled: false }), { mode: "refuse", rule: "real-trading-not-open", wouldBlockLive: "live-not-enabled" });
  assert.equal(liveBlocker(a), "real-trading-not-open");
  // The day it is lifted, their own choice is what stands, exactly as before.
  assert.equal(execModeOf({ ...a, realMoneyHeld: false }).mode, "paper");
  assert.equal(liveBlocker({ ...a, realMoneyHeld: false }), "live-not-enabled");
});

test("HELD and not armed is still not armed: there is nobody there to practise", () => {
  for (const paperTradingEnabled of [true, false]) {
    assert.deepEqual(execModeOf({ ...base, armed: false, paperTradingEnabled, realMoneyHeld: true }), { mode: "refuse", rule: "not-armed" });
  }
});

test("the held notice names whose move it is, and calls nothing broken", () => {
  const practising = executionBlockerNotice(execModeOf({ ...base, realMoneyHeld: true }));
  assert.match(practising, /^NOT trading for real yet: Merrymen still has to open real trading for this agent/);
  assert.match(practising, /nothing for you to sign or send\. Fills below are simulated at live prices\.$/);
  assert.doesNotMatch(practising, /fixed|until then/);
  const idle = executionBlockerNotice(execModeOf({ ...base, realMoneyHeld: true, paperTradingEnabled: false }));
  assert.match(idle, /No real orders or simulated fills are being placed while this is blocked\.$/);
  // AN OWNER WHOSE LIVE TRADING IS OFF is told that opening it spends nothing of
  // theirs; one who turned it on is not told it is off.
  for (const paperTradingEnabled of [true, false]) {
    const off = executionBlockerNotice(execModeOf({ ...base, liveTradingEnabled: false, paperTradingEnabled, realMoneyHeld: true }));
    assert.match(off, /^NOT trading for real yet: Merrymen still has to open real trading for this agent/);
    assert.match(off, / “Trade with real money” itself stays off until you turn it on\.$/);
  }
  assert.doesNotMatch(practising + idle, /stays off/);
  // The faults keep their own ending.
  assert.match(executionBlockerNotice(execModeOf({ ...base, cashUsdg: 0n })), /until that is fixed\.$/);
});

test("HELD, a perpetual follows the account's rail like any order: paper, never live, whatever the operator's perps ceiling", () => {
  // Every other term of a real perp trade given: the hold alone has to stop it.
  const all = { perpsEnabled: true, liveTradingEnabled: true, perpsLiveEnabled: true, granted: true, venueReady: true, entriesHalted: false };
  assert.deepEqual(perpsModeOf(execModeOf(base), { ...all, ceiling: "live" }), { mode: "live" });
  const held = execModeOf({ ...base, realMoneyHeld: true });
  assert.deepEqual(perpsModeOf(held, { ...all, ceiling: "live" }), { mode: "paper" });
  assert.deepEqual(perpsModeOf(held, { ...all, ceiling: "paper" }), { mode: "paper" });
  assert.deepEqual(perpsModeOf(held, { ...all, ceiling: "off" }), { mode: "refuse", rule: "perp-operator-off" });
});

test("THE FORK AND THE TICK ASK THE SAME FUNCTION", () => {
  // The half the old source pins missed. They asserted the DEFINITION of
  // paperActive; the bug was a second, different definition at the use site.
  const src = readFileSync("worker/src/index.ts", "utf8");

  assert.match(src, /const paperActive = \(\) => execMode\(\)\.mode === "paper";/);
  assert.match(src, /const execRail = execMode\(\);/, "the fork resolves the mode");
});

test("a paper tick never publishes its fabricated ETH balance", () => {
  // balances.ethWei is hardcoded to 0n on the paper branch. Copying that into
  // lastGasWei published a fabricated zero as the account's real balance, and
  // the gas pre-flight refuses on exactly that value — so every paper intent
  // died on `no-gas` for ETH it did not need and was never asked to hold.
  //
  // Still true, and now stated as the property rather than as one line of
  // source: the paper arm must not read `balances` at all, because on that
  // rail `balances` IS the simulated book.
  const src = readFileSync("worker/src/index.ts", "utf8");
  assert.match(src, /if \(!paper\) \{[^}]*lastGasWei = balances\.ethWei;/);
  const paperArm = src.slice(src.indexOf("} else if (active && Date.now() - lastRealGasReadAt"));
  const armEnd = paperArm.indexOf("\n    }");
  assert.ok(armEnd > 0, "the paper arm must be findable");
  assert.doesNotMatch(
    paperArm.slice(0, armEnd),
    /balances\./,
    "the paper arm must never take a number from the simulated book",
  );
});

test("BUT IT KEEPS WATCHING THE REAL ACCOUNT, or it can never come back", () => {
  // Live-only made this a latch. `lastGasWei` is the rail's only view of the
  // account's gas, so a simulating agent stopped observing its own ETH and
  // could not notice the owner topping it up. Harmless while gas is not a leg
  // of canTradeForReal; the moment it is, the agent loses its way back to the
  // live rail until the process restarts.
  const src = readFileSync("worker/src/index.ts", "utf8");
  assert.match(src, /lastRealGasReadAt/, "the paper rail must re-read on its own clock");
  assert.match(src, /getBalance\(\{ address: active\.grant\.smartAccount/, "and it must read the CHAIN, not the book");
  // A refused read is not a zero balance.
  const arm = src.slice(src.indexOf("lastRealGasReadAt > REAL_GAS_READ_EVERY_MS"));
  assert.doesNotMatch(arm.slice(0, 600), /lastGasWei = 0n/, "a failed read must not become a zero");
});

test("a curve trade with no adapter leaves a row, not just an event", () => {
  // Otherwise the decision has no trade to join and the public feed says "no
  // trade came of it" — true, and silent about the one fact that explains it.
  const src = readFileSync("worker/src/index.ts", "utf8");
  assert.match(src, /reject_rule: "no-curve-adapter"/);
});

// ── perpetuals: one rail, derived from the account's, never beside it ──────

/**
 * THE WHOLE TRUTH TABLE, asked of the real function: every account verdict
 * shape × every perps flag × every operator ceiling. 5 × 2⁵ × 3 = 480 rows.
 * Asserted as the contract's INVARIANTS rather than as a copy of the code's
 * if-chain, because a copy agrees with the code by construction — the
 * invariants are what docs/perps.md rules 1 and 14 actually say.
 */
const VERDICTS: ExecMode[] = [
  { mode: "live" },
  { mode: "paper", rule: "live-not-enabled" },
  { mode: "paper", rule: "no-cash" },
  { mode: "refuse", rule: "not-armed" },
  { mode: "refuse", rule: "no-cash" },
];
const CEILINGS = ["off", "paper", "live"] as const;
function* everyPerpsInput(): Generator<[ExecMode, PerpsModeInputs]> {
  const tf = [false, true];
  for (const v of VERDICTS)
    for (const perpsEnabled of tf)
      for (const liveTradingEnabled of tf)
        for (const perpsLiveEnabled of tf)
          for (const ceiling of CEILINGS)
            for (const granted of tf)
              for (const venueReady of tf)
                for (const entriesHalted of tf)
                  yield [v, { perpsEnabled, liveTradingEnabled, perpsLiveEnabled, ceiling, granted, venueReady, entriesHalted }];
}
const rank = (m: PerpsMode) => (m.mode === "live" ? 2 : m.mode === "paper" ? 1 : 0);

test("perpsModeOf: the table is total — 960 rows, each a known shape", () => {
  let n = 0;
  for (const [v, p] of everyPerpsInput()) {
    const m = perpsModeOf(v, p);
    n++;
    assert.ok(["off", "paper", "live", "refuse"].includes(m.mode));
    if (m.mode === "refuse") {
      const allowed: (string | null)[] = [...PERPS_MODE_RULES, v.mode !== "live" ? v.rule : null];
      assert.ok(allowed.includes(m.rule), `${m.rule} is not a rule perpsModeOf may name`);
    }
  }
  assert.equal(n, 960);
});

test("A LIVE ACCOUNT NEVER GETS PAPER PERPS, and a paper account never gets live ones", () => {
  for (const [v, p] of everyPerpsInput()) {
    const m = perpsModeOf(v, p);
    if (v.mode === "live") assert.notEqual(m.mode, "paper", JSON.stringify(p));
    if (v.mode !== "live") assert.notEqual(m.mode, "live", JSON.stringify(p));
  }
});

test("live needs every term at once: the account live, every consent, the operator, the grant and the venue", () => {
  for (const [v, p] of everyPerpsInput()) {
    const all = v.mode === "live" && p.perpsEnabled && p.liveTradingEnabled && p.perpsLiveEnabled && p.ceiling === "live" && p.granted && p.venueReady;
    assert.equal(perpsModeOf(v, p).mode === "live", all, JSON.stringify({ v, p }));
  }
});

test("off means the owner never turned perps on — and only that", () => {
  for (const [v, p] of everyPerpsInput()) {
    assert.equal(perpsModeOf(v, p).mode === "off", !p.perpsEnabled);
  }
});

test("THE OPERATOR ONLY RESTRICTS: lowering the ceiling never widens the rail", () => {
  for (const [v, p] of everyPerpsInput()) {
    if (p.ceiling !== "live") continue;
    const live = rank(perpsModeOf(v, p));
    const paper = rank(perpsModeOf(v, { ...p, ceiling: "paper" }));
    const off = rank(perpsModeOf(v, { ...p, ceiling: "off" }));
    assert.ok(off <= paper && paper <= live, JSON.stringify({ v, p, live, paper, off }));
  }
});

test("halting entries is NOT a rail: exits and protection keep the key; checkPolicy refuses the open", () => {
  for (const [v, p] of everyPerpsInput()) {
    assert.deepEqual(perpsModeOf(v, { ...p, entriesHalted: true }), perpsModeOf(v, { ...p, entriesHalted: false }));
  }
});

test("each refusal names its own reason, consent before faults", () => {
  const on: PerpsModeInputs = { perpsEnabled: true, liveTradingEnabled: true, perpsLiveEnabled: true, ceiling: "live", granted: true, venueReady: true, entriesHalted: false };
  const live: ExecMode = { mode: "live" };
  assert.deepEqual(perpsModeOf(live, on), { mode: "live" });
  assert.deepEqual(perpsModeOf(live, { ...on, perpsEnabled: false }), { mode: "off" });
  assert.deepEqual(perpsModeOf(live, { ...on, perpsLiveEnabled: false }), { mode: "refuse", rule: "perp-live-not-enabled" });
  assert.deepEqual(perpsModeOf(live, { ...on, liveTradingEnabled: false }), { mode: "refuse", rule: "perp-live-not-enabled" });
  // Consent first: an owner who has not asked for real perps is not sent to
  // fix a grant or a venue they are not using.
  assert.deepEqual(perpsModeOf(live, { ...on, perpsLiveEnabled: false, granted: false, venueReady: false }), {
    mode: "refuse",
    rule: "perp-live-not-enabled",
  });
  assert.deepEqual(perpsModeOf(live, { ...on, ceiling: "paper" }), { mode: "refuse", rule: "perp-operator-off" });
  assert.deepEqual(perpsModeOf(live, { ...on, ceiling: "off" }), { mode: "refuse", rule: "perp-operator-off" });
  assert.deepEqual(perpsModeOf(live, { ...on, granted: false }), { mode: "refuse", rule: "perp-not-granted" });
  assert.deepEqual(perpsModeOf(live, { ...on, venueReady: false }), { mode: "refuse", rule: "perp-venue-unready" });
  // A paper account practises whatever the live terms say, under any ceiling but off.
  const paper: ExecMode = { mode: "paper", rule: "live-not-enabled" };
  assert.deepEqual(perpsModeOf(paper, { ...on, liveTradingEnabled: false, perpsLiveEnabled: false, granted: false, venueReady: false }), { mode: "paper" });
  assert.deepEqual(perpsModeOf(paper, { ...on, ceiling: "paper" }), { mode: "paper" });
  assert.deepEqual(perpsModeOf(paper, { ...on, ceiling: "off" }), { mode: "refuse", rule: "perp-operator-off" });
  // A refused account's own reason is the reason — perps are not the problem.
  assert.deepEqual(perpsModeOf({ mode: "refuse", rule: "not-armed" }, on), { mode: "refuse", rule: "not-armed" });
});

test("THE CONSENT STAND-DOWN NEVER CONSENTS TO LEVERAGE: live rail off + enforceLiveIntent=false → the account is live, its perps are refused (amendment 8a(g), test 3)", () => {
  // The migration window: the owner never turned the live rail on, and the
  // stand-down keeps the account's SPOT trading exactly as it was — live.
  const standDown: ExecInputs = { ...base, liveTradingEnabled: false, enforceLiveIntent: false };
  const verdict = execModeOf(standDown);
  assert.deepEqual(verdict, { mode: "live" }, "the stand-down restores the old spot behaviour");
  // A perps-live consent on file does not make that an owner who asked for
  // real-money leverage: liveTradingEnabled is read raw, never consented().
  const perps: PerpsModeInputs = {
    perpsEnabled: true,
    liveTradingEnabled: standDown.liveTradingEnabled,
    perpsLiveEnabled: true,
    ceiling: "live",
    granted: true,
    venueReady: true,
    entriesHalted: false,
  };
  assert.deepEqual(perpsModeOf(verdict, perps), { mode: "refuse", rule: "perp-live-not-enabled" });
  // Only the owner's own switch opens it.
  const consentedOwner = execModeOf({ ...standDown, liveTradingEnabled: true });
  assert.deepEqual(perpsModeOf(consentedOwner, { ...perps, liveTradingEnabled: true }), { mode: "live" });
});

test("perpsExposureKeepsExitsLive: exits follow the VENUE, and unknown is never none (rules 8a, 11)", () => {
  const empty: Extract<PerpExposure, { kind: "known" }> = {
    kind: "known",
    collateralMicro: 0n,
    openPositions: 0,
    openOrders: 0,
    pendingWithdrawalsMicro: 0n,
    depositsInTransitMicro: 0n,
    poolShareCount: 0,
    spotBalanceCount: 0,
    otherAccounts: { count: 0, valueMicro: 0n },
    withdrawalDelaySec: null,
  };
  const ask = (venue: PerpExposure, ledger: Parameters<typeof perpsExposureKeepsExitsLive>[0]["ledger"] = null) =>
    perpsExposureKeepsExitsLive({ venue, ledger });

  assert.equal(ask({ kind: "none" }), false, "no venue leg at all: nothing to keep running");
  assert.equal(ask(empty), false, "read, and provably empty");
  // Each kind of exposure, alone, keeps the lane on.
  for (const patch of [
    { openPositions: 1 },
    { openOrders: 1 },
    { collateralMicro: 1n },
    { pendingWithdrawalsMicro: 1n },
    { depositsInTransitMicro: 1n },
    { poolShareCount: 1 },
    { spotBalanceCount: 1 },
    { otherAccounts: { count: 1, valueMicro: null } },
    { otherAccounts: null },
  ] as Partial<typeof empty>[]) {
    assert.equal(ask({ ...empty, ...patch }), true, JSON.stringify(patch, (_k, v) => (typeof v === "bigint" ? String(v) : v)));
  }
  // Unread: the ledger decides, and an unreadable ledger is unknown.
  const flatLedger = { openPositions: 0, openOrders: 0, collateralMicro: 0n, inTransitMicro: 0n };
  assert.equal(ask({ kind: "unread" }, null), true, "venue AND ledger unread: the doors stay open");
  assert.equal(ask({ kind: "unread" }, flatLedger), false);
  for (const patch of [{ openPositions: 1 }, { openOrders: 1 }, { collateralMicro: 5n }, { inTransitMicro: 5n }]) {
    assert.equal(ask({ kind: "unread" }, { ...flatLedger, ...patch }), true);
  }
});

// ── what the row says once Merrymen's own level is known ────────────────────

/** Every verdict the fork can give an armed agent, by the leg that fails. */
const CASES: readonly (readonly [string, Partial<ExecInputs>])[] = [
  ["ready", {}],
  ["practising by choice", { liveTradingEnabled: false }],
  ["no ETH", { gasWei: 0n }],
  ["no USDG", { cashUsdg: 0n }],
  ["no bundler", { executor: false }],
  ["dead policy", { deadPolicy: true }],
  ["wrong chain", { chainId: 46630 }],
  ["too wide", { wallTooWide: true }],
  ["not armed", { armed: false }],
];

test("at observe the row names the hold itself, whatever else is true, except what only a signature clears", () => {
  for (const paperTradingEnabled of [true, false]) {
    for (const [what, over] of CASES) {
      const v = execModeOf({ ...base, paperTradingEnabled, ...over });
      const rule = v.mode === "live" ? null : v.rule;
      const signs = ["dead-policy", "wrong-chain", "grant-too-wide", "not-armed"].includes(String(rule));
      assert.equal(publishedBlocker(v, "observe"), signs ? rule : "rollout-hold", `${what}, practice ${paperTradingEnabled}`);
    }
  }
});

test("at exits-only an agent that trades for real says it may only sell; every other verdict stands", () => {
  for (const [what, over] of CASES) {
    const v = execModeOf({ ...base, ...over });
    assert.equal(publishedBlocker(v, "exits-only"), v.mode === "live" ? "sells-only" : v.rule, what);
  }
});

test("at paper and trade the row says exactly what the rail says", () => {
  for (const level of ["paper", "trade"] as const) {
    for (const [what, over] of CASES) {
      const v = execModeOf({ ...base, ...over, realMoneyHeld: level === "paper" });
      assert.equal(publishedBlocker(v, level), v.mode === "live" ? null : v.rule, `${level}: ${what}`);
    }
  }
});

test("the feed's line for each: whose move it is, no fills that will not come, and no date", () => {
  const held = executionBlockerNotice({ mode: "refuse", rule: "rollout-hold" });
  assert.match(held, /^NOT trading for real yet: Merrymen is holding this agent's orders back for now, the pretend ones included/);
  assert.doesNotMatch(held, /simulated at live prices|Fills below/, "none are coming");
  assert.match(SELLS_ONLY_NOTICE, /^trading for real, sells only: /);
  for (const said of [held, SELLS_ONLY_NOTICE]) {
    assert.match(said, /nothing for you to sign or send/);
    assert.doesNotMatch(said, /soon|shortly|Turn on|Settings/i);
  }
});
