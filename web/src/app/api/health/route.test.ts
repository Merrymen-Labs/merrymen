/**
 * THE ANSWER FOR A WATCHER OUTSIDE, asked of the real GET over the real tables.
 * It has to be heard when nobody is looking, and must not say anything about
 * anybody.
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { after, before, beforeEach, mock, test } from "node:test";
import { ACCOUNT_A, ACCOUNT_B, insertAgent, openTestInstall, OWNER_A, type TestInstall } from "@/lib/route-testing";
import { wrapSqlite } from "../../../../../worker/src/db";
import { FLEET_HEARTBEAT_DDL, writeFleetHeartbeat } from "../../../../../worker/src/fleet-heartbeat";

let it: TestInstall;
let GET: (req: Request) => Promise<Response>;
/** Every test begins an hour after the one before it, so that nothing is left over from that. */
let now = Date.parse("2026-12-25T08:00:00Z") / 1000;
let clock: typeof mock.timers;

before(async () => {
  it = await openTestInstall();
  ({ GET } = await import("./route"));
  insertAgent(it.ledger, ACCOUNT_A, { name: "Robin", x_handle: "robin" });
  insertAgent(it.ledger, ACCOUNT_B, { name: "Wren" });
  it.ledger.exec(FLEET_HEARTBEAT_DDL);
  it.ledger.exec("ALTER TABLE fleet_heartbeat ADD COLUMN wrong TEXT");
});
after(() => it.close());
beforeEach(async (t) => {
  now += 3_600;
  clock = (t as { mock: typeof mock }).mock.timers;
  clock.enable({ apis: ["Date"], now: now * 1000 });
  looked(now - 41, now - 9_000);
  await keeper(now - 30);
});

function looked(a: number | null, b: number | null) {
  for (const [account, at] of [[ACCOUNT_A, a], [ACCOUNT_B, b]] as const) it.ledger.prepare("UPDATE agents SET beat_at = ? WHERE smart_account = ?").run(at, account);
}
async function keeper(beatAt: number, over: { halted?: boolean; wrong?: string | null } = {}) {
  it.ledger.exec("DELETE FROM fleet_heartbeat");
  await writeFleetHeartbeat(wrapSqlite(it.ledger), { role: "orchestrator", commit: null, startedAt: beatAt - 60, beatAt, halted: over.halted ?? false, rollout: null, counts: null, lastShutdown: null }, { create: false });
  it.ledger.prepare("UPDATE fleet_heartbeat SET wrong = ?").run(over.wrong ?? null);
}
async function ask(as: `0x${string}` | null = null) {
  const res = await GET(it.request("/api/health", as));
  const text = await res.text();
  return { status: res.status, text, body: JSON.parse(text) as Record<string, unknown>, cache: res.headers.get("cache-control") };
}
const WELL = { ok: true, web: true, database: true, agents: "looking", lastLookAgoS: 50 };

test("when all is well it says these five things and nothing else, the same to everybody", async () => {
  const { status, body, cache, text } = await ask();
  assert.deepEqual([status, body, cache], [200, WELL, "no-store"], "one agent that looks is enough, whatever became of the other");
  assert.equal((await ask(OWNER_A)).text, text);
});

test("ten minutes without a look are heard, though everything else answers", async () => {
  assert.equal((await ask()).status, 200);
  clock.tick(560_000);
  await keeper(now + 555);
  const { status, body } = await ask();
  assert.deepEqual([status, body], [503, { ...WELL, ok: false, agents: "quiet", lastLookAgoS: 610 }]);
});

test("an agent that has just looked is no comfort when whoever starts them is gone, or was halted", async () => {
  await keeper(now - 601);
  assert.deepEqual((await ask()).body, { ...WELL, ok: false, agents: "quiet" });
  clock.tick(11_000);
  await keeper(now, { halted: true });
  assert.deepEqual((await ask()).body, { ...WELL, ok: false, agents: "quiet", lastLookAgoS: 60 });
});

test("what the keeper of the agents finds wrong itself is heard, without a word of what it is", async () => {
  const list = (level: string, at: number) => JSON.stringify({ v: 1, at, list: [{ what: "fee-payer", why: "refused", level, since: now - 900, n: 7 }], uses: {} });
  await keeper(now, { wrong: list("bad", now) });
  const { status, body, text } = await ask();
  assert.deepEqual([status, body], [503, { ...WELL, ok: false }]);
  assert.doesNotMatch(text, /fee|refused|7/);
  for (const [why, wrong] of [["it runs on its reserve", list("watch", now)], ["the list of an earlier beat", list("bad", now - 60)], ["no list at all", "{"]] as const) {
    clock.tick(11_000);
    await keeper(now, { wrong });
    assert.equal((await ask()).body.ok, true, why);
  }
});

test("nobody has ever looked, or there is no such table yet: quiet, and no made-up time", async () => {
  looked(null, null);
  assert.deepEqual((await ask()).body, { ok: false, web: true, database: true, agents: "quiet", lastLookAgoS: null });
  clock.tick(11_000);
  looked(now, null);
  it.ledger.exec("DROP TABLE fleet_heartbeat");
  assert.deepEqual((await ask()).body, { ...WELL, lastLookAgoS: 20 }, "an agent on somebody's own machine has no keeper");
  it.ledger.exec(FLEET_HEARTBEAT_DDL);
  it.ledger.exec("ALTER TABLE fleet_heartbeat ADD COLUMN wrong TEXT");
});

test("a database that is away is said to be away at once, and the last good word never stands in for it", async (t) => {
  assert.equal((await ask()).status, 200);
  clock.tick(11_000);
  t.mock.method(DatabaseSync.prototype, "prepare", () => { throw new Error("connect ECONNREFUSED 10.0.0.1:5432"); });
  const { status, body, text } = await ask();
  assert.deepEqual([status, body], [503, { ok: false, web: true, database: false, agents: "unread", lastLookAgoS: null }]);
  assert.doesNotMatch(text, /10\.0|ECONN/);
});

test("a server that can let nobody in is not well, though everything else is", async () => {
  const secret = process.env.MERRYMEN_SESSION_SECRET;
  try {
    for (const none of [undefined, "too short"]) {
      if (none === undefined) delete process.env.MERRYMEN_SESSION_SECRET; else process.env.MERRYMEN_SESSION_SECRET = none;
      const { status, body } = await ask();
      assert.deepEqual([status, body], [503, { ...WELL, ok: false, signIn: false }]);
    }
  } finally { process.env.MERRYMEN_SESSION_SECRET = secret; }
  assert.deepEqual((await ask()).body, WELL);
});

test("a thousand who ask at once are one question to the database", async (t) => {
  const real = DatabaseSync.prototype.prepare;
  let asked = 0;
  t.mock.method(DatabaseSync.prototype, "prepare", function (this: DatabaseSync, sql: string) {
    if (/MAX\(beat_at\)/.test(sql)) asked += 1;
    return real.call(this, sql);
  });
  await Promise.all(Array.from({ length: 1_000 }, () => ask()));
  assert.equal(asked, 1);
});
