/**
 * THE FIRST BUY OF A NEW KEY GOES THROUGH IN ONE PASS.
 *
 * The key's permissions and a buy are too much for one operation, so the first
 * buy of every new owner was written down as a refusal and came minutes later.
 * index.ts's own refusal branch and its key install, run over stand-ins.
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { GasRefused } from "./executor";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-first-buy-"));
after(() => rmSync(HOME, { recursive: true, force: true }));
const SRC = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "index.ts"), "utf8");
function cut(start: string, end: string): string {
  const at = SRC.indexOf(start);
  assert.ok(at >= 0, `index.ts still has: ${start}`);
  assert.equal(SRC.indexOf(start, at + 1), -1, `only once: ${start}`);
  const stop = SRC.indexOf(end, at);
  assert.ok(stop > at, `and after it: ${end}`);
  return SRC.slice(at, stop + end.length);
}

writeFileSync(path.join(HOME, "lifted.mts"), `
export function lane(o) {
  const did = [];
  const { GasRefused, agentId, executor, limits } = o;
  let draining = o.draining ?? false, settledOps = o.settledOps ?? 0;
  const admission = { level: "trade" }, realMoneyAdmitted = () => true;
  const keyInstallTriedAt = new WeakMap(), KEY_INSTALL_RETRY_MS = 1_800_000, STRANDED_INTERVAL_SEC = 300;
  const addTrade = null, ethPrice8 = null, priceGas = null, usdgNum = Number, refreshBudget = null, addEvent = async () => {}, sponsorSaidNo = null;
  const installKeyRecorded = async () => { did.push("install"); return o.lands; };
  const execBackoff = { clearRule: () => did.push("holds dropped"), note: () => did.push("held") };
  const releaseBudget = () => did.push("budget released"), recordTrade = async (row) => { did.push(row.reject_rule); };
  const outside = {}, fee = { refused: null }, feeSponsor = null, tradeTarget = "", tokenLegs = () => ({}), notional = 0n, sim = {};
  const active = null, nobodyPays = null, chainForId = null; let nobodyPaysSaidAt = 0;
${cut("  async function installKeyAlone(", "\n  }\n")}
  // The buy again, from the top: the wall answers it this time, or refuses it once more.
  async function processIntentLocked(intent, equityUsdg, equityKnown, keyInstalled) {
    did.push(["again", intent, equityUsdg, equityKnown, keyInstalled]);
    if (o.refusedAgain) await refused(intent, intent.kind === "sale", keyInstalled);
  }
  async function refused(intent, home, keyInstalled = false) {
    const e = new GasRefused(o.rule ?? "enable-too-wide", "too much"), msg = "too much", equityUsdg = 7n, equityKnown = true;
${cut("      if (e instanceof GasRefused) {", "\n      }\n")}
  }
  return { did, refused };
}
`);
const { lane } = (await import(pathToFileURL(path.join(HOME, "lifted.mts")).href)) as { lane: (o: Record<string, unknown>) => any };
const LANE = { GasRefused, agentId: "a", limits: { maxOpsPerDay: 24 } };
const BUY = { kind: "swap" };

describe("a buy that does not fit beside its key", () => {
  it("installs the key alone and is judged again at once, with no refusal in the book and no hold", async () => {
    const l = lane({ ...LANE, executor: {}, lands: true });
    await l.refused(BUY, false);
    assert.deepEqual(l.did, ["budget released", "install", "holds dropped", ["again", BUY, 7n, true, true]]);
  });

  it("is never followed by a second install: refused once more, it is written down and held", async () => {
    const l = lane({ ...LANE, executor: {}, lands: true, refusedAgain: true });
    await l.refused(BUY, false);
    assert.deepEqual(l.did.filter((d: unknown) => d === "install").length, 1);
    assert.deepEqual(l.did.slice(-3), ["budget released", "enable-too-wide", "held"]);
  });

  it("an install that did not land, or whose outcome is not known, ends as before: one refusal, held", async () => {
    const l = lane({ ...LANE, executor: {}, lands: false });
    await l.refused(BUY, false);
    assert.deepEqual(l.did, ["budget released", "install", "enable-too-wide", "held"]);
  });

  it("no install without a buy to follow: not for another refusal, not on the day's last operation, not while the worker stops", async () => {
    for (const o of [{ rule: "gas-absurd" }, { settledOps: 23 }, { draining: true }]) {
      const l = lane({ ...LANE, executor: {}, lands: true, ...o });
      await l.refused(BUY, false);
      assert.deepEqual(l.did, ["budget released", o.rule ?? "enable-too-wide", "held"]);
    }
  });

  it("a sale keeps its way: written down, then the key, and sold at the next look", async () => {
    const l = lane({ ...LANE, executor: {}, lands: true });
    await l.refused({ kind: "sale" }, true);
    assert.deepEqual(l.did, ["budget released", "enable-too-wide", "held", "install", "holds dropped"]);
  });
});
