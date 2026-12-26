/**
 * THE DAY, COUNTED AS THE WORKER COUNTS IT. Read from the real tables through
 * the reader production uses, at a moment the test names.
 */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { CASH } from "@merrymen/core";
import { readDaySpending } from "./day-spending";
import { ACCOUNT_A, ACCOUNT_B, insert, openTestInstall, type TestInstall } from "./route-testing";

const NOW = 1_800_000_000;
const MINUTE = 60;
const HOUR = 3_600;
const DAY = 86_400;
const COIN = `0x${"9".repeat(40)}`;
let it: TestInstall;
let hashes = 0;

before(async () => {
  it = await openTestInstall();
});
after(() => it.close());
beforeEach(() => it.ledger.exec("DELETE FROM trades"));

type Row = Record<string, string | number | null>;
const hash = () => `0x${(hashes += 1).toString(16).padStart(64, "a")}`;
/** One trade as the worker writes it down: ten dollars into a coin, an hour ago, unless the test says otherwise. */
function traded(over: Row = {}): void {
  insert(it.ledger, "trades", {
    agent_id: ACCOUNT_A, kind: "swap", target: COIN, sell_token: CASH.USDG, buy_token: COIN,
    amount_usdg: 10, user_op_hash: hash(), status: "landed", created_at: NOW - HOUR, ...over,
  });
}
const day = (account: string = ACCOUNT_A) => readDaySpending(account, NOW);
const NOTHING = { spentUsdg: 0, opsToday: 0, pendingUsdg: 0, dayEasesAt: null };
const UNREAD = { spentUsdg: null, opsToday: null, pendingUsdg: null, dayEasesAt: null };

test("what landed in the last 24 hours, and when the oldest of it stops counting", async () => {
  traded({ amount_usdg: 10, created_at: NOW - 2 * HOUR });
  traded({ amount_usdg: 5, created_at: NOW - DAY + MINUTE });
  traded({ amount_usdg: 7, created_at: NOW - DAY });
  assert.deepEqual(await day(), { spentUsdg: 15, opsToday: 2, pendingUsdg: 0, dayEasesAt: NOW + MINUTE });
});

test("nothing traded is a real nothing", async () => {
  assert.deepEqual(await day(), NOTHING);
});

test("a trade counts from when it landed, not from when it was sent", async () => {
  traded({ created_at: NOW - 3 * DAY, budget_settled_at: NOW - HOUR });
  assert.deepEqual(await day(), { spentUsdg: 10, opsToday: 1, pendingUsdg: 0, dayEasesAt: NOW - HOUR + DAY });
});

test("a sale into dollars is one of the day's trades and spends nothing", async () => {
  traded({ sell_token: COIN, buy_token: CASH.USDG });
  traded({ kind: "curve-trade", sell_token: COIN, buy_token: CASH.USDG.toLowerCase() });
  assert.deepEqual(await day(), { ...NOTHING, opsToday: 2 });
});

test("money put into savings, sent out or spent on energy counts, money taken back does not", async () => {
  traded({ kind: "vault-deposit", amount_usdg: 20, buy_token: null, created_at: NOW - 3 * HOUR });
  traded({ kind: "transfer", amount_usdg: 5, buy_token: null });
  traded({ kind: "energy-buy", amount_usdg: 1 });
  traded({ kind: "vault-withdraw", amount_usdg: 30, sell_token: null, buy_token: null, created_at: NOW - 5 * HOUR });
  assert.deepEqual(await day(), { spentUsdg: 26, opsToday: 4, pendingUsdg: 0, dayEasesAt: NOW - 3 * HOUR + DAY });
});

test("an order on its way has not happened, and is held against the day however old it is", async () => {
  traded({ status: "submitted", amount_usdg: 8, created_at: NOW - 10 * DAY });
  // A sale on its way holds nothing against it.
  traded({ status: "submitted", amount_usdg: 40, sell_token: COIN, buy_token: CASH.USDG });
  traded({ amount_usdg: 2 });
  assert.deepEqual(await day(), { spentUsdg: 2, opsToday: 1, pendingUsdg: 8, dayEasesAt: NOW - HOUR + DAY });
});

test("practice, and what was refused or never went through, is in none of it", async () => {
  for (const status of ["paper", "rejected", "reverted", "dropped"]) traded({ status });
  assert.deepEqual(await day(), NOTHING);
});

test("one trade written down twice is one trade", async () => {
  const once = hash();
  traded({ user_op_hash: once });
  traded({ user_op_hash: once.toUpperCase().replace("0X", "0x") });
  assert.deepEqual(await day(), { spentUsdg: 10, opsToday: 1, pendingUsdg: 0, dayEasesAt: NOW - HOUR + DAY });
});

test("a trade that names no operation makes the day unread, never smaller", async () => {
  traded();
  traded({ user_op_hash: null });
  assert.deepEqual(await day(), UNREAD);
});

test("no ledger, and one that does not answer, are unread and never nothing", async () => {
  traded();
  assert.deepEqual(await readDaySpending(ACCOUNT_A, NOW, (fn) => fn(null)), UNREAD);
  assert.deepEqual(await readDaySpending(ACCOUNT_A, NOW, () => Promise.reject(new Error("no answer"))), UNREAD);
});

test("only this account's day, however its address is written", async () => {
  const mixed = "0xAbCdEf0123456789aBcDeF0123456789AbCdEf01";
  traded({ agent_id: mixed.toLowerCase(), amount_usdg: 3 });
  traded({ agent_id: ACCOUNT_B, amount_usdg: 40 });
  assert.equal((await day()).spentUsdg, 0);
  assert.equal((await day(ACCOUNT_B)).spentUsdg, 40);
  assert.equal((await day(mixed)).spentUsdg, 3);
});

test("cents add up to cents", async () => {
  for (let i = 0; i < 3; i++) traded({ amount_usdg: 0.1 });
  for (let i = 0; i < 3; i++) traded({ amount_usdg: 0.1, status: "submitted" });
  const { spentUsdg, pendingUsdg } = await day();
  assert.deepEqual({ spentUsdg, pendingUsdg }, { spentUsdg: 0.3, pendingUsdg: 0.3 });
});
