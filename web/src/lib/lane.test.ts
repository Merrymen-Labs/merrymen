/** Only so many at once, in the order they came. */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Db } from "../../../worker/src/db";
import { lane, laneDb } from "./lane";

const settle = () => new Promise<void>((done) => setImmediate(done));

test("never more than its places at once, and first come is first served", async () => {
  const two = lane(2);
  let now = 0, most = 0;
  const began: number[] = [];
  await Promise.all(Array.from({ length: 9 }, (_, i) => two(async () => {
    began.push(i);
    most = Math.max(most, ++now);
    await settle();
    now -= 1;
  })));
  assert.equal(most, 2);
  assert.deepEqual(began, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(two.waiting(), 0);
});

test("a place is given back however the work ends", async () => {
  const one = lane(1);
  await assert.rejects(one(async () => { throw new Error("refused"); }), /refused/);
  await assert.rejects(one(() => { throw new Error("before it began"); }), /before it began/);
  assert.equal(await one(async () => "next"), "next");
});

test("what waits in one lane does not hold up another", async () => {
  const slow = lane(1), quick = lane(1);
  let finish!: () => void;
  const held = slow(() => new Promise<void>((done) => { finish = done; }));
  const behind = slow(async () => "behind");
  await settle();
  assert.equal(slow.waiting(), 1);
  assert.equal(await quick(async () => "an owner's balance"), "an owner's balance");
  finish();
  await held;
  assert.equal(await behind, "behind");
});

test("a database behind a lane sends no more statements at once than the lane has places", async () => {
  let now = 0, most = 0;
  const asked: unknown[][] = [];
  const answer = (value: unknown) => async (...params: unknown[]) => { asked.push(params); most = Math.max(most, ++now); await settle(); now -= 1; return value; };
  const db = { prepare: () => ({ get: answer({ v: 1 }), all: answer([{ v: 1 }]), run: answer({ changes: 1, lastInsertRowid: 0 }) }),
    exec: answer(undefined), tx: async (fn: (db: Db) => Promise<unknown>) => { now += 1; most = Math.max(most, now); try { return await fn(db); } finally { now -= 1; } } } as unknown as Db;
  const narrow = laneDb(db, lane(3));
  const all = await Promise.all(Array.from({ length: 12 }, (_, i) => narrow.prepare("SELECT ?").all(i)));
  assert.equal(most, 3);
  assert.equal(all.length, 12);
  assert.deepEqual(asked.map(([n]) => n), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  most = 0;
  assert.deepEqual(await narrow.tx(async (tx) => tx.prepare("SELECT 1").get()), { v: 1 }, "what a transaction asks needs no second place");
  assert.equal(most, 2);
});
