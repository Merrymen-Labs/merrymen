/** Nobody waits longer than this. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { budget, within } from "./within";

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

test("the parts of one page share one wait, and none is left with nothing", async () => {
  const left = budget(200);
  assert.ok(left() <= 300 && left(1_000) <= 300);
  const wide = budget(10_000);
  assert.equal(wide(), 1_500);
  assert.equal(wide(1_900), 1_900);
  await soon(null, 20);
  assert.equal(budget(0)(), 300);
});
