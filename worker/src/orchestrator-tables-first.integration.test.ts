/**
 * AN OWNER'S STOP DOES NOT WAIT FOR THE DATABASE TO BE MADE READY. A new
 * version builds indexes over millions of rows, which takes minutes. The real
 * loop, over the file-backed grant store; the workers are fakes, and the shared
 * database answers everything but one index.
 */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { it } from "node:test";
import type { StoredGrant } from "../../packages/core/src/index";
import type { TenantLease } from "./tenant-lease";
import { wrapSqlite } from "./db";

const fleet = realpathSync(mkdtempSync(path.join(os.tmpdir(), "merrymen-tables-")));
for (const key of Object.keys(process.env)) if (/^(RAILWAY_|MERRYMEN_)/.test(key) || key === "DATABASE_URL") delete process.env[key];
Object.assign(process.env, { MERRYMEN_HOME: fleet, MERRYMEN_HOSTED: "1", MERRYMEN_STORE_DEK: Buffer.alloc(32, 41).toString("base64") });
const o = await import("./orchestrator");
const { getGrantStore } = await import("./grant-store");

const address = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as `0x${string}`;
const lease = (tenant: `0x${string}`): TenantLease => ({ tenant, backend: "none", healthy: () => true, async release() {} });
const at = Math.floor(Date.now() / 1000);
const grant = (n: number) => ({
  smartAccount: address(n + 0x1000), owner: address(0xe91), sessionKeyAddress: address(0xe92), serialized: "fixture", chainId: 4663,
  grantedAt: at - 60, expiresAt: at + 86_400, caps: { perTradeUsdg: 10, dailyUsdg: 50, maxDrawdownPct: 20, expiryDays: 7 },
  grantFeatures: ["tradeable-v2"], grantTokens: [], demoSessionPrivateKey: `0x${"ab".repeat(32)}`,
}) as unknown as StoredGrant;
class FakeProc extends EventEmitter {
  readonly pid = 91_000; readonly stdout = null; readonly stderr = null; readonly signals: string[] = [];
  kill(signal?: NodeJS.Signals | number): boolean { this.signals.push(String(signal)); setImmediate(() => this.emit("exit", 0, null)); return true; }
}

it("while an index is built nobody starts, a stop is heard, and twenty minutes of it are no reason to start again", async (t) => {
  const said: string[] = [], exits: unknown[] = [], spawned: string[] = [], raw = new DatabaseSync(":memory:"), real = wrapSqlite(raw);
  t.mock.method(console, "log", (...a: unknown[]) => { said.push(a.map(String).join(" ")); });
  t.mock.method(process, "exit", ((code: unknown) => { exits.push(code); }) as never);
  t.mock.method(globalThis, "fetch", async () => { throw new Error("nobody is asked here"); });
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: Date.now() });
  /** `seconds` of the loop's time at most, and of ours what files and the database need between two of its clocks. */
  const until = async (seconds: number, seen: () => boolean) => {
    for (let s = 0; s < seconds && !seen(); s += 5) { t.mock.timers.tick(5_000); for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); }
    return seen();
  };
  let building = false, built!: () => void;
  const ready = new Promise<void>((r) => { built = r; });
  o.setLiveMirrorStoreForTest({ dek: null, dialect: "sqlite", shared: { prepare: (sql) => real.prepare(sql), tx: (fn) => real.tx(fn), exec: async (sql) => {
    if (sql.includes("events_agent_normalized")) { building = true; await ready; }
    return real.exec(sql);
  } } });
  o.setKillConfirmForTest(async () => {});
  o.setLeaseAcquireForTest(async (tenant) => lease(tenant));
  o.setSpawnForTest((_cmd, _args, options) => {
    spawned.push(path.basename(String(options.env?.MERRYMEN_HOME)));
    void o.drainFleetForTest("SIGTERM", { exit: () => {} }); // what follows a start is not this test's
    return new FakeProc() as unknown as ChildProcess;
  });

  const [runs, waits, leaves] = [address(0xa01), address(0xa02), address(0xa03)], proc = new FakeProc();
  for (const n of [0xa01, 0xa02, 0xa03]) await getGrantStore("spot").put(address(n), grant(n));
  mkdirSync(o.childHome(runs), { recursive: true });
  o.adoptChildForTest(runs, address(0x1a01), proc as unknown as ChildProcess, lease(runs));
  const loop = o.runOrchestrator();
  try {
    assert.ok(await until(60, () => building), "the tables are asked for");
    for (const tenant of [runs, leaves]) await getGrantStore("spot").remove(tenant);
    assert.ok(await until(120, () => proc.signals.length > 0), "the owner's stop is heard");
    assert.equal(proc.signals[0], "SIGTERM");
    assert.equal(await until(1_200, () => exits.length + spawned.length > 0), false, "nobody is started, and the process does not end");
    assert.equal(said.filter((l) => l.includes("the database is being given what this version needs")).length, 1);
    built();
    assert.ok(await until(120, () => spawned.length > 0), "then they start");
    assert.deepEqual(spawned, [waits], "but not the one who left");
    assert.equal(said.filter((l) => l.includes("the database has what this version needs, after 1")).length, 1, said.join("\n"));
  } finally {
    built(); o.setLiveMirrorStoreForTest(null);
    await until(600, () => false); await loop;
    t.mock.timers.reset(); raw.close(); rmSync(fleet, { recursive: true, force: true });
  }
});
