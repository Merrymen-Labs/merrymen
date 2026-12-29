/**
 * AUTOMATIC TRADING ON SOLANA: what a drawing may stand on.
 *
 * terminal/SolanaScreen.test.ts walks the page. This holds the one save a new
 * drawing calls, and that a saved strategy is not called a running one.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import React, { act } from "react";
import type { SolanaBinding, SolanaStrategy } from "@/lib/solana-binding-store";
import { RequestError } from "@/terminal/request-json";
import { deferred, testDom } from "@/terminal/test-dom";
import { useSolanaAutomation, type SolanaAutomationState } from "./useSolanaAutomation";

let ui: ReturnType<typeof testDom>, now: SolanaAutomationState, sent: Array<{ path: string; body: unknown }>, answer: () => Promise<unknown>;
const saved: SolanaStrategy = { enabled: true, targetSolBps: 6000, rebalanceBps: 250, tradeUsdgRaw: "5000000", intervalSeconds: 300 };
function Bare({ strategy = saved, workerOnline = true }: { strategy?: SolanaStrategy; workerOnline?: boolean }) {
  now = useSolanaAutomation({ binding: { revision: 7, strategy } as unknown as SolanaBinding, workerOnline, refresh: async () => undefined,
    api: async <T,>(path: string, body?: unknown) => { sent.push({ path, body }); return await answer() as T; } });
  return null;
}
const settle = () => act(async () => { for (let i = 0; i < 8; i++) await new Promise((resolve) => setImmediate(resolve)); });
const press = async (work: () => void) => { await act(async () => { work(); }); await settle(); };
beforeEach(() => { ui = testDom(); sent = []; answer = async () => ({}); });
afterEach(async () => { await ui.close(); });

test("two presses on Save send one save, of what is typed, against the settings it was read with", async () => {
  await ui.render(React.createElement(Bare));
  await press(() => { now.setTarget("40"); });
  const slow = deferred<unknown>();
  answer = () => slow.promise;
  await press(() => { now.save(); now.save(); });
  assert.deepEqual(sent, [{ path: "strategy", body: { strategy: { ...saved, targetSolBps: 4000 }, revision: 7 } }]);
  assert.equal(now.busy, true);
  slow.resolve({}); await settle();
  assert.equal(now.busy, false);
});

test("asked to wait is a wait, and anything else is a failure", async () => {
  await ui.render(React.createElement(Bare));
  answer = async () => { throw new RequestError("Wait a minute.", 429); };
  await press(() => now.save());
  assert.deepEqual([now.notice, now.error], ["Wait a minute.", ""]);
  answer = async () => { throw new RequestError("The settings changed.", 409); };
  await press(() => now.save());
  assert.deepEqual([now.notice, now.error], ["", "The settings changed."]);
});

test("a strategy that is on says so only while its worker answers", async () => {
  await ui.render(React.createElement(Bare));
  assert.match(now.state, /^Solana worker connected\./);
  await ui.render(React.createElement(Bare, { workerOnline: false }));
  assert.match(now.state, /^Waiting for Solana worker\. Your strategy is saved/);
  await ui.render(React.createElement(Bare, { strategy: { ...saved, enabled: false } }));
  assert.equal(now.state, "Autonomous trading is disabled.");
});
