/**
 * THE LAST 24 HOURS IN THE OWNER'S STATUS, asked of the real GET: a real
 * session, the file-backed stores and the real tables. What counts is tested
 * beside the reader (lib/day-spending.test.ts); here it is who is told.
 *
 * No chain answers in this file, so every balance is null, as it is when a
 * node is down.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, mock, test } from "node:test";
import { CASH } from "@merrymen/core";
import { ACCOUNT_A, ACCOUNT_B, grantOf, insert, openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { getGrantStore } from "../../../../../worker/src/grant-store";

const HOUR = 3_600;
const DAY = 86_400;
const COIN = `0x${"9".repeat(40)}`;
const FIELDS = ["spentUsdg", "opsToday", "pendingUsdg", "dayEasesAt"] as const;
const now = () => Math.floor(Date.now() / 1000);
let it: TestInstall;
let GET: (req: Request) => Promise<Response>;
let hashes = 0;

before(async () => {
  mock.method(globalThis, "fetch", async () => {
    throw new Error("no network in this test");
  });
  it = await openTestInstall();
  // Only now: this route settles where its files are when it is loaded.
  ({ GET } = await import("./route"));
});
after(() => {
  it.close();
  mock.restoreAll();
});
beforeEach(() => {
  it.hosted(true);
  it.ledger.exec("DELETE FROM trades");
});

function bought(account: string, usdg: number, at: number, status = "landed"): void {
  insert(it.ledger, "trades", {
    agent_id: account, kind: "swap", target: COIN, sell_token: CASH.USDG, buy_token: COIN, amount_usdg: usdg,
    user_op_hash: `0x${(hashes += 1).toString(16).padStart(64, "b")}`, status, created_at: at,
  });
}
async function ask(as: `0x${string}` | null, url = "/api/grants"): Promise<Record<string, unknown>> {
  const res = await GET(it.request(url, as));
  assert.equal(res.status, 200, await res.clone().text());
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  return (await res.json()) as Record<string, unknown>;
}
const dayOf = (body: Record<string, unknown>) => Object.fromEntries(FIELDS.map((f) => [f, body[f]]));

test("each owner is told their own agent's day", async () => {
  const at = now() - 2 * HOUR;
  bought(ACCOUNT_A, 10, at);
  bought(ACCOUNT_A, 4, at, "submitted");
  bought(ACCOUNT_B, 6, at + HOUR);
  bought(ACCOUNT_B, 6, at + HOUR);
  assert.deepEqual(dayOf(await ask(OWNER_A)), { spentUsdg: 10, opsToday: 1, pendingUsdg: 4, dayEasesAt: at + DAY });
  assert.deepEqual(dayOf(await ask(OWNER_B)), { spentUsdg: 12, opsToday: 2, pendingUsdg: 0, dayEasesAt: at + HOUR + DAY });
});

test("signed out, and an owner without an agent, are told none of it", async () => {
  bought(ACCOUNT_A, 10, now() - HOUR);
  assert.deepEqual(await ask(null), { exists: false, tenant: null });
  assert.deepEqual(await ask(OWNER_NONE), { exists: false, tenant: OWNER_NONE });
});

test("on an own machine, the one agent's day", async () => {
  it.hosted(false);
  const at = now() - HOUR;
  bought(ACCOUNT_A, 10, at);
  bought(ACCOUNT_B, 40, at);
  assert.deepEqual(dayOf(await ask(null)), { spentUsdg: 10, opsToday: 1, pendingUsdg: 0, dayEasesAt: at + DAY });
});

test("trades that cannot be read are null, and the rest of the status still answers", async () => {
  bought(ACCOUNT_A, 10, now() - HOUR);
  it.ledger.exec("ALTER TABLE trades RENAME TO trades_away");
  try {
    for (const hosted of [true, false]) {
      it.hosted(hosted);
      const body = await ask(hosted ? OWNER_A : null);
      assert.equal(body.exists, true);
      assert.deepEqual(dayOf(body), { spentUsdg: null, opsToday: null, pendingUsdg: null, dayEasesAt: null });
    }
  } finally {
    it.ledger.exec("ALTER TABLE trades_away RENAME TO trades");
  }
});

test("a stopped agent's answer says nothing of a day", async () => {
  bought(ACCOUNT_A, 10, now() - HOUR);
  const store = getGrantStore("spot");
  await store.remove(OWNER_A);
  try {
    const body = await ask(OWNER_A);
    assert.equal(body.exists, false);
    for (const field of FIELDS) assert.equal(field in body, false, field);
  } finally {
    await store.put(OWNER_A, grantOf(ACCOUNT_A));
  }
});

test("the Perps wallet's answer says none of it, not even as null", async () => {
  it.hosted(false);
  bought(ACCOUNT_A, 10, now() - HOUR);
  const home = path.join(it.home, "accounts", "perps");
  mkdirSync(home, { recursive: true });
  writeFileSync(path.join(home, "grant.json"), JSON.stringify(grantOf(ACCOUNT_A, { purpose: "perps" })));
  const body = await ask(null, "/api/grants?wallet=perps");
  assert.equal(body.exists, true);
  for (const field of FIELDS) assert.equal(field in body, false, field);
});
