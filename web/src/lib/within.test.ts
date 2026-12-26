/** Nobody waits longer than this. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { postgresAnswered } from "../../../worker/src/pg-heard";
import { budget, whileItAnswers, within } from "./within";

const never = new Promise<string>(() => {});
const soon = <T,>(value: T, ms = 5) => new Promise<T>((done) => setTimeout(done, ms, value));

test("what comes in time is the answer, and what does not is said by `late`", async () => {
  assert.equal(await within(200, soon("read"), () => "late"), "read");
  const began = performance.now();
  assert.equal(await within(30, never, () => null), null);
  assert.ok(performance.now() - began < 300);
});

test("a failure is a failure, in time; afterwards it is nobody's news", async () => {
  await assert.rejects(within(200, Promise.reject(new Error("refused")), () => null), /refused/);
  let unheard = 0;
  const heard = () => { unheard += 1; };
  process.on("unhandledRejection", heard);
  try {
    const failsLate = new Promise<string>((_, no) => setTimeout(() => no(new Error("refused later")), 20));
    assert.equal(await within(5, failsLate, () => "late"), "late");
    await soon(null, 40);
    assert.equal(unheard, 0);
  } finally {
    process.off("unhandledRejection", heard);
  }
});

test("an answer that cannot be given without it says so by throwing", async () => {
  await assert.rejects(within(5, never, () => { throw new Error("too late"); }), /too late/);
});

test("a database that is only busy is waited for, one that says nothing is not, and nobody waits for ever", async () => {
  const began = performance.now();
  assert.equal(await whileItAnswers(60, never, () => "silent"), "silent");
  assert.ok(performance.now() - began < 2_000);
  const others = setInterval(postgresAnswered, 5);
  try {
    assert.equal(await whileItAnswers(60, soon("read", 400), () => "silent"), "read", "answers went on coming back to others");
    assert.equal(await whileItAnswers(60, never, () => "silent", 300), "silent");
  } finally {
    clearInterval(others);
  }
});

test("only an answer of the database is a sign of life: a read of somebody else that ended by saying it could not is none", async () => {
  const began = performance.now();
  const others = setInterval(() => void whileItAnswers(60, Promise.resolve("could not be read"), () => "silent"), 5);
  try {
    assert.equal(await whileItAnswers(60, never, () => "silent", 5_000), "silent");
    assert.ok(performance.now() - began < 2_000);
  } finally {
    clearInterval(others);
  }
});

test("a process that had no time to look has not heard a silence", async () => {
  const work = soon("read", 320);
  const got = whileItAnswers(60, work, () => "silent");
  for (const until = performance.now() + 300; performance.now() < until;) { /* busy with somebody else's page */ }
  assert.equal(await got, "read");
});

test("the parts of one page share one wait, and none is left with nothing", async () => {
  const left = budget(200);
  assert.ok(left() <= 300 && left(1_000) <= 300);
  const wide = budget(10_000);
  assert.equal(wide(), 1_500);
  assert.equal(wide(1_900), 1_900);
  await soon(null, 20);
  assert.equal(budget(0)(), 300);
});
