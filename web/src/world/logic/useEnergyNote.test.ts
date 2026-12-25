/**
 * The note about the agent's energy: the one word a new drawing goes by is the
 * branch the old one takes, and copying the address says what happened. What it
 * may say is held in terminal/energy-banner.test.ts.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createElement } from "react";
import type { EnergyStatus } from "@merrymen/core";
import { EnergyNote } from "@/terminal/EnergyNote";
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

let ui: ReturnType<typeof testDom>;
beforeEach(() => { ui = testDom(); });
afterEach(async () => { await ui.close(); });

async function draw(e: EnergyStatus | null, chainId = 4663, account: string | null = ACCOUNT) {
  const seen: { api: ReturnType<typeof useEnergyNote> | null } = { api: null };
  const view = energyView(e, NOW), remedies = energyRemedies(e, chainId);
  function Probe() { seen.api = useEnergyNote({ view, remedies, account }); return null; }
  await ui.remount(createElement("div", null, createElement(Probe),
    createElement(EnergyNote, { view, remedies, account, estimateUsdg: null, liveHeld: false, onDeposit() {}, onAsk() {}, onResign() {} })));
  return { api: seen.api!, said: ui.container.textContent ?? "" };
}
const copyTo = (writeText?: (v: string) => Promise<void>) => Object.defineProperty(navigator, "clipboard", { configurable: true, value: writeText ? { writeText } : undefined });

describe("the note about energy", () => {
  it("one word for each of the old drawing's branches", async () => {
    for (const [e, phase, words] of [
      [null, "none", /^$/],
      [report({ level: "full" }), "none", /^$/],
      [report({ resetsAt: NOW }), "none", /^$/],
      [report({ level: "unread", agentTokens: null, holderTokens: null }), "unread", /^I couldn't read the \$MERRYMEN balances yet/],
      [report(), "low", /^Low energy/],
      [report({ spent: true }), "spent", /^Energy spent for today/],
      [report({ level: "unread", agentTokens: null, holderTokens: null, spent: true }), "spent", /^Energy spent for today.*I couldn't read the \$MERRYMEN balances/s],
    ] as const) {
      const { api, said } = await draw(e);
      assert.equal(api.phase, phase);
      assert.match(said, words);
    }
  });

  it("the address is there only where what is sent to it would count", async () => {
    const spent = report({ spent: true });
    for (const [e, chainId, account, route, shown] of [
      [spent, 4663, ACCOUNT, "send", true],
      [spent, 4663, null, "own-wallet", false],
      [report({ spent: true, buy: "not-mainnet" }), 46630, ACCOUNT, "not-mainnet", false],
      [spent, 46630, ACCOUNT, "own-wallet", false],
    ] as const) {
      const { api, said } = await draw(e, chainId, account);
      assert.equal(api.route, route);
      assert.equal(said.includes(ACCOUNT), shown);
    }
  });

  it("copies the whole address, and says so only when it did", async () => {
    const copied: string[] = [];
    copyTo(async (v) => { copied.push(v); });
    await draw(report({ spent: true }));
    await ui.click("Copy address");
    assert.deepEqual(copied, [ACCOUNT]);
    assert.ok(ui.container.textContent!.includes("Address copied"));
    copyTo();
    await draw(report({ spent: true }));
    await ui.click("Copy address");
    assert.ok(ui.container.textContent!.includes("Could not copy. Select the address above to copy it."));
    assert.ok(!ui.container.textContent!.includes("Address copied"));
  });
});
