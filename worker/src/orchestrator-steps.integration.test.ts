/**
 * ONE AGENT'S FAULT IS THAT AGENT'S, AND A PASS THAT DOES NOT END STOPS NOBODY
 * FROM BEING LOOKED AFTER (orchestrator.ts itsOwnFault, besideTheLoop).
 *
 * Driven through the real reconcile() over the file-backed grant store: the
 * workers are fakes that exit on a signal, and the fault is a real one, a
 * permission that was renewed and cannot be written into the agent's home.
 */
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, beforeEach, describe, it } from "node:test";
import type { ChildProcess } from "node:child_process";
import type { StoredGrant } from "../../packages/core/src/index";
import type { TenantLease } from "./tenant-lease";

const fleet = realpathSync(mkdtempSync(path.join(os.tmpdir(), "merrymen-steps-")));
process.env.MERRYMEN_HOME = fleet;
process.env.MERRYMEN_HOSTED = "1";
for (const key of ["DATABASE_URL", "MERRYMEN_PERSISTENT_HOME_REQUIRED", "MERRYMEN_FLEET_ROLLOUT", "MERRYMEN_ROLLOUT_NEW_TENANTS", "MERRYMEN_PERPS"]) delete process.env[key];
for (const key of Object.keys(process.env)) if (key.startsWith("RAILWAY_")) delete process.env[key];
process.env.MERRYMEN_STORE_DEK = Buffer.alloc(32, 41).toString("base64");

const {
  adoptChildForTest, besideTheLoop, childHome, fleetPgWaits, fleetStepsForTest, mayRestartStuck, reconcile, resetDrainForTest,
  setKillConfirmForTest, setLeaseAcquireForTest, setSpawnForTest,
} = await import("./orchestrator");
const { getGrantStore } = await import("./grant-store");
const { shutdownReceiptDir } = await import("./fleet-drain");

const spawned: string[] = [];
setSpawnForTest((_cmd, _args, options) => {
  spawned.push(String(options.env?.MERRYMEN_HOME));
  return Object.assign(new FakeProc(), { stdout: null, stderr: null }) as unknown as ChildProcess;
});
setKillConfirmForTest(async () => {});

const said: string[] = [];
const realLog = console.log;
console.log = (...a: unknown[]) => { said.push(a.map(String).join(" ")); };
after(() => {
  console.log = realLog;
  rmSync(fleet, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

const address = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as `0x${string}`;
const nowSec = () => Math.floor(Date.now() / 1000);
class FakeProc extends EventEmitter {
  readonly pid = 91_000;
  readonly signals: string[] = [];
  kill(signal?: NodeJS.Signals | number): boolean {
    this.signals.push(String(signal ?? "SIGTERM"));
    setImmediate(() => this.emit("exit", 0, null));
    return true;
  }
}
const lease = (tenant: `0x${string}`): TenantLease => ({ tenant, backend: "none", healthy: () => true, async release() {} });
setLeaseAcquireForTest(async (tenant) => lease(tenant));
const grant = (account: `0x${string}`): StoredGrant => ({
  smartAccount: account, owner: address(0xe91), sessionKeyAddress: address(0xe92), serialized: "fixture-steps",
  chainId: 4663, grantedAt: nowSec() - 60, expiresAt: nowSec() + 86_400,
  caps: { perTradeUsdg: 10, dailyUsdg: 50, maxDrawdownPct: 20, expiryDays: 7 },
  grantFeatures: ["tradeable-v2"], grantTokens: [], demoSessionPrivateKey: `0x${"ab".repeat(32)}`,
}) as unknown as StoredGrant;
/** An agent that trades here: its permission stored (unless it was taken back), its process a fake. */
async function agent(n: number, signed = true) {
  const tenant = address(n), account = address(n + 0x1000), proc = new FakeProc();
  mkdirSync(childHome(tenant), { recursive: true });
  if (signed) await getGrantStore("spot").put(tenant, grant(account));
  adoptChildForTest(tenant, account, proc as unknown as ChildProcess, lease(tenant));
  return { tenant, account, proc, settings: path.join(childHome(tenant), "settings.json") };
}
const saying = (needle: string) => said.filter((l) => l.includes(needle));
/** What Postgres, a disk or a hung mount do to a pass: a step nobody will ever finish. */
const never = () => new Promise<void>(() => {});

beforeEach(() => { said.length = 0; spawned.length = 0; resetDrainForTest(); });

describe("a pass over the whole fleet", () => {
  it("ONE AGENT WHOSE HOME CANNOT BE WRITTEN IS SAID, AND EVERYBODY ELSE HAS THEIR TURN", async () => {
    const broken = await agent(0xa01), next = await agent(0xa02), removed = await agent(0xa03, false);
    // A file that cannot be replaced: there is a directory in its place, with something in it.
    mkdirSync(path.join(childHome(broken.tenant), "grant.json", "x"), { recursive: true });
    await reconcile();
    assert.ok(existsSync(next.settings), "the next one's settings arrive");
    assert.deepEqual(removed.proc.signals.slice(0, 1), ["SIGTERM"], "the one whose permission is gone is stopped");
    assert.deepEqual([broken.proc.signals, next.proc.signals], [[], []], "nobody else is");
    assert.equal(saying(`[alert] ${broken.tenant}: the refresh of its settings and permission failed`).length, 1, said.join("\n"));
    await reconcile();
    assert.equal(saying(`[alert] ${broken.tenant}: the refresh of its settings and permission failed`).length, 1, "and not again on every pass");
    for (const a of [broken, next]) await getGrantStore("spot").remove(a.tenant);
    await reconcile();
    assert.deepEqual([broken.proc.signals[0], next.proc.signals[0]], ["SIGTERM", "SIGTERM"], "a stop reaches the broken one like any other");
  });

  it("AN OWNER'S STOP IS CARRIED OUT BEFORE ANYTHING ELSE IS DONE WITH THE LIST", async () => {
    const removed = await agent(0xa11, false), starts = address(0xa12);
    await getGrantStore("spot").put(starts, grant(address(0xa13)));
    await reconcile();
    const stop = said.findIndex((l) => l.includes(`${removed.tenant} grant removed — standing it down`));
    assert.ok(stop >= 0 && removed.proc.signals[0] === "SIGTERM");
    assert.ok(!said.slice(0, stop).some((l) => l.includes(starts)), "nothing was said of a start before it");
    await getGrantStore("spot").remove(starts);
    await reconcile();
  });

  it("A PASS IN WHICH NOBODY MAY START still stops who is removed and carries settings", async () => {
    const runs = await agent(0xa21), removed = await agent(0xa22, false), waits = address(0xa23);
    await getGrantStore("spot").put(waits, grant(address(0xa24)));
    await reconcile(false);
    assert.ok(existsSync(runs.settings));
    assert.equal(removed.proc.signals[0], "SIGTERM");
    assert.ok(!existsSync(path.join(childHome(waits), "grant.json")), "nothing was prepared for the one that waits");
    assert.deepEqual(spawned, []);
    for (const t of [runs.tenant, waits]) await getGrantStore("spot").remove(t);
    await reconcile();
  });
});

describe("beside a pass that does not end", () => {
  const steps = fleetStepsForTest();
  const minutes = (t: import("node:test").TestContext, n: number) => t.mock.timers.setTime(Date.now() + n * 60_000);
  const note = path.join(shutdownReceiptDir(fleet), "stuck-restart.json");

  it("nothing is done while the loop moves", async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
    const a = await agent(0xb01);
    writeFileSync(path.join(childHome(a.tenant), "heartbeat.json"), JSON.stringify({ at: nowSec() - 3_600 }));
    minutes(t, 20);
    besideTheLoop(() => assert.fail("no exit"));
    assert.deepEqual(a.proc.signals, []);
    await getGrantStore("spot").remove(a.tenant);
    await reconcile();
  });

  it("AN AGENT THAT HANGS IS STARTED AGAIN, AND A FLEET HALT STOPS EVERYBODY; after ten minutes the process starts itself again, once in six hours", async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
    const hangs = await agent(0xb11), trades = await agent(0xb12);
    void steps.run("the ledger copies", never);
    minutes(t, 12);
    // The loop moved a moment ago: what is stuck is one agent, not the pass.
    steps.moved();
    writeFileSync(path.join(childHome(trades.tenant), "heartbeat.json"), JSON.stringify({ at: nowSec() }));
    besideTheLoop(() => assert.fail("no exit"));
    assert.deepEqual(hangs.proc.signals, [], "the loop itself looks after it");
    minutes(t, 2);
    writeFileSync(path.join(childHome(trades.tenant), "heartbeat.json"), JSON.stringify({ at: nowSec() }));
    besideTheLoop(() => assert.fail("no exit"));
    assert.deepEqual(hangs.proc.signals, ["SIGKILL"]);
    assert.deepEqual(trades.proc.signals, []);

    writeFileSync(path.join(fleet, "FLEET_HALT"), "");
    besideTheLoop(() => assert.fail("no exit"));
    assert.equal(trades.proc.signals[0], "SIGTERM");
    rmSync(path.join(fleet, "FLEET_HALT"));

    minutes(t, 9);
    assert.equal(existsSync(note), false);
    const exits: number[] = [];
    besideTheLoop((code) => exits.push(code));
    besideTheLoop((code) => exits.push(code));
    assert.equal(saying("nothing has moved for 11 minutes; the fleet is called home").length, 1, said.join("\n"));
    assert.equal(JSON.parse(readFileSync(note, "utf8")).at, Date.now());
    for (let i = 0; i < 2_000 && exits.length === 0; i++) await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(exits, [70], "as failed: the platform starts nothing again that ended well");
  });

  it("the note lasts six hours, and one that cannot be read or written is a no", () => {
    const dir = path.join(fleet, "notes"), at = 1_800_000_000_000, h = 3_600_000;
    assert.equal(mayRestartStuck(dir, at), true);
    assert.equal(mayRestartStuck(dir, at + 6 * h - 1), false);
    assert.equal(mayRestartStuck(dir, at - h), false, "a clock that was set back");
    assert.equal(mayRestartStuck(dir, at + 6 * h), true);
    assert.equal(mayRestartStuck(dir, at + 7 * h), false, "counted from the last one");
    writeFileSync(path.join(dir, "stuck-restart.json"), "{");
    assert.equal(mayRestartStuck(dir, at + 100 * h), false);
    writeFileSync(path.join(fleet, "a-file"), "");
    assert.equal(mayRestartStuck(path.join(fleet, "a-file"), at), false);
  });

  it("A REPAIR AN OPERATOR ASKED FOR IS NEVER CUT OFF, only said", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 24 * 3_600_000 });
    void steps.run("the repairs asked for", never);
    minutes(t, 30);
    besideTheLoop(() => assert.fail("no exit"));
    assert.equal(saying("the repairs asked for: nothing has moved for 30 minutes; it is left to finish").length, 1, said.join("\n"));
  });
});

describe("how long this process waits for Postgres", () => {
  it("90 seconds a statement unless a setting says otherwise; one that makes no sense is said and is the default", () => {
    const of = (v?: string) => fleetPgWaits(v === undefined ? {} : { MERRYMEN_PG_STATEMENT_MS: v });
    assert.deepEqual(of(), { statementMs: 90_000, quietMs: 10_000 });
    assert.deepEqual(of("600000"), { statementMs: 600_000, quietMs: 10_000 });
    assert.deepEqual(of("0"), { statementMs: null, quietMs: null });
    assert.equal(saying("MERRYMEN_PG_STATEMENT_MS").length, 0);
    for (const bad of ["5", "1.5", "-1", "9999999", "a minute"]) assert.deepEqual(of(bad), { statementMs: 90_000, quietMs: 10_000 }, bad);
    assert.equal(saying("MERRYMEN_PG_STATEMENT_MS is not 0").length, 5);
  });
});
