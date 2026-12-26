/**
 * What the page about energy goes by: the one word for how things stand, which way there is to send $MERRYMEN, and copying
 * the address says what happened. What stands on the pages is held in places/home/energy.test.ts, places/money/token.test.ts
 * and places/outside/fund.test.ts.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement } from "react";
import type { EnergyStatus } from "@merrymen/core";
import { energyRemedies, energyView } from "@/terminal/energy-view";
import { testDom } from "@/terminal/test-dom";
import { useEnergyNote } from "./useEnergyNote";

const ACCOUNT = "0x1234567890abcdef1234567890abcdef12345678";
const NOW = 1_790_500_000;
const report = (over: Partial<EnergyStatus> = {}): EnergyStatus => ({
  v: 1, gated: true, mode: "enforce", level: "low", agentTokens: 2_000, holderTokens: 10_345, needTokens: 100_000, day: "2026-09-27",
  resetsAt: NOW + 3_600, reviews: { used: 2, allowed: 3 }, entries: { used: 1, allowed: 2 }, spent: false, buy: "ready", estimateUsdg: 37,
  at: NOW - 60, ...over,
});
const UNREAD = { level: "unread", agentTokens: null, holderTokens: null } as const;

let ui: ReturnType<typeof testDom>;
beforeEach(() => { ui = testDom(); });
afterEach(async () => { await ui.close(); });

/** What the hook says now; it is asked again each time. */
async function ask(e: EnergyStatus | null, chainId = 4663, account: string | null = ACCOUNT) {
  const seen: { api: ReturnType<typeof useEnergyNote> | null } = { api: null }, view = energyView(e, NOW), remedies = energyRemedies(e, chainId);
  function Probe() { seen.api = useEnergyNote({ view, remedies, account }); return null; }
  await ui.remount(createElement(Probe));
  return () => seen.api!;
}
const copyTo = (writeText?: (v: string) => Promise<void>) => Object.defineProperty(navigator, "clipboard", { configurable: true, value: writeText ? { writeText } : undefined });

describe("the note about energy", () => {
  it("one word for how things stand; used up goes before not read", async () => {
    for (const [e, phase] of [
      [null, "none"], [report({ level: "full" }), "none"], [report({ resetsAt: NOW }), "none"], [report({ gated: false, mode: "observe" }), "none"],
      [report(UNREAD), "unread"], [report(), "low"], [report({ spent: true }), "spent"], [report({ ...UNREAD, spent: true }), "spent"],
    ] as const) assert.equal((await ask(e))().phase, phase, JSON.stringify(e));
  });

  it("the address may be shown only where what is sent to it would count", async () => {
    const spent = report({ spent: true });
    for (const [e, chainId, account, route] of [
      [spent, 4663, ACCOUNT, "send"], [spent, 4663, null, "own-wallet"], [report({ spent: true, buy: "not-mainnet" }), 46630, ACCOUNT, "not-mainnet"], [spent, 46630, ACCOUNT, "own-wallet"],
    ] as const) assert.equal((await ask(e, chainId, account))().route, route);
  });

  it("counts what was used of what is allowed, nought as nought, and nothing against an allowance nobody could read", async () => {
    assert.deepEqual((await ask(report({ reviews: { used: 0, allowed: 3 } })))().used, ["0 of 3 AI reviews", "1 of 2 new trades"]);
    const unread = (await ask(report({ reviews: null, entries: { used: 1, allowed: null } })))();
    assert.deepEqual(unread.bars, []); assert.ok(!unread.used.some((u) => /review/.test(u!)));
  });

  it("copies the whole address, and says so only when it did", async () => {
    const copied: string[] = [];
    copyTo(async (v) => { copied.push(v); });
    let now = await ask(report({ spent: true })); assert.equal(now().copy, "idle");
    await act(async () => { await now().copyAddress(); }); assert.deepEqual(copied, [ACCOUNT]); assert.equal(now().copy, "copied");
    copyTo();
    now = await ask(report({ spent: true })); await act(async () => { await now().copyAddress(); }); assert.equal(now().copy, "error");
  });
});
