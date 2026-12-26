/**
 * WHAT IS WRONG IS WRITTEN WITH EVERY BEAT (orchestrator.ts fleetWrongNow):
 * who should run and does not, whatever the reason, and what the agents that
 * do run have met outside.
 *
 * Driven through the real reconcile(), watchdog and beat over the file-backed
 * grant store and an in-memory heartbeat table. The workers that run are
 * fakes; the two that do not are listed with a good permission and never get
 * a process, for a reason this list does not have to know.
 */
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, it } from "node:test";
import type { ChildProcess } from "node:child_process";
import { privateKeyToAccount } from "viem/accounts";
import type { StoredGrant } from "../../packages/core/src/index";
import type { TenantLease } from "./tenant-lease";

const fleet = realpathSync(mkdtempSync(path.join(os.tmpdir(), "merrymen-wrong-")));
process.env.MERRYMEN_HOME = fleet;
process.env.MERRYMEN_HOSTED = "1";
for (const key of ["DATABASE_URL", "MERRYMEN_PERSISTENT_HOME_REQUIRED", "MERRYMEN_FLEET_ROLLOUT", "MERRYMEN_ROLLOUT_NEW_TENANTS", "MERRYMEN_PERPS"]) delete process.env[key];
for (const key of Object.keys(process.env)) if (key.startsWith("RAILWAY_")) delete process.env[key];
process.env.MERRYMEN_STORE_DEK = Buffer.alloc(32, 43).toString("base64");

const {
  adoptChildForTest, besideTheLoop, childHome, fleetStepsForTest, reconcile, setDiskWatchForTest, setFleetHeartbeatDbForTest, setKillConfirmForTest, setLeaseAcquireForTest,
  setSpawnForTest, watchdog, writeOrchestratorHeartbeatForTest,
} = await import("./orchestrator");
const { getGrantStore } = await import("./grant-store");
const { readFleetHeartbeats, writeFleetHeartbeat } = await import("./fleet-heartbeat");
const { wrapSqlite } = await import("./db");
const { DiskReserve, DiskWatch } = await import("./disk-watch");

const said: string[] = [];
const realLog = console.log;
console.log = (...a: unknown[]) => { said.push(a.map(String).join(" ")); };
const raw = new DatabaseSync(":memory:"), db = wrapSqlite(raw);
setFleetHeartbeatDbForTest(db);
setKillConfirmForTest(async () => {});
const realNow = Date.now;
/** The clock only goes forward here, as the row does: an older beat never overwrites a newer one. */
let ahead = 0;
Date.now = () => realNow() + ahead;
after(() => {
  console.log = realLog;
  Date.now = realNow;
  raw.close();
  rmSync(fleet, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

const address = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as `0x${string}`;
class FakeProc extends EventEmitter {
  readonly pid = 92_000;
  kill(): boolean {
    setImmediate(() => this.emit("exit", 0, null));
    return true;
  }
}
setSpawnForTest(() => { throw Object.assign(new Error("spawn EAGAIN"), { code: "EAGAIN" }); });
const lease = (tenant: `0x${string}`): TenantLease => ({ tenant, backend: "none", healthy: () => true, async release() {} });
setLeaseAcquireForTest(async (tenant) => lease(tenant));
const nowSec = () => Math.floor(Date.now() / 1000);
const sessionKey = `0x${"ab".repeat(32)}` as const;
const accountOf = (tenant: `0x${string}`) => address(Number(BigInt(tenant)) + 0x1000);
const grant = (tenant: `0x${string}`, account = accountOf(tenant)): StoredGrant => ({
  smartAccount: account, owner: tenant, sessionKeyAddress: privateKeyToAccount(sessionKey).address, serialized: `permission-${account}`,
  chainId: 4663, grantedAt: nowSec() - 60, expiresAt: nowSec() + 86_400,
  caps: { perTradeUsdg: 10, dailyUsdg: 50, maxDrawdownPct: 20, expiryDays: 7 },
  grantFeatures: ["tradeable-v2"], grantTokens: [], demoSessionPrivateKey: sessionKey,
}) as unknown as StoredGrant;
const now = async () => (await readFleetHeartbeats(db, nowSec())).find((h) => h.role === "orchestrator")!.wrong!;
const beats = (tenant: `0x${string}`, outside?: unknown) => writeFileSync(path.join(childHome(tenant), "heartbeat.json"), JSON.stringify({ at: nowSec(), mode: "live", sponsorGas: true, ...(outside ? { outside } : {}) }));

it("A FLEET THAT CANNOT START IS HEARD OF: who is down, since when, over a restart too, and nobody's address in it", async () => {
  for (const n of [0xa1, 0xa2]) await getGrantStore("spot").put(address(n), grant(address(n)));
  // What the process before this one left: down since an hour ago.
  const before = nowSec() - 3600;
  await writeFleetHeartbeat(db, {
    role: "orchestrator", commit: null, startedAt: 1, beatAt: nowSec() - 30, halted: false, rollout: null, counts: null, lastShutdown: null,
    wrong: { list: [{ what: "agents", level: "bad", since: before, why: "down", n: 2 }], uses: {} },
  }, { create: true });

  await reconcile();
  watchdog();
  await writeOrchestratorHeartbeatForTest();
  assert.deepEqual((await now()).list, [], "a start takes a while: nobody is down yet");

  ahead += 11 * 60_000;
  watchdog();
  await writeOrchestratorHeartbeatForTest();
  assert.deepEqual((await now()).list, [{ what: "agents", level: "bad", since: before, why: "down", n: 2 }]);
  assert.equal(said.filter((l) => l.includes(`[alert] ${address(0xa1)}: its agent should be running and has not for 11 minutes (2 of 2 are down)`)).length, 1);
  assert.ok(said.some((l) => l.includes("wrong| agents down (2)")), said.join("\n"));
  assert.doesNotMatch(String((raw.prepare("SELECT wrong FROM fleet_heartbeat WHERE role = 'orchestrator'").get() as { wrong: string }).wrong), /0x/);

});

it("WHAT THE AGENTS HAVE MET OUTSIDE is one entry for all of them, and a step that hangs is said with it", async () => {
  for (const n of [0xb1, 0xb2, 0xb3]) {
    const tenant = address(n);
    mkdirSync(childHome(tenant), { recursive: true });
    await getGrantStore("spot").put(tenant, grant(tenant));
    adoptChildForTest(tenant, accountOf(tenant), new FakeProc() as unknown as ChildProcess, lease(tenant));
  }
  const at = nowSec() - 500;
  beats(address(0xb1), { wrong: [{ what: "fee-payer", why: "refused", since: at }], uses: { chain: "public", coinData: "paid" } });
  beats(address(0xb2), { wrong: [{ what: "fee-payer", why: "refused", since: at + 9 }, { what: address(0xb2), why: "https://rpc.example/key", since: at }], uses: { chain: "public" } });
  beats(address(0xb3));
  const steps = fleetStepsForTest();
  await steps.run("the running set", () => { throw new Error("no"); });
  await steps.run("the news", () => { throw new Error("no"); });
  await writeOrchestratorHeartbeatForTest();
  const w = await now();
  assert.deepEqual(w.uses, { chain: "public", coinData: "paid" });
  assert.deepEqual(w.list.filter((e) => e.what === "fee-payer"), [{ what: "fee-payer", level: "bad", since: at, why: "refused", n: 2 }]);
  assert.deepEqual(w.list.filter((e) => e.what === "step").map((e) => [e.level, e.why]), [["watch", "failed"]], "tried again on the next pass");

  ahead += 4 * 60_000;
  await steps.run("the news", () => {});
  await writeOrchestratorHeartbeatForTest();
  assert.deepEqual((await now()).list.filter((e) => e.what === "step").map((e) => [e.level, e.why]), [["bad", "failed"]], "not for four minutes: agents wait for it");
  await steps.run("the running set", () => {});
  await writeOrchestratorHeartbeatForTest();
  assert.deepEqual((await now()).list.filter((e) => e.what === "step"), []);
});

it("A DISK THAT FILLS UP IS IN THE LIST LONG BEFORE IT IS FULL, looked at beside the loop, and how much is used with every beat", async () => {
  let freeGiB = 20;
  const blocks = (gib: number) => gib * 262_144;
  setDiskWatchForTest(new DiskWatch(fleet, new DiskReserve(path.join(fleet, "ops", "kept")), (l) => said.push(l), undefined,
    () => ({ bsize: 4096, blocks: blocks(50), bfree: blocks(freeGiB), bavail: blocks(freeGiB), files: 1e6, ffree: 9e5 })));
  const beat = async () => {
    ahead += 61_000;
    besideTheLoop(() => assert.fail("no exit"));
    assert.equal(await writeOrchestratorHeartbeatForTest(), true);
    const { list, uses } = await now();
    return [list.filter((w) => w.what === "disk").map((w) => [w.level, w.why]), uses.diskUsedPct];
  };
  try {
    assert.deepEqual(await beat(), [[], 60]);
    freeGiB = 9;
    assert.deepEqual(await beat(), [[["watch", "filling"]], 82]);
    freeGiB = 0.5;
    assert.deepEqual(await beat(), [[["bad", "nearly-full"]], 99]);
    assert.ok(said.some((l) => /new buys wait in the whole fleet/.test(l)));
    freeGiB = 0.1;
    assert.deepEqual(await beat(), [[["bad", "full"]], 100]);
  } finally {
    setDiskWatchForTest(null);
  }
});

it("A BEAT THAT CANNOT BE READ IS NO REASON TO END A WORKER: its last one still stands, and grows old like any other", async () => {
  const tenant = address(0xc1), ended: string[] = [];
  mkdirSync(childHome(tenant), { recursive: true });
  const proc = Object.assign(new FakeProc(), { kill(signal: string) { ended.push(signal); return true; } });
  adoptChildForTest(tenant, accountOf(tenant), proc as unknown as ChildProcess, lease(tenant));
  ahead += 11 * 60_000;
  beats(tenant);
  watchdog();
  writeFileSync(path.join(childHome(tenant), "heartbeat.json"), "");
  ahead += 9 * 60_000;
  watchdog();
  assert.deepEqual(ended, [], "nine minutes old");
  ahead += 2 * 60_000;
  watchdog();
  assert.deepEqual(ended, ["SIGKILL"]);
});
