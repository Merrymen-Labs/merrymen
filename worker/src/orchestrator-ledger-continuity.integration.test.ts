/** Cold starts and every live copy preserve the original shared accounting witnesses. */
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, it } from "node:test";
import type { ChildProcess } from "node:child_process";
import type { StoredGrant } from "../../packages/core/src/index";
import { wrapSqlite, type Db } from "./db";
import { applyLedgerSchema } from "./store";
import { MIRROR_STATE_DDL } from "./ledger-mirror";
import type { TenantLease } from "./tenant-lease";
import { ensurePersonalMemorySchema, publishPersonalMemory, recordPersonalMemoryForget, restorePersonalMemory } from "./personal-memory-ferry";
import { readFleetRecoveryView, recordFleetRecoveryHold } from "./fleet-recovery";
import { recoveryCommandRefused, RECOVERY_COMMAND_BARRIER_FILE } from "./recovery-command-barrier";
import { commandDir, markRunning, runTickCommand, writeCommand } from "./command-files";

const fleet = realpathSync(mkdtempSync(path.join(os.tmpdir(), "merrymen-live-continuity-")));
process.env.MERRYMEN_HOME = fleet;
process.env.MERRYMEN_HOSTED = "1";
delete process.env.DATABASE_URL;
const {
  adoptChildForTest, childHome, hasLeaseForTest, isRetiringExpiredForTest, mirrorRunningLedgerForTest, mirrorLedgersForTest, reconcile,
  setLiveMirrorStoreForTest, setPaperRestoreForTest, setRetirementMemoryStoreForTest, setSpawnForTest, setPersistentHomeVerifierForTest,
} = await import("./orchestrator");
const { getGrantStore } = await import("./grant-store");
const raw = new DatabaseSync(":memory:"), shared = wrapSqlite(raw), dek = Buffer.alloc(32, 75);
await applyLedgerSchema(shared);
await shared.exec(MIRROR_STATE_DDL);
const address = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as `0x${string}`;
class FakeProc extends EventEmitter {
  readonly stdout = null; readonly stderr = null; readonly signals: string[] = [];
  constructor(readonly pid: number) { super(); }
  kill(signal?: NodeJS.Signals | number) { this.signals.push(String(signal)); return true; }
  exit() { this.emit("exit", 0, "SIGTERM"); }
}
const spawned: FakeProc[] = [];
setSpawnForTest(() => {
  const proc = new FakeProc(77_000 + spawned.length); spawned.push(proc);
  return proc as unknown as ChildProcess;
});
const handles: DatabaseSync[] = [];
after(() => {
  setPaperRestoreForTest(null); setRetirementMemoryStoreForTest(null); setLiveMirrorStoreForTest(null);
  for (const handle of handles) handle.close();
  raw.close(); rmSync(fleet, { recursive: true, force: true });
});
function lease(tenant: `0x${string}`, releases: { n: number }): TenantLease {
  return { tenant, backend: "postgres", healthy: () => true, async release() { releases.n++; } };
}
async function agent(db: Db, tenant: string, account: string) {
  await db.prepare(`INSERT INTO agents (smart_account,owner_address,session_key_address,chain_id,caps,granted_at,expires_at,status,hwm_usdg,mode)
    VALUES (?,?,?,4663,'{}',1,9999999999,'armed',120,'live')`).run(account, tenant, address(0xc92));
}
async function book(tenant: string, account: string, id = 1) {
  const home = childHome(tenant); mkdirSync(home, { recursive: true });
  const localRaw = new DatabaseSync(path.join(home, "merrymen.db")); handles.push(localRaw);
  const local = wrapSqlite(localRaw); await applyLedgerSchema(local); await agent(local, tenant, account);
  await local.prepare(`INSERT INTO trades(id,agent_id,kind,target,amount_usdg,status,created_at)
    VALUES (?,?,'swap','fixture',1,'rejected',?)`).run(id, account, id === 100 ? 100 : 200);
  return { localRaw, local, home };
}
async function protectedShared(tenant: string, account: string) {
  await agent(shared, tenant, account);
  await shared.prepare(`INSERT INTO positions(agent_id,symbol,token,raw_balance,ui_multiplier,price_usd,value_usdg,updated_at)
    VALUES (?,'COIN',?,'10','1',1,10,100)`).run(account, tenant);
  await shared.prepare(`INSERT INTO cost_basis(agent_id,mode,symbol,qty_raw,cost_usdg,updated_at)
    VALUES (?,'live','COIN','10','20',100)`).run(account);
  await shared.prepare(`INSERT INTO mirror_state(tenant,table_name,last_id,last_stamp,updated_at)
    VALUES (?,'trades',100,100,100)`).run(tenant);
}
async function assertProtected(tenant: string, account: string, cursor = 100) {
  assert.equal((await shared.prepare("SELECT raw_balance FROM positions WHERE agent_id=?").get(account) as {raw_balance: string}).raw_balance, "10");
  assert.equal((await shared.prepare("SELECT cost_usdg FROM cost_basis WHERE agent_id=?").get(account) as {cost_usdg: string}).cost_usdg, "20");
  assert.equal(Number((await shared.prepare("SELECT last_id FROM mirror_state WHERE tenant=? AND table_name='trades'").get(tenant) as {last_id: number}).last_id), cursor);
}
const grant = (account: `0x${string}`) => ({
  smartAccount: account, owner: address(0xc91), sessionKeyAddress: address(0xc92), serialized: "fixture-live-continuity",
  chainId: 4663, grantedAt: 1, expiresAt: Math.floor(Date.now()/1000)+86400,
  caps: {perTradeUsdg:10,dailyUsdg:50,maxDrawdownPct:20,expiryDays:7},
  grantFeatures: ["tradeable-v2"], grantTokens: [], demoSessionPrivateKey: `0x${"ab".repeat(32)}`,
}) as unknown as StoredGrant;

async function seedDm(tenant: string, local: DatabaseSync, home: string) {
  mkdirSync(path.join(home,"soul"),{recursive:true}); writeFileSync(path.join(home,"soul","OWNER.md"),"preserved owner notes");
  local.exec("CREATE TABLE IF NOT EXISTS chat_turns (id INTEGER PRIMARY KEY AUTOINCREMENT,chat_id INTEGER NOT NULL,role TEXT NOT NULL,content TEXT NOT NULL,memory_ids TEXT,at INTEGER NOT NULL)");
  for (const chat of [42,43]) local.prepare("INSERT INTO chat_turns(chat_id,role,content,at) VALUES (?,'user',?,100)").run(chat,`protected transcript ${chat}`);
  await ensurePersonalMemorySchema(shared,"sqlite");
  assert.equal(await publishPersonalMemory({tenant,home,shared,dek,seen:new Map(),log:()=>{}}),"published");
}
async function restoredChats(tenant: string) {
  const destination=mkdtempSync(path.join(fleet,"dm-restore-"));
  assert.equal(await restorePersonalMemory({tenant,home:destination,shared,dek,log:()=>{}}),"restored");
  const copy=new DatabaseSync(path.join(destination,"merrymen.db"));
  try { return copy.prepare("SELECT chat_id,content FROM chat_turns ORDER BY chat_id").all() as Array<{chat_id:number;content:string}>; }
  finally {copy.close();}
}

/** Everything the supervisor says while `fn` runs. */
async function said(fn: () => Promise<void>): Promise<string> {
  const lines: string[] = [], real = console.log;
  console.log = (...args: unknown[]) => { lines.push(args.join(" ")); };
  try { await fn(); } finally { console.log = real; }
  return lines.join("\n");
}
const copied=async(table: string,account: string)=>Number((await shared.prepare(`SELECT count(*) AS n FROM ${table} WHERE agent_id=?`).get(account) as {n:number}).n);

it("two queued ordinary live passes refuse a rebuilt source before either cursor or protected snapshot changes", async () => {
  const tenant = address(0xc11), account = address(0xc12), proc = new FakeProc(76_001), releases = {n:0};
  await protectedShared(tenant, account); await book(tenant, account);
  adoptChildForTest(tenant, account, proc, lease(tenant, releases));
  const results = await Promise.allSettled([mirrorRunningLedgerForTest(tenant, shared), mirrorRunningLedgerForTest(tenant, shared)]);
  assert.ok(results.every(r => r.status === "rejected"));
  await assertProtected(tenant, account);
  assert.deepEqual(proc.signals, ["SIGTERM"]);
  assert.equal(hasLeaseForTest(tenant), true); assert.equal(releases.n, 0);
  assert.equal(existsSync(path.join(childHome(tenant), "ledger-source-blocked.json")), false, "unchanged-cursor proof failure is safely retryable");
  proc.exit();
});

it("an unexpected live rewind persists its guard, stands trading down, and refuses a later copy", async () => {
  const tenant = address(0xc21), account = address(0xc22), proc = new FakeProc(76_002), releases = {n:0};
  await protectedShared(tenant, account); const {localRaw, home} = await book(tenant, account, 100);
  let changed = false;
  const racing: Db = {exec: sql => shared.exec(sql), tx: fn => shared.tx(fn), prepare(sql) {
    const s = shared.prepare(sql);
    return {...s, async get(...args) {
      const row = await s.get(...args);
      if (!changed && /SELECT last_id, last_stamp FROM mirror_state/.test(sql) && args[1] === "fee_accruals") {
        changed = true; localRaw.prepare("DELETE FROM trades WHERE agent_id=?").run(account);
        localRaw.prepare(`INSERT INTO trades(id,agent_id,kind,target,amount_usdg,status,created_at)
          VALUES (1,?,'swap','fixture',1,'rejected',200)`).run(account);
      }
      return row;
    }};
  }};
  adoptChildForTest(tenant, account, proc, lease(tenant, releases));
  await assert.rejects(mirrorRunningLedgerForTest(tenant, racing), /source changed/);
  await assertProtected(tenant, account, 1);
  assert.equal(existsSync(path.join(home,"ledger-source-blocked.json")), true);
  await assert.rejects(mirrorRunningLedgerForTest(tenant, shared));
  await assertProtected(tenant, account, 1);
  assert.equal(proc.signals[0], "SIGTERM"); assert.equal(hasLeaseForTest(tenant), true); assert.equal(releases.n, 0);
  proc.exit();
});

it("a healthy ordinary source continues mirroring and clears only the guard it successfully completed", async () => {
  const tenant = address(0xc31), account = address(0xc32), proc = new FakeProc(76_003), releases = {n:0};
  await protectedShared(tenant, account); const {local, home} = await book(tenant, account, 100);
  await local.prepare(`INSERT INTO trades(id,agent_id,kind,target,amount_usdg,status,created_at)
    VALUES (101,?,'swap','fixture',1,'rejected',200)`).run(account);
  await local.prepare(`INSERT INTO positions(agent_id,symbol,token,raw_balance,ui_multiplier,price_usd,value_usdg,updated_at)
    VALUES (?,'COIN',?,'10','1',1,10,100)`).run(account, tenant);
  await local.prepare(`INSERT INTO cost_basis(agent_id,mode,symbol,qty_raw,cost_usdg,updated_at)
    VALUES (?,'live','COIN','10','20',100)`).run(account);
  adoptChildForTest(tenant, account, proc, lease(tenant,releases));
  await mirrorRunningLedgerForTest(tenant, shared); await mirrorRunningLedgerForTest(tenant, shared);
  await assertProtected(tenant, account, 101); assert.deepEqual(proc.signals, []);
  assert.equal(existsSync(path.join(home,"ledger-source-blocked.json")), false);
  assert.equal(hasLeaseForTest(tenant), true); assert.equal(releases.n, 0);
});

it("cold startup checks the rebuilt ledger created during restore before the worker forks", async () => {
  const tenant = address(0xc41), account = address(0xc42);
  await protectedShared(tenant, account);
  assert.equal(existsSync(path.join(childHome(tenant),"merrymen.db")), false);
  let restored = 0;
  setRetirementMemoryStoreForTest({shared,dek,dialect:"sqlite"});
  setPaperRestoreForTest(async (t,a) => { if (t === tenant) {restored++; await book(t,a);} return {ok:true,line:null}; });
  await getGrantStore("spot").put(tenant, grant(account));
  const before = spawned.length; await reconcile();
  assert.equal(restored, 1, "the file was absent at entry and created by the actual preparation path");
  assert.equal(spawned.length, before); await assertProtected(tenant,account);
  const recovery = await readFleetRecoveryView(shared, {tenant,smartAccount:account,chainId:4663}, null);
  assert.equal(recovery?.tradingPaused, true);
  assert.equal(recovery?.history, "unknown", "no stored trade/post/flow is not an empty original source");
  assert.equal(hasLeaseForTest(tenant), true);
  await getGrantStore("spot").remove(tenant); await reconcile();
  setRetirementMemoryStoreForTest(null); setPaperRestoreForTest(null);
});

it("an unverified persistent root publishes the pause before writing a session key or any replacement book", async () => {
  const tenant=address(0xcd1), account=address(0xcd2);
  await getGrantStore("spot").put(tenant,grant(account)); setRetirementMemoryStoreForTest({shared,dek,dialect:"sqlite"});
  setPersistentHomeVerifierForTest(() => { throw new Error("unmanifested incident volume"); });
  try {
    const before=spawned.length; await reconcile(); assert.equal(spawned.length,before);
    assert.equal(existsSync(path.join(childHome(tenant),"grant.json")),false);
    assert.equal(existsSync(path.join(childHome(tenant),"merrymen.db")),false);
    assert.equal((await readFleetRecoveryView(shared,{tenant,smartAccount:account,chainId:4663},null))?.tradingPaused,true);
  } finally {
    await getGrantStore("spot").remove(tenant);
    setPersistentHomeVerifierForTest(null); setRetirementMemoryStoreForTest(null);
  }
});

it("a fresh cold startup with no previous cursor can create its first book and fork", async () => {
  const tenant = address(0xc51), account = address(0xc52);
  setRetirementMemoryStoreForTest({shared,dek,dialect:"sqlite"});
  setPaperRestoreForTest(async (t,a) => { if (t === tenant) await book(t,a); return {ok:true,line:null}; });
  await getGrantStore("spot").put(tenant,grant(account));
  const before = spawned.length; await reconcile();
  assert.equal(spawned.length,before+1);
  assert.equal(existsSync(path.join(childHome(tenant),"ledger-source-blocked.json")),false);
  await getGrantStore("spot").remove(tenant); await reconcile(); spawned.at(-1)!.exit();
  setRetirementMemoryStoreForTest(null); setPaperRestoreForTest(null);
});

it("a transient continuity read failure stops the writer without rewriting cursors, then a healthy startup may retry", async () => {
  const tenant = address(0xc61), account = address(0xc62), proc = new FakeProc(76_006), releases = {n:0};
  await protectedShared(tenant,account); await book(tenant,account,100);
  const unavailable: Db = {exec: sql=>shared.exec(sql),tx: fn=>shared.tx(fn),prepare(sql) {
    const s=shared.prepare(sql);
    return {...s,async get(...args) {
      if (/SELECT last_id, last_stamp FROM mirror_state/.test(sql)) throw new Error("injected transient read failure");
      return s.get(...args);
    }};
  }};
  await getGrantStore("spot").put(tenant,grant(account));
  adoptChildForTest(tenant,account,proc,lease(tenant,releases));
  await assert.rejects(mirrorRunningLedgerForTest(tenant,unavailable),/transient/);
  await assertProtected(tenant,account);
  assert.equal(existsSync(path.join(childHome(tenant),"ledger-source-blocked.json")),false);
  assert.equal(proc.signals[0],"SIGTERM"); assert.equal(releases.n,0); proc.exit();
  setRetirementMemoryStoreForTest({shared,dek,dialect:"sqlite"});
  const before=spawned.length; await reconcile(); assert.equal(spawned.length,before+1);
  await assertProtected(tenant,account);
  await getGrantStore("spot").remove(tenant); await reconcile(); spawned.at(-1)!.exit();
  setRetirementMemoryStoreForTest(null);
});

it("A COPY THAT COULD NOT BEGIN STOPS NOBODY: the database restarts, or the disk is full, and the agent trades on; the next pass copies all of it", async () => {
  for (const [n, name, hinder] of [
    [0xc6a1, "database", async (home: string, run: (db: Db) => Promise<void>) => run({exec: sql=>shared.exec(sql),tx: fn=>shared.tx(fn),prepare(sql) {
      const s=shared.prepare(sql);
      return {...s,async get(...args) {
        if (/FROM mirror_state/.test(sql)) throw Object.assign(new Error("terminating connection due to administrator command"),{code:"57P01"});
        return s.get(...args);
      }};
    }})],
    [0xc6b1, "disk", async (home: string, run: (db: Db) => Promise<void>) => {
      chmodSync(home,0o500);
      try { await run(shared); } finally { chmodSync(home,0o700); }
    }],
  ] as const) {
    if (name === "disk" && process.getuid?.() === 0) continue; // nothing is unwritable for root
    const tenant=address(n),account=address(n+1),proc=new FakeProc(n),releases={n:0};
    await protectedShared(tenant,account); const {home,local}=await book(tenant,account,100);
    await local.prepare("INSERT INTO events(id,agent_id,message,created_at) VALUES (1,?,'while it was away',210)").run(account);
    adoptChildForTest(tenant,account,proc,lease(tenant,releases));
    // Both ways in: the copy itself, and the pass that says so once.
    await hinder(home,async db=>{
      await assert.rejects(mirrorRunningLedgerForTest(tenant,db),{name:"CopyNotStarted"});
      setLiveMirrorStoreForTest({shared:db,dek:null,dialect:"sqlite"});
      const lines=await said(async()=>{ await mirrorLedgersForTest(); await mirrorLedgersForTest(); });
      setLiveMirrorStoreForTest(null);
      assert.equal(lines.split(`${tenant}: its ledger is not being copied`).length,2,`${name}: said once\n${lines}`);
    });
    assert.deepEqual(proc.signals,[],`${name}: the worker is left alone`); assert.equal(hasLeaseForTest(tenant),true); assert.equal(releases.n,0);
    assert.equal(existsSync(path.join(home,"ledger-source-blocked.json")),false,`${name}: no marker stands for a copy that never began`);
    assert.equal(await copied("events",account),0);
    await mirrorRunningLedgerForTest(tenant,shared);
    assert.equal(await copied("events",account),1); assert.deepEqual(proc.signals,[]); proc.exit();
  }
});

it("an unlinked live ledger stops trading and keeps a durable source-loss marker and the healthy lease", async () => {
  const tenant=address(0xc71),account=address(0xc72),proc=new FakeProc(76_007),releases={n:0};
  await protectedShared(tenant,account); const {home}=await book(tenant,account,100);
  adoptChildForTest(tenant,account,proc,lease(tenant,releases));
  rmSync(path.join(home,"merrymen.db"));
  await assert.rejects(mirrorRunningLedgerForTest(tenant,shared),/unreadable/);
  await assertProtected(tenant,account);
  assert.equal(existsSync(path.join(home,"ledger-source-blocked.json")),true);
  assert.equal(proc.signals[0],"SIGTERM"); assert.equal(hasLeaseForTest(tenant),true); assert.equal(releases.n,0);
  proc.exit();
  await getGrantStore("spot").put(tenant,grant(account)); setRetirementMemoryStoreForTest({shared,dek,dialect:"sqlite"});
  const before=spawned.length; await reconcile(); assert.equal(spawned.length,before);
  assert.equal(existsSync(path.join(home,"merrymen.db")),false,"the lost source is not silently replaced");
  setRetirementMemoryStoreForTest(null);
});

it("lease loss during a copy leaves the pending barrier instead of certifying the copy", async () => {
  const tenant=address(0xc81),account=address(0xc82),proc=new FakeProc(76_008),releases={n:0};
  await protectedShared(tenant,account); const {home}=await book(tenant,account,100);
  let healthy=true;
  adoptChildForTest(tenant,account,proc,{...lease(tenant,releases),healthy:()=>healthy});
  const loss: Db={exec: sql=>shared.exec(sql),prepare: sql=>shared.prepare(sql),async tx(fn) {
    const result=await shared.tx(fn); healthy=false; return result;
  }};
  await assert.rejects(mirrorRunningLedgerForTest(tenant,loss),/ownership changed/);
  assert.equal(existsSync(path.join(home,"ledger-source-blocked.json")),true);
  assert.equal(proc.signals[0],"SIGTERM"); assert.equal(releases.n,0); proc.exit();
});

/** An agent whose copy was cut off after its first table: the rows of the others are still to come. */
async function cutOff(n: number) {
  const tenant=address(n),account=address(n+1),proc=new FakeProc(n),releases={n:0};
  await protectedShared(tenant,account); const b=await book(tenant,account,100);
  await b.local.prepare(`INSERT INTO trades(id,agent_id,kind,target,amount_usdg,status,created_at) VALUES (101,?,'swap','fixture',1,'rejected',200)`).run(account);
  await b.local.prepare(`INSERT INTO positions(agent_id,symbol,token,raw_balance,ui_multiplier,price_usd,value_usdg,updated_at) VALUES (?,'COIN',?,'10','1',1,10,100)`).run(account,tenant);
  await b.local.prepare(`INSERT INTO cost_basis(agent_id,mode,symbol,qty_raw,cost_usdg,updated_at) VALUES (?,'live','COIN','10','20',100)`).run(account);
  for (const [id,at] of [[1,210],[2,220]]) await b.local.prepare("INSERT INTO events(id,agent_id,message,created_at) VALUES (?,?,'before the end',?)").run(id,account,at);
  await getGrantStore("spot").put(tenant,grant(account));
  let healthy=true, batches=0;
  adoptChildForTest(tenant,account,proc,{...lease(tenant,releases),healthy:()=>healthy});
  const ending: Db={exec: sql=>shared.exec(sql),prepare: sql=>shared.prepare(sql),async tx(fn) {
    if (batches++ > 0) throw new Error("the process is gone");
    const result=await shared.tx(fn); healthy=false; return result;
  }};
  await assert.rejects(mirrorRunningLedgerForTest(tenant,ending),/ownership changed/); proc.exit();
  const marker=path.join(b.home,"ledger-source-blocked.json");
  assert.equal(JSON.parse(readFileSync(marker,"utf8")).version,2);
  return {tenant,account,marker,...b};
}

it("A COPY CUT OFF HALF WAY IS COMPARED AND FINISHED: the agent goes on, and every row is on the shared side once", async () => {
  const c=await cutOff(0xd01);
  assert.ok((await copied("events",c.account))+(await copied("trades",c.account)) < 3,"the copy was cut off with rows still to come");
  setRetirementMemoryStoreForTest({shared,dek,dialect:"sqlite"}); setPaperRestoreForTest(async()=>({ok:true,line:null}));
  try {
    const before=spawned.length; await reconcile();
    assert.equal(existsSync(c.marker),false); assert.equal(spawned.length,before+1,"started again by itself");
    await mirrorRunningLedgerForTest(c.tenant,shared); await mirrorRunningLedgerForTest(c.tenant,shared);
    assert.equal(await copied("events",c.account),2); assert.equal(await copied("trades",c.account),1,"the row the cursor already stood on is not copied again");
    await assertProtected(c.tenant,c.account,101);
  } finally {
    await getGrantStore("spot").remove(c.tenant); await reconcile(); spawned.at(-1)!.exit();
    setPaperRestoreForTest(null); setRetirementMemoryStoreForTest(null);
  }
});

it("A CUT-OFF COPY THAT CANNOT BE PROVEN STAYS SHUT, and the reason is said by name", async () => {
  const cases: Array<[number, string, (c: Awaited<ReturnType<typeof cutOff>>) => Promise<void>]> = [
    [0xd11,"not the file that was being copied",async c=>{ rmSync(path.join(c.home,"merrymen.db")); writeFileSync(path.join(c.home,"placeholder"),""); await book(c.tenant,c.account,100); }],
    [0xd21,"lacks a row that was already copied",async c=>{ c.localRaw.prepare("DELETE FROM trades WHERE id=100").run(); }],
    [0xd31,"the shared copy has gone back since",async c=>{ await shared.prepare("UPDATE mirror_state SET last_id=99 WHERE tenant=? AND table_name='trades'").run(c.tenant); }],
    [0xd41,"holds no record to compare",async c=>{ writeFileSync(c.marker,JSON.stringify({version:1,state:"pending-mirror"})); }],
  ];
  setRetirementMemoryStoreForTest({shared,dek,dialect:"sqlite"}); setPaperRestoreForTest(async()=>({ok:true,line:null}));
  try {
    for (const [n,reason,change] of cases) {
      const c=await cutOff(n); await change(c);
      const bytes=readFileSync(c.marker,"utf8"), rows=[await copied("events",c.account),await copied("trades",c.account)];
      const before=spawned.length, lines=await said(async()=>{ await reconcile(); await reconcile(); });
      assert.equal(spawned.length,before,reason); assert.equal(readFileSync(c.marker,"utf8"),bytes,reason);
      assert.match(lines,new RegExp(`${c.tenant}: .*${reason}`)); assert.equal(lines.split(reason).length,2,"said once, not on every pass");
      assert.deepEqual([await copied("events",c.account),await copied("trades",c.account)],rows,"nothing is copied from a doubtful book");
      await getGrantStore("spot").remove(c.tenant);
    }
  } finally { await reconcile(); setPaperRestoreForTest(null); setRetirementMemoryStoreForTest(null); }
});

it("a full live pass with a missing source retains sealed DM history and still applies the requested chat forget", async () => {
  const tenant=address(0xc91),account=address(0xc92),proc=new FakeProc(76_009),releases={n:0};
  await protectedShared(tenant,account); const {home,localRaw}=await book(tenant,account,100);
  await seedDm(tenant,localRaw,home); const original=(await shared.prepare("SELECT sealed FROM tenant_personal_memory WHERE tenant=?").get(tenant) as {sealed:string}).sealed;
  rmSync(path.join(home,"merrymen.db")); adoptChildForTest(tenant,account,proc,lease(tenant,releases));
  setLiveMirrorStoreForTest({shared,dek,dialect:"sqlite"}); await mirrorLedgersForTest();
  assert.equal((await shared.prepare("SELECT sealed FROM tenant_personal_memory WHERE tenant=?").get(tenant) as {sealed:string}).sealed,original);
  assert.deepEqual((await restoredChats(tenant)).map(t=>t.chat_id),[42,43]);
  recordPersonalMemoryForget({kind:"chat",chatId:42},home);
  // Drive the same unconfirmed live boundary again, with its recovery marker
  // already retained. It may apply privacy operations, never a full snapshot.
  adoptChildForTest(tenant,account,proc,lease(tenant,releases)); await mirrorLedgersForTest();
  assert.deepEqual((await restoredChats(tenant)).map(t=>t.chat_id),[43]);
  assert.equal(readFileSync(path.join(home,"soul","OWNER.md"),"utf8"),"preserved owner notes");
  assert.equal(releases.n,0); proc.exit(); setLiveMirrorStoreForTest(null);
});

it("a missing retirement source retains sealed DM history and its lease while a valid chat forget still reaches the row", async () => {
  const tenant=address(0xca1),account=address(0xca2),proc=new FakeProc(76_010),releases={n:0};
  await protectedShared(tenant,account); const {home,localRaw}=await book(tenant,account,100); await seedDm(tenant,localRaw,home);
  const original=(await shared.prepare("SELECT sealed FROM tenant_personal_memory WHERE tenant=?").get(tenant) as {sealed:string}).sealed;
  await getGrantStore("spot").put(tenant,grant(account)); adoptChildForTest(tenant,account,proc,lease(tenant,releases));
  setRetirementMemoryStoreForTest({shared,dek,dialect:"sqlite"}); await getGrantStore("spot").stopForReplacement(tenant,account);
  await reconcile(); proc.exit(); rmSync(path.join(home,"merrymen.db")); await reconcile();
  assert.equal((await shared.prepare("SELECT sealed FROM tenant_personal_memory WHERE tenant=?").get(tenant) as {sealed:string}).sealed,original);
  assert.deepEqual((await restoredChats(tenant)).map(t=>t.chat_id),[42,43]);
  assert.equal(isRetiringExpiredForTest(tenant),true); assert.equal(hasLeaseForTest(tenant),true); assert.equal(releases.n,0);
  recordPersonalMemoryForget({kind:"chat",chatId:42},home); await reconcile();
  assert.deepEqual((await restoredChats(tenant)).map(t=>t.chat_id),[43]);
  assert.equal(isRetiringExpiredForTest(tenant),true); assert.equal(releases.n,0);
  setRetirementMemoryStoreForTest(null);
});


it("expired tenants report absent original books before renewal without writing keys, sources or anchors", async () => {
  const tenant=address(0xce1),account=address(0xce2);
  await protectedShared(tenant,account);
  await getGrantStore("spot").put(tenant,{...grant(account),expiresAt:Math.floor(Date.now()/1000)-60});
  setRetirementMemoryStoreForTest({shared,dek,dialect:"sqlite"});
  try {
    const before=spawned.length; await reconcile();
    assert.equal(spawned.length,before);
    assert.equal(existsSync(childHome(tenant)),false,"status does not create a replacement tenant home");
    const recovery=await readFleetRecoveryView(shared,{tenant,smartAccount:account,chainId:4663},null);
    assert.equal(recovery?.tradingPaused,true);
    assert.equal(hasLeaseForTest(tenant),false,"status-only acquisition does not retain an execution lease");
    await assertProtected(tenant,account);
  } finally { await getGrantStore("spot").remove(tenant); setRetirementMemoryStoreForTest(null); }
});

it("verified original startup publishes the private cutoff before fork and preserves refused local intents", async () => {
  const tenant=address(0xcf1),account=address(0xcf2);
  await protectedShared(tenant,account); const {home,local}=await book(tenant,account,100);
  // This is the original source, not a mirror rebuilt under reused IDs.
  await local.prepare(`INSERT INTO positions(agent_id,symbol,token,raw_balance,ui_multiplier,price_usd,value_usdg,updated_at)
    VALUES (?,'COIN',?,'10','1',1,10,100)`).run(account,tenant);
  await local.prepare(`INSERT INTO cost_basis(agent_id,mode,symbol,qty_raw,cost_usdg,updated_at)
    VALUES (?,'live','COIN','10','20',100)`).run(account);
  chmodSync(home,0o755); // Old supervisor-created home, under ordinary umask022.
  const scope={tenant,smartAccount:account,chainId:4663},now=Math.floor(Date.now()/1000);
  await recordFleetRecoveryHold(shared,scope,"source-continuity",now-2,()=>true);
  const old={id:"old-local",kind:"trade",at:(now-60)*1000,expiresAt:(now+120)*1000};
  writeCommand(home,old); markRunning(home,"in-flight");
  const oldBytes=readFileSync(path.join(commandDir(home),"old-local.json"));
  await getGrantStore("spot").put(tenant,grant(account));
  setRetirementMemoryStoreForTest({shared,dek,dialect:"sqlite"});
  setPaperRestoreForTest(async()=>({ok:true,line:null}));
  let sawBarrier=false;
  setSpawnForTest(()=>{
    sawBarrier=existsSync(path.join(home,RECOVERY_COMMAND_BARRIER_FILE));
    assert.equal(sawBarrier,true,"the fence is durable before spawn");
    assert.equal(recoveryCommandRefused(home,{smartAccount:account,chainId:4663},old),true);
    const proc=new FakeProc(77_000+spawned.length);spawned.push(proc);return proc as unknown as ChildProcess;
  });
  try {
    const before=spawned.length;await reconcile();assert.equal(spawned.length,before+1);assert.equal(sawBarrier,true);
    assert.equal(await readFleetRecoveryView(shared,scope,null),null);
    assert.equal(statSync(home).mode & 0o7777,0o700);
    assert.deepEqual(readFileSync(path.join(commandDir(home),"old-local.json")),oldBytes);
    assert.equal(existsSync(path.join(commandDir(home),"in-flight.running")),true);
    const boundary=JSON.parse(readFileSync(path.join(home,RECOVERY_COMMAND_BARRIER_FILE),"utf8")).notBeforeMs as number;
    writeCommand(home,{id:"new-local",kind:"trade",at:boundary+1,expiresAt:boundary+30_000});
    const ran:string[]=[];
    await runTickCommand(home,{now:()=>boundary+2,mayRun:cmd=>!recoveryCommandRefused(home,
      {smartAccount:account,chainId:4663},cmd),run:async cmd=>{ran.push(cmd.id);return {ok:true,line:"fixture run"};},told:async()=>{}});
    assert.deepEqual(ran,["new-local"]);
    assert.deepEqual(readFileSync(path.join(commandDir(home),"old-local.json")),oldBytes);
    assert.equal(existsSync(path.join(commandDir(home),"in-flight.running")),true);
    await assertProtected(tenant,account);
  } finally {
    await getGrantStore("spot").remove(tenant);await reconcile();spawned.at(-1)!.exit();
    setPaperRestoreForTest(null);setRetirementMemoryStoreForTest(null);
    setSpawnForTest(()=>{const proc=new FakeProc(77_000+spawned.length);spawned.push(proc);return proc as unknown as ChildProcess;});
  }
});
