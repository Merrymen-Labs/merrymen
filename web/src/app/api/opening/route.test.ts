/**
 * The orchestrator's own functions write the row here and say what they would
 * do with a new agent. So a rule or a wording that changes over there fails
 * here, instead of quietly telling visitors the wrong thing.
 */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { openTestInstall, OWNER_A, type TestInstall } from "@/lib/route-testing";
import { wrapSqlite } from "../../../../../worker/src/db";
import { writeFleetHeartbeat, type FleetHeartbeat } from "../../../../../worker/src/fleet-heartbeat";
import { rolloutLevel, rolloutSummary } from "../../../../../worker/src/fleet-rollout";
import { GET } from "./route";

const NEW = "0xdddddddddddddddddddddddddddddddddddddddd";
const NAMED = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";
type Env = Record<string, string | undefined>;

let it: TestInstall;
before(async () => {
  it = await openTestInstall(["MERRYMEN_ADMISSION_LEVEL"]);
});
after(() => it.close());
beforeEach(() => {
  it.hosted(true);
  it.ledger.exec("DROP TABLE IF EXISTS fleet_heartbeat");
  delete process.env.MERRYMEN_ADMISSION_LEVEL;
});

const now = () => Math.floor(Date.now() / 1000);
/** One beat, as the orchestrator writes it under `env`. */
async function beat(env: Env, over: Partial<FleetHeartbeat> = {}): Promise<void> {
  await writeFleetHeartbeat(
    wrapSqlite(it.ledger),
    { role: "orchestrator", commit: null, startedAt: 1, beatAt: now() - 20, halted: false, rollout: rolloutSummary(null, env), counts: null, lastShutdown: null, ...over },
    { create: true },
  );
}
async function ask(url = "/api/opening", as: Parameters<TestInstall["request"]>[1] = null) {
  const res = await GET(it.request(url, as));
  return { status: res.status, cache: res.headers.get("cache-control"), body: (await res.json()) as { level: string; asOf: number | null; why: string | null } };
}

const ROLLOUTS: Env[] = [
  {},
  { MERRYMEN_FLEET_ROLLOUT: "all" },
  { MERRYMEN_FLEET_ROLLOUT: "none" },
  { MERRYMEN_FLEET_ROLLOUT: `${NAMED}:trade` },
  { MERRYMEN_FLEET_ROLLOUT: "nonsense" },
  // On Railway with nothing set, which the orchestrator refuses.
  { RAILWAY_ENVIRONMENT_ID: "x" },
];
const NEWCOMERS: Env[] = [{}, ...["observe", "paper", "exits-only", "trade", "nonsense"].map((v) => ({ MERRYMEN_ROLLOUT_NEW_TENANTS: v }))];

test("a visitor is told exactly what the orchestrator would do with a new agent, under every setting", async () => {
  const seen = new Set<string>();
  for (const rollout of ROLLOUTS) {
    for (const newcomers of NEWCOMERS) {
      const env = { ...rollout, ...newcomers };
      it.ledger.exec("DROP TABLE IF EXISTS fleet_heartbeat");
      await beat(env);
      const { status, body } = await ask();
      assert.equal(status, 200);
      assert.equal(body.level, rolloutLevel(NEW, env, new Set([NEW])), JSON.stringify(env));
      assert.equal(body.why, null);
      seen.add(body.level);
    }
  }
  assert.deepEqual([...seen].sort(), ["exits-only", "held", "observe", "paper", "trade"]);
});

test("while the fleet is stopped by hand a new agent gets nothing", async () => {
  await beat({ MERRYMEN_FLEET_ROLLOUT: "all" }, { halted: true });
  assert.equal((await ask()).body.level, "held");
});

test("no word, an old word or the wrong process's word is unknown, never open", async () => {
  assert.deepEqual((await ask()).body, { level: "unknown", asOf: null, why: "no-word" });
  await beat({ MERRYMEN_FLEET_ROLLOUT: "all" }, { role: "recovery-replies" });
  assert.deepEqual((await ask()).body, { level: "unknown", asOf: null, why: "no-word" });
  const old = now() - 11 * 60;
  await beat({ MERRYMEN_FLEET_ROLLOUT: "all" }, { beatAt: old });
  assert.deepEqual((await ask()).body, { level: "unknown", asOf: old, why: "no-word" });
  await beat({ MERRYMEN_FLEET_ROLLOUT: "all" }, { beatAt: now() - 9 * 60 });
  assert.equal((await ask()).body.level, "trade");
});

test("a word this server does not know is unknown too", async () => {
  for (const rollout of [null, { scope: "3 named (new at everything)", levels: {} }, { scope: "all but one", levels: {} }]) {
    it.ledger.exec("DROP TABLE IF EXISTS fleet_heartbeat");
    await beat({}, { rollout });
    assert.equal((await ask()).body.why, "not-understood");
  }
});

test("a record that cannot be read is said to be unread, and nobody keeps that answer", async () => {
  it.ledger.exec("CREATE TABLE fleet_heartbeat (something_else TEXT)");
  const { status, body, cache } = await ask();
  assert.equal(status, 503);
  assert.deepEqual(body, { level: "unknown", asOf: null, why: "unread", error: "What a new agent may do today could not be read. Try again in a moment.", code: "opening-unread" });
  assert.equal(cache, "no-store");
});

test("everybody gets the same three facts and nothing about anybody else", async () => {
  await beat({ MERRYMEN_FLEET_ROLLOUT: `${NAMED}:trade,${NEW}:observe`, MERRYMEN_ROLLOUT_NEW_TENANTS: "paper" });
  const out = await ask(), signedIn = await ask("/api/opening", OWNER_A);
  assert.deepEqual(out.body, signedIn.body);
  assert.deepEqual(Object.keys(out.body), ["level", "asOf", "why"]);
  assert.equal(out.body.level, "paper");
  assert.ok(Math.abs(out.body.asOf! - now()) < 60);
  assert.match(out.cache!, /^public, max-age=30/);
});

test("on an owner's own machine the answer is the worker's own level", async () => {
  it.hosted(false);
  await beat({ MERRYMEN_FLEET_ROLLOUT: "none" });
  assert.deepEqual((await ask()).body, { level: "trade", asOf: null, why: null });
  process.env.MERRYMEN_ADMISSION_LEVEL = "paper";
  assert.equal((await ask()).body.level, "paper");
  process.env.MERRYMEN_ADMISSION_LEVEL = "open sesame";
  assert.equal((await ask()).body.level, "observe");
});

test("the other wallet's question is refused", async () => {
  assert.equal((await ask("/api/opening?wallet=perps")).status, 400);
});
