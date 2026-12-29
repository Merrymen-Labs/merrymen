/**
 * WHAT THE AGENT LAST SAID OF ITSELF, AND WHETHER IT HAS STOPPED SAYING IT,
 * asked of the real GET.
 *
 * A stopped worker leaves the last thing it said behind, so an agent that had
 * been silent for a day went on wearing LIVE. The server decides, by its own
 * clock and the owner's own rhythm, and what it judges is the beat of THIS
 * agent, from whichever place this kind of server is told it.
 */
import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, mock, test } from "node:test";
import { ACCOUNT_A, ACCOUNT_B, insertAgent, openTestInstall, OWNER_A, OWNER_B, type TestInstall } from "@/lib/route-testing";
import { getSettingsStore } from "../../../../../worker/src/settings-store";
import type { AgentStatus } from "./route";

let it: TestInstall;
let GET: (req: Request) => Promise<Response>;
const START = Date.parse("2026-12-25T08:00:00Z"), NOW = START / 1000;

before(async () => {
  mock.method(globalThis, "fetch", async () => new Response("no", { status: 429 }));
  it = await openTestInstall();
  ({ GET } = await import("./route"));
  insertAgent(it.ledger, ACCOUNT_A, { beat_at: NOW - 30, mode: "paper", live_blocker: "no-gas" });
  insertAgent(it.ledger, ACCOUNT_B, { beat_at: null, mode: "live" });
});
after(() => { it.close(); mock.restoreAll(); });
beforeEach((t) => {
  it.hosted(true);
  // The server's clock, in the test's hand.
  (t as { mock: typeof mock }).mock.timers.enable({ apis: ["Date"], now: START });
});

async function ask(as: `0x${string}` | null = OWNER_A): Promise<AgentStatus> {
  const res = await GET(it.request("/api/grants", as));
  assert.equal(res.status, 200);
  return (await res.json()) as AgentStatus;
}

test("what keeps an agent from trading with real money is told as the agent itself said it, and nothing when it said nothing", async () => {
  assert.equal((await ask()).liveBlocker, "no-gas");
  it.ledger.prepare("UPDATE agents SET live_blocker = NULL WHERE smart_account = ?").run(ACCOUNT_A);
  assert.equal((await ask()).liveBlocker, null);
});

test("the server's own clock says when an agent has stopped, and the last sign of it stays what it was", async (t) => {
  const running = await ask();
  assert.deepEqual([running.workerStale, running.workerAliveAt], [false, NOW - 30]);
  t.mock.timers.tick(30 * 60_000);
  const silent = await ask();
  assert.deepEqual([silent.workerStale, silent.workerAliveAt, silent.mode], [true, NOW - 30, "paper"]);
});

test("an agent that looks only once an hour has not stopped after half of one", async (t) => {
  await getSettingsStore("spot").put(OWNER_A, { tickSeconds: 3_600 });
  t.mock.timers.tick(30 * 60_000);
  assert.equal((await ask()).workerStale, false);
  await getSettingsStore("spot").put(OWNER_A, {});
});

test("one that was never heard from has not stopped: it is still to begin", async () => {
  const { workerStale, workerAliveAt, heartbeatUnread } = await ask(OWNER_B);
  assert.deepEqual([workerStale, workerAliveAt, heartbeatUnread], [null, null, undefined]);
});

test("with many owners on one server a file beside it is nobody's sign of life; on one's own machine it is the freshest", async (t) => {
  t.mock.timers.tick(30 * 60_000);
  const file = path.join(it.home, "heartbeat.json");
  writeFileSync(file, JSON.stringify({ at: NOW + 30 * 60 - 5, mode: "live", sponsorGas: true }));
  try {
    const hosted = await ask();
    assert.deepEqual([hosted.workerStale, hosted.mode], [true, "paper"], "the beat of this owner's agent is the one that is judged");
    it.hosted(false);
    const own = await ask(null);
    assert.deepEqual([own.workerStale, own.mode, own.workerAliveAt], [false, "live", NOW + 30 * 60 - 5]);
  } finally {
    rmSync(file);
  }
});

test("a beat nobody could read is said to be unread, not that the agent never began", async () => {
  it.ledger.exec("ALTER TABLE agents RENAME COLUMN beat_at TO beat_was");
  try {
    const { workerStale, workerAliveAt, heartbeatUnread } = await ask();
    assert.deepEqual([workerStale, workerAliveAt, heartbeatUnread], [null, null, true]);
  } finally {
    it.ledger.exec("ALTER TABLE agents RENAME COLUMN beat_was TO beat_at");
  }
});
