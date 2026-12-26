/**
 * THE REAL ACCOUNT AS THE RAIL SEES IT (rail-account.ts), and the two ways a
 * balance of zero used to end real trading: an agent that had put its last USDG
 * into shares or the vault, and a deposit nobody noticed until a restart.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { execModeOf, type ExecInputs } from "./exec-mode";
import { lookAtCash } from "./flow-inference";
import { TRADEABLE_CHAIN_ID } from "./preflight";
import { RailAccount, type RailLook } from "./rail-account";

const usdc = (n: number) => BigInt(Math.round(n * 1e6));
const MIN = 60_000;
const EVERY = 5 * MIN;
const A = "0xa";

/** One process: the account on the chain, the ledger's record, and what was asked of either. */
function agent(chain: { cash: bigint | "fails"; holds?: boolean | "fails" }) {
  const rail = new RailAccount(EVERY);
  const asked = { cash: 0, holds: 0 };
  let reconciled: bigint | null = null;
  let now = 1_000_000;
  const look: RailLook = {
    async cashUsdg() {
      asked.cash += 1;
      if (chain.cash === "fails") throw new Error("429");
      return chain.cash;
    },
    async holdsAssets() {
      asked.holds += 1;
      if (chain.holds === "fails") throw new Error("429");
      return chain.holds === true;
    },
  };
  const inputs = (): ExecInputs => ({
    armed: true, executor: true, chainId: TRADEABLE_CHAIN_ID, gasWei: 1n, gasSponsored: false, deadPolicy: false,
    paperTradingEnabled: true, liveTradingEnabled: true,
    cashUsdg: rail.cashUsdg(reconciled), holdsAssets: rail.holdsAssets(),
  });
  const mode = () => execModeOf(inputs()).mode;
  return {
    chain, asked, mode, rail,
    /** The figure the reconciler holds, as the rail is shown it. */
    seen: () => rail.cashUsdg(reconciled),
    /** One tick as index.ts runs it: look, choose the rail, and on the live one read the book, then the flows. */
    async tick(during?: () => void): Promise<string> {
      now += MIN;
      await rail.observe(A, reconciled, look, now);
      const m = mode();
      if (m === "live" && chain.cash !== "fails" && chain.holds !== "fails") {
        rail.sawBook(chain.holds === true, chain.cash, now);
        reconciled = chain.cash;
        during?.();
      }
      return m;
    },
  };
}

describe("an agent that has put its last USDG to work", () => {
  it("stays on the live rail on the tick that reads zero, and on every one after", async () => {
    const a = agent({ cash: usdc(200), holds: false });
    assert.equal(await a.tick(), "live");
    // It buys with everything it has. The next tick reads zero.
    Object.assign(a.chain, { cash: 0n, holds: true });
    let inside = "";
    assert.equal(await a.tick(() => { inside = a.mode(); }), "live");
    assert.equal(inside, "live", "the rest of that very tick too: a vault withdrawal in it is a real one");
    for (let i = 0; i < 20; i++) assert.equal(await a.tick(), "live");
    // It takes a profit, and later sells the rest and is swept empty.
    a.chain.cash = usdc(60);
    assert.equal(await a.tick(), "live");
    Object.assign(a.chain, { cash: 0n, holds: false });
    assert.equal(await a.tick(), "live", "the tick that finds it empty is still a live one");
    assert.equal(await a.tick(), "paper", "nothing left to trade with, and nothing left to look after");
  });

  it("comes back live after a restart, from what is on record", async () => {
    const a = agent({ cash: 0n, holds: true });
    assert.equal(await a.tick(), "live");
    assert.deepEqual(a.asked, { cash: 1, holds: 1 });
    for (let i = 0; i < 12; i++) await a.tick();
    assert.deepEqual(a.asked, { cash: 1, holds: 1 }, "its live ticks read the account from then on");
  });

  it("a record that is out of date costs one live tick, whose own reading settles it", async () => {
    const rail = new RailAccount(EVERY);
    await rail.observe(A, null, { cashUsdg: async () => 0n, holdsAssets: async () => true }, 1);
    assert.equal(rail.holdsAssets(), true);
    rail.sawBook(false, 0n, 1);
    assert.equal(rail.holdsAssets(), false);
    await rail.observe(A, 0n, { cashUsdg: async () => 0n, holdsAssets: async () => true }, 2);
    assert.equal(rail.holdsAssets(), false, "the chain has answered; the record is not asked again");
  });
});

describe("an account with nothing in it", () => {
  it("practises from its first tick, and is looked at once in five minutes", async () => {
    const a = agent({ cash: 0n, holds: false });
    for (let i = 0; i < 21; i++) assert.equal(await a.tick(), "paper");
    assert.equal(a.asked.cash, 5, "21 ticks a minute apart");
    assert.equal(a.asked.holds, 1);
  });

  it("goes live again when money arrives, without a restart", async () => {
    const a = agent({ cash: usdc(50), holds: false });
    await a.tick();
    a.chain.cash = 0n; // the owner takes everything out
    await a.tick();
    for (let i = 0; i < 30; i++) assert.equal(await a.tick(), "paper");
    a.chain.cash = usdc(80);
    const modes: string[] = [];
    for (let i = 0; i < 6; i++) modes.push(await a.tick());
    assert.ok(modes.includes("live"), "seen within five minutes");
    assert.equal(modes.at(-1), "live");
    assert.equal(a.seen(), usdc(80));
  });

  it("money that is gone again before the live tick reads it is asked about at once, not believed for five minutes", async () => {
    const rail = new RailAccount(EVERY);
    let cash = usdc(80);
    const look: RailLook = { cashUsdg: async () => cash, holdsAssets: async () => false };
    rail.sawBook(false, 0n, -EVERY);
    await rail.observe(A, 0n, look, 0);
    assert.equal(rail.cashUsdg(0n), usdc(80));
    cash = 0n;
    await rail.observe(A, 0n, look, MIN);
    assert.equal(rail.cashUsdg(0n), 0n);
  });
});

describe("a live tick's own reading", () => {
  it("stands for five minutes like any other", async () => {
    const rail = new RailAccount(EVERY);
    let asked = 0;
    const look: RailLook = { cashUsdg: async () => { asked += 1; return 0n; }, holdsAssets: async () => false };
    await rail.observe(A, null, look, 0);
    rail.sawBook(false, 0n, 4 * MIN);
    await rail.observe(A, 0n, look, 8 * MIN);
    assert.equal(asked, 1);
    await rail.observe(A, 0n, look, 9 * MIN);
    assert.equal(asked, 2);
  });
});

describe("a look that fails", () => {
  it("never moves an agent to practice", async () => {
    const a = agent({ cash: "fails" });
    for (let i = 0; i < 3; i++) assert.equal(await a.tick(), "live", "unknown is not unfunded");
    assert.equal(a.asked.cash, 3, "and it is asked again on the next tick");
  });

  it("a zero whose holdings cannot be told is not a zero yet", async () => {
    const a = agent({ cash: 0n, holds: "fails" });
    assert.equal(await a.tick(), "live");
    assert.equal(a.seen(), null);
    a.chain.holds = false;
    assert.equal(await a.tick(), "paper");
  });

  it("leaves a known zero standing", async () => {
    const a = agent({ cash: 0n, holds: false });
    await a.tick();
    a.chain.cash = "fails";
    for (let i = 0; i < 12; i++) assert.equal(await a.tick(), "paper");
  });
});

describe("an owner who switches to another account", () => {
  it("one account's answers say nothing about the next one's", async () => {
    const rail = new RailAccount(EVERY);
    const at = (cash: bigint, holds: boolean): RailLook => ({ cashUsdg: async () => cash, holdsAssets: async () => holds });
    await rail.observe(A, null, at(0n, false), 0);
    assert.equal(rail.holdsAssets(), false);
    // The next one is invested, and is asked about at once rather than in five minutes.
    await rail.observe("0xb", 0n, at(0n, true), 1);
    assert.equal(rail.holdsAssets(), true);
    await rail.observe("0xc", 0n, at(usdc(5), false), 2);
    assert.equal(rail.holdsAssets(), false);
    assert.equal(rail.cashUsdg(0n), usdc(5));
  });
});

describe("what the reconciler is told", () => {
  it("nothing: a figure of the rail's own never outlives the reconciler's", async () => {
    const rail = new RailAccount(EVERY);
    const look: RailLook = { cashUsdg: async () => usdc(50), holdsAssets: async () => false };
    await rail.observe(A, null, look, 0);
    assert.equal(rail.cashUsdg(null), usdc(50));
    assert.equal(rail.cashUsdg(usdc(10)), usdc(10));
    await rail.observe(A, usdc(10), look, MIN);
    assert.equal(rail.cashUsdg(0n), 0n, "cash long spent does not answer for a later zero");
  });

  it("A PRETEND FILL EXPLAINS NO REAL CASH: a deposit made while the agent practised is booked as one", () => {
    // Counted as the agent's own doing it was never booked, and stood in the
    // account's profit from the first live tick on.
    const first = { baselineUsdg: 0n, since: 1, unattributed: false, settled: [], cashUsdg: usdc(80), opsInFlight: false };
    assert.deepEqual(lookAtCash({ ...first, writesInInterval: false }).verdict, { action: "infer", deltaUsdg: usdc(80) });
    assert.equal(lookAtCash({ ...first, writesInInterval: true }).verdict.action, "explained");
  });
});

// ── the wiring ──────────────────────────────────────────────────────────────

const CODE = readFileSync(new URL("./index.ts", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, " ")
  .split(/\r?\n/)
  .map((l) => l.replace(/(^|[^:])\/\/.*$/, "$1"))
  .join("\n");
const TICK = (() => {
  const at = CODE.indexOf("  async function tick(");
  assert.ok(at > 0);
  return CODE.slice(at, CODE.indexOf("\n  }\n", at));
})();

describe("index.ts", () => {
  it("looks before anything asks for the rail, and tells it what the book holds before a zero can be written", () => {
    const order = [
      "await observeRailAccount();",
      "await keepRealBooks();",
      "const paper = paperActive();",
      "readAccountBalances(client, grant.smartAccount)",
      "railAccount.sawBook(",
      "reconcileFlowsOrRetry(",
    ].map((s) => TICK.indexOf(s));
    assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1]!)), `out of order: ${order.join(" < ")}`);
    const saw = TICK.slice(TICK.lastIndexOf("if (!paper) {", order[4]!), TICK.indexOf("\n    }\n", order[4]!));
    for (const part of ["balances.vaultUsdg >= SMALLEST_HOLDING_USDG", "classCashUsdg >= SMALLEST_HOLDING_USDG", "positions.length", "missingPrice.length", "unpricedByDesign.length", "unreadHeld.length", "balances.cashUsdg"]) {
      assert.ok(saw.includes(part), `${part} counts as held`);
    }
    assert.ok(TICK.lastIndexOf("if (unreadBook.length) {", order[4]!) > 0, "a book that did not read has returned by then");
  });

  it("the rail reads both answers from it, and no one writes the reconciler's figure for it", () => {
    assert.match(CODE, /cashUsdg: railAccount\.cashUsdg\(lastCashUsdg\),\s*holdsAssets: railAccount\.holdsAssets\(\),/);
    const at = CODE.indexOf("const observeRailAccount = async");
    const look = CODE.slice(at, CODE.indexOf("\n  };\n", at));
    assert.doesNotMatch(look, /lastCashUsdg\s*[-+]?=[^=]/);
    assert.match(look, /hasOpenBasis\(agentId, "live"\)/, "a lookup that throws, never basisSymbols, which answers a failed query with an empty list");
    assert.match(look, /if \(rows === null\) throw/);
    assert.match(look, /if \(unread\.includes\("vault"\)\) throw/);
    assert.match(look, /for \(const vault of custodyAddressesOf\(grant\)\) \{\s*if \(\(await balanceOf\(CASH\.USDG, vault\)\) >= SMALLEST_HOLDING_USDG\) return true;/, "change in a coin vault is cash too");
    assert.match(look, /railAccount\.observe\(grant\.smartAccount, lastCashUsdg,/);
  });

  it("only a real row counts as the agent's own doing", () => {
    assert.equal(CODE.split("ledgerWrites += 1").length - 1, 1);
    assert.match(CODE, /if \(moneyMoving && row\.status !== "paper"\) ledgerWrites \+= 1;/);
  });
});
