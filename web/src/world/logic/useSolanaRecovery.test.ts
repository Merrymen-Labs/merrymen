/**
 * THE OWNER KEY'S OFFLINE COPY: one press, only when it was understood.
 *
 * terminal/SolanaScreen.test.ts holds who is offered the card, which command it
 * names and which vault programs are trusted. This holds the press itself, which
 * a new drawing calls: it asks nothing of Privy before the owner ticked the box.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import React, { act } from "react";
import { testDom } from "@/terminal/test-dom";
import { useSolanaRecovery, type SolanaRecoveryState } from "./useSolanaRecovery";

let ui: ReturnType<typeof testDom>, now: SolanaRecoveryState, opened: number, closes: Array<{ resolve: () => void; reject: (error: Error) => void }>;
const exportKey = () => { opened++; return new Promise<void>((resolve, reject) => { closes.push({ resolve, reject }); }); };
function Bare() { now = useSolanaRecovery({ programId: "a-program-no-release-lists", exportKey }); return null; }
const press = (work: () => void) => act(async () => { work(); await new Promise((resolve) => setImmediate(resolve)); });
beforeEach(async () => { ui = testDom(); opened = 0; closes = []; await ui.remount(React.createElement(Bare)); });
afterEach(async () => { await ui.close(); });

test("Privy's window opens only once the owner understood, and once at a time", async () => {
  assert.equal(now.cannotExport, true);
  await press(() => now.open());
  assert.equal(opened, 0, "not ticked: nothing is asked for");
  await press(() => now.setUnderstood(true));
  assert.equal(now.cannotExport, false);
  await press(() => { now.open(); now.open(); });
  assert.equal(opened, 1, "a second press while the window is open does nothing");
  assert.equal(now.cannotExport, true);
  await press(() => closes[0]!.resolve());
  assert.deepEqual([now.closed, now.understood, now.busy], [true, false, false], "closed, and the box is empty again");
});

test("a window that did not open says so, and nothing was exported", async () => {
  await press(() => now.setUnderstood(true));
  await press(() => now.open());
  await press(() => closes[0]!.reject(new Error("no")));
  assert.match(now.error, /^Privy did not open the key export\./);
  assert.deepEqual([now.closed, now.busy, now.sha], [false, false, null], "no program of ours: the plan, never the signing command");
});
