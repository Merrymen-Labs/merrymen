/**
 * Who may ask, what happens when a store is away, and that nothing the worker
 * wrote leaves the server. Which reason is found is services/why-quiet.test.ts.
 */
import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { ACCOUNT_A, ACCOUNT_B, grantOf, insert, insertAgent, openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { getGrantStore } from "../../../../../worker/src/grant-store";
import { getIdentityStore } from "../../../../../worker/src/identity-store";
import { PERPS_WALLETS_DDL } from "../../../../../worker/src/perps-wallets";
import { getSettingsStore } from "../../../../../worker/src/settings-store";
import { GET } from "./route";

const now = () => Math.floor(Date.now() / 1000);

let it: TestInstall;
before(async () => {
  it = await openTestInstall();
});
after(() => it.close());
beforeEach(async () => {
  it.hosted(true);
  for (const table of ["agents", "events", "equity"]) it.ledger.exec(`DELETE FROM ${table}`);
  reporting(ACCOUNT_A, "no-gas");
  reporting(ACCOUNT_B, "no-executor");
  for (const owner of [OWNER_A, OWNER_B]) await getSettingsStore("spot").put(owner, { liveTradingEnabled: true });
});

/** A worker that reports, with money and a fresh valuation, and perhaps something that blocks real orders. */
function reporting(account: string, blocker: string | null): void {
  insertAgent(it.ledger, account, { status: "armed", beat_at: now() - 30, live_blocker: blocker, sponsor_gas: 0 });
  insert(it.ledger, "equity", { agent_id: account, eth_wei: "5", cash_usdg: 100, vault_usdg: 0, equity_usdg: 100, mode: "live", at: now() - 60 });
}

/** An owner may ask ten times a minute and this file asks oftener, so a test that needs room takes a fresh one. */
let more = 0;
async function anotherOwner(): Promise<{ owner: `0x${string}`; account: `0x${string}` }> {
  more += 1;
  const owner = `0x${String(more).padStart(40, "d")}` as const;
  const account = `0x${String(more).padStart(40, "e")}` as const;
  await getGrantStore("spot").put(owner, grantOf(account));
  await getIdentityStore().ensure(owner, account);
  await getSettingsStore("spot").put(owner, { liveTradingEnabled: true });
  reporting(account, null);
  return { owner, account };
}
async function ask(as: Parameters<TestInstall["request"]>[1], url = "/api/why-quiet") {
  const res = await GET(it.request(url, as));
  return { status: res.status, cache: res.headers.get("cache-control"), retry: res.headers.get("retry-after"), body: (await res.json()) as Record<string, unknown> };
}

test("an owner hears about their own agent and nobody else's", async () => {
  const [a, b] = [await ask(OWNER_A), await ask(OWNER_B)];
  assert.deepEqual([a.status, a.body.code, a.body.whose], [200, "no-gas", "owner"]);
  assert.deepEqual([b.status, b.body.code, b.body.whose], [200, "no-executor", "merrymen"]);
  assert.deepEqual(Object.keys(a.body).sort(), ["at", "code", "rule", "say", "since", "whose"]);
  assert.match(a.cache ?? "", /no-store/);
  // Naming somebody else's changes nothing.
  const named = await ask(OWNER_A, `/api/why-quiet?slug=${it.slugB}&owner=${OWNER_B}&account=${ACCOUNT_B}`);
  assert.equal(named.body.code, "no-gas");
});

test("signed out, there is no agent to ask about", async () => {
  const { status, body, cache } = await ask(null);
  assert.deepEqual([status, body.code], [401, "signed-out"]);
  assert.match(cache ?? "", /no-store/);
});

test("the Perps wallet has no answer here", async () => {
  const { status, body } = await ask(OWNER_A, "/api/why-quiet?wallet=perps");
  assert.deepEqual([status, body.code], [400, "wallet-not-supported"]);
});

test("somebody without an agent never had one, and a stopped one is stopped", async () => {
  assert.equal((await ask(OWNER_NONE)).body.code, "never-signed");
  const { owner, account } = await anotherOwner();
  await getGrantStore("spot").remove(owner);
  assert.equal((await ask(owner)).body.code, "stopped");
  // A Perps account under the same sign-in was never this agent.
  it.ledger.exec(PERPS_WALLETS_DDL);
  insert(it.ledger, "perps_wallets", { smart_account: account, owner, chain_id: 4663, first_seen_at: 1 });
  try {
    assert.equal((await ask(owner)).body.code, "never-signed");
  } finally {
    it.ledger.exec("DROP TABLE perps_wallets");
  }
});

test("nothing the worker wrote is passed on", async () => {
  const { owner, account } = await anotherOwner();
  for (const message of ["strategist driver failed: 401 sk-live-secret", "Telegram: paused by chat 987654", "policy rejected swap: https://rpc.example/key"]) {
    insert(it.ledger, "events", { agent_id: account, level: "warn", message, created_at: now() - 40 });
    const { status, body } = await ask(owner);
    assert.equal(status, 200);
    assert.doesNotMatch(JSON.stringify(body), /sk-live|987654|rpc\.example/);
  }
});

test("a store that is away is an error, never 'nothing was recorded' and never 'no permission'", async () => {
  const { owner } = await anotherOwner();
  process.env.DATABASE_URL = "postgres://nobody@127.0.0.1:1/nothing";
  try {
    it.hosted(true);
    const { status, body } = await ask(owner);
    assert.deepEqual([status, body.code], [503, "why-unread"]);
  } finally {
    delete process.env.DATABASE_URL;
    it.hosted(true);
  }
  // The permission is there and the ledger is not whole.
  it.ledger.exec("ALTER TABLE events RENAME TO events_away");
  try {
    assert.deepEqual([(await ask(owner)).status, (await ask(owner)).body.code], [503, "why-unread"]);
  } finally {
    it.ledger.exec("ALTER TABLE events_away RENAME TO events");
  }
});

test("on an owner's own machine nobody signs in, and it is about the agent there", async () => {
  it.hosted(false);
  const grant = path.join(it.home, "grant.json");
  writeFileSync(path.join(it.home, "settings.json"), JSON.stringify({ liveTradingEnabled: true }));
  assert.equal((await ask(null)).body.code, "no-gas");
  // Whatever cookie is sent, there is one agent here.
  assert.equal((await ask(OWNER_B)).body.code, "no-gas");
  it.ledger.exec(`UPDATE agents SET live_blocker = 'no-executor' WHERE smart_account = '${ACCOUNT_A}'`);
  const mine = (await ask(null)).body;
  assert.deepEqual([mine.code, mine.whose], ["no-executor", "owner"]);
  // A permission that is there and cannot be read is not a missing one.
  writeFileSync(grant, "{ half a");
  assert.equal((await ask(null)).status, 503);
  writeFileSync(grant, JSON.stringify({ hello: 1 }));
  assert.equal((await ask(null)).status, 503);
  rmSync(grant);
  assert.equal((await ask(null)).body.code, "stopped", "its ledger remembers an agent");
  it.ledger.exec("DELETE FROM agents");
  assert.equal((await ask(null)).body.code, "never-signed");
  writeFileSync(grant, JSON.stringify(grantOf(ACCOUNT_A)));
});

test("ten times a minute each, and one owner's asking does not cost another", async () => {
  const [one, other] = [await anotherOwner(), await anotherOwner()];
  for (let n = 0; n < 10; n += 1) assert.equal((await ask(one.owner)).status, 200);
  const { status, body, retry } = await ask(one.owner);
  assert.deepEqual([status, body.code], [429, "why-too-often"]);
  assert.ok(Number(retry) >= 1 && Number(retry) <= 60);
  assert.equal((await ask(other.owner)).status, 200);
});

test("a spent day's energy is read from the worker's own report", async () => {
  const { owner, account } = await anotherOwner();
  const energy = { v: 1, gated: true, mode: "enforce", level: "low", agentTokens: 0, holderTokens: 0, needTokens: 100_000, day: "2026-12-25", resetsAt: now() + 3600, reviews: null, entries: { used: 2, allowed: 2 }, spent: true, buy: "ready", estimateUsdg: null, at: now() };
  const report = (over: object) => it.ledger.prepare("UPDATE agents SET energy = ? WHERE smart_account = ?").run(JSON.stringify({ ...energy, ...over }), account);
  const says = async () => (await ask(owner)).body.code;
  report({});
  assert.equal(await says(), "energy-spent");
  for (const over of [{ spent: false }, { gated: false }, { level: "full" }, { resetsAt: now() - 1 }]) {
    report(over);
    assert.equal(await says(), "nothing-recorded", JSON.stringify(over));
  }
});
