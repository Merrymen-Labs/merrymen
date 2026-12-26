/** One public answer for everybody: read once, kept a little, and honest about its age. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { postgresAnswered } from "../../../worker/src/pg-heard";
import { sharedAnswer, sharedAnswers, type SharedRules } from "./shared-answer";

/** A reading a test can hold open, and a clock it can move. */
function bench(over: Partial<SharedRules<string>> = {}) {
  const b = {
    t: 1_000_000, reads: 0,
    next: async (): Promise<string> => `read ${b.reads}`,
    later(ms: number) { b.t += ms; },
  };
  const answer = sharedAnswer<string>({
    read: () => { b.reads += 1; return b.next(); },
    ok: (v) => !v.startsWith("unread"),
    freshMs: 1_000, staleMs: 5_000, keepMs: 60_000, waitMs: 40, hangMs: 10_000, now: () => b.t, ...over,
  });
  return Object.assign(b, { answer });
}
/** Let what has been started run on to its end. */
const settle = () => new Promise<void>((done) => setImmediate(done));

test("a hundred who ask at once are one reading", async () => {
  const b = bench();
  const all = await Promise.all(Array.from({ length: 100 }, () => b.answer.get()));
  assert.equal(b.reads, 1);
  assert.ok(all.every((one) => one.value === "read 1" && one.state === "fresh"));
});

test("fresh is served as it is; a little later it is served at once while one new reading runs", async () => {
  const b = bench();
  await b.answer.get();
  b.later(999);
  assert.deepEqual(await b.answer.get(), { value: "read 1", ageMs: 999, state: "fresh" });
  assert.equal(b.reads, 1);
  b.later(1_000);
  let finish!: (v: string) => void;
  b.next = () => new Promise<string>((done) => { finish = done; });
  const stale = await Promise.all([b.answer.get(), b.answer.get(), b.answer.get()]);
  assert.ok(stale.every((one) => one.value === "read 1" && one.state === "stale" && one.ageMs === 1_999), JSON.stringify(stale));
  assert.equal(b.reads, 2, "one new reading, however many asked");
  finish("read 2");
  await settle();
  assert.deepEqual(await b.answer.get(), { value: "read 2", ageMs: 0, state: "fresh" });
});

test("a reading that failed is never kept: the last good answer stands and says how old it is", async () => {
  for (const fails of [async () => { throw new Error("away"); }, async () => "unread: none"]) {
    const b = bench();
    await b.answer.get();
    b.later(20_000);
    b.next = fails;
    assert.deepEqual(await b.answer.get(), { value: "read 1", ageMs: 20_000, state: "old" });
    b.later(41_000);
    b.next = fails;
    assert.equal((await b.answer.get()).state, "unread", "after `keepMs` it is no longer said");
    b.later(20_000);
    b.next = async () => "back";
    assert.deepEqual(await b.answer.get(), { value: "back", ageMs: 0, state: "fresh" }, "one good reading ends it for everybody");
  }
});

test("with nothing good to serve, what the failed reading itself said is there, and that it is unread", async () => {
  const b = bench();
  b.next = async () => "unread: names without prices";
  assert.deepEqual(await b.answer.get(), { value: "unread: names without prices", ageMs: 0, state: "unread" });
  const c = bench();
  c.next = async () => { throw new Error("away"); };
  assert.deepEqual(await c.answer.get(), { value: null, ageMs: 0, state: "unread" });
});

test("a failure is asked again at once; from the second on there is a rest, and it grows", async () => {
  const b = bench();
  b.next = async () => { throw new Error("away"); };
  await b.answer.get();
  await b.answer.get();
  assert.equal(b.reads, 2, "the first failure may be chance");
  for (let i = 0; i < 50; i += 1) await b.answer.get();
  assert.equal(b.reads, 2, "fifty pages do not knock fifty times");
  b.later(1_250);
  await b.answer.get();
  assert.equal(b.reads, 3, "after at most a second and a quarter it is tried again");
  b.later(1_250);
  await b.answer.get();
  assert.equal(b.reads, 3, "the next rest is longer");
  for (let i = 0; i < 40; i += 1) { b.later(18_750); await b.answer.get(); }
  assert.equal(b.reads, 43, "and it never grows past fifteen seconds and a quarter of that");
  b.next = async () => "back";
  b.later(18_750);
  assert.equal((await b.answer.get()).value, "back");
  b.later(6_000);
  b.next = async () => { throw new Error("away"); };
  await b.answer.get();
  await b.answer.get();
  assert.equal(b.reads, 46, "a good reading in between and the count starts again");
});

test("nobody waits longer than `waitMs`, and the slow reading serves whoever asks next", async () => {
  const b = bench();
  let finish!: (v: string) => void;
  b.next = () => new Promise<string>((done) => { finish = done; });
  const began = performance.now();
  assert.deepEqual(await b.answer.get(), { value: null, ageMs: 0, state: "unread" });
  assert.ok(performance.now() - began < 400, "it did not wait for the reading's end");
  b.later(3_000);
  finish("slow, and good");
  await settle();
  assert.deepEqual(await b.answer.get(), { value: "slow, and good", ageMs: 3_000, state: "fresh" }, "its age counts from when it began");
  assert.equal(b.reads, 1);
});

test("our own database, busy with others, is waited for by those who have nothing else to look at", async () => {
  const b = bench({ ours: true });
  const others = setInterval(postgresAnswered, 5);
  try {
    b.next = () => new Promise<string>((done) => setTimeout(done, 400, "late, and good"));
    assert.deepEqual(await b.answer.get(), { value: "late, and good", ageMs: 0, state: "fresh" });
    b.later(20_000);
    b.next = () => new Promise<string>(() => {});
    assert.equal((await b.answer.get()).state, "old", "whoever has an older answer is given that one, soon");
  } finally {
    clearInterval(others);
  }
  const c = bench({ ours: true });
  c.next = () => new Promise<string>(() => {});
  assert.equal((await c.answer.get()).state, "unread", "one that says nothing to anybody is not waited for");
});

test("a reading that never ends is given up, another starts, and what it says late is dropped", async () => {
  const b = bench();
  let finish!: (v: string) => void;
  b.next = () => new Promise<string>((done) => { finish = done; });
  await b.answer.get();
  b.later(9_999);
  await b.answer.get();
  assert.equal(b.reads, 1, "still waited for");
  b.later(1);
  b.next = async () => "the second";
  assert.equal((await b.answer.get()).value, "the second");
  assert.equal(b.reads, 2);
  finish("the first, much too late");
  await settle();
  assert.equal((await b.answer.get()).value, "the second");
});

test("`forget` drops what is kept, and what a reading begun before it would have said", async () => {
  const b = bench();
  await b.answer.get();
  let finish!: (v: string) => void;
  b.later(2_000);
  b.next = () => new Promise<string>((done) => { finish = done; });
  await b.answer.get(); // stale, and a reading is under way
  b.answer.forget();
  finish("read before it was forgotten");
  await settle();
  b.next = async () => "read afterwards";
  assert.deepEqual(await b.answer.get(), { value: "read afterwards", ageMs: 0, state: "fresh" });
});

test("whoever was waiting when it was dropped is given the next reading, not the dropped one and not nothing", async () => {
  const b = bench({ waitMs: 2_000 });
  let finish!: (v: string) => void;
  b.next = () => new Promise<string>((done) => { finish = done; });
  const waiting = [b.answer.get(), b.answer.get()];
  await settle();
  const old = finish;
  b.next = async () => "after";
  b.answer.forget();
  const got = await Promise.all(waiting);
  assert.deepEqual(got.map((one) => [one.value, one.state]), [["after", "fresh"], ["after", "fresh"]]);
  assert.equal(b.reads, 2);
  old("before");
  await settle();
  assert.equal((await b.answer.get()).value, "after");
});

test("a question with a subject is kept for each subject, and asking for made-up ones cannot fill the memory", async () => {
  const asked: string[] = [];
  const pages = sharedAnswers<string>({
    read: async (key) => { asked.push(key); return `page of ${key}`; },
    ok: () => true, freshMs: 60_000, staleMs: 60_000, keepMs: 60_000, max: 3,
  });
  const [a, b] = await Promise.all([pages.get("a"), pages.get("b"), pages.get("a")]);
  assert.equal(a.value, "page of a");
  assert.equal(b.value, "page of b");
  assert.deepEqual(asked, ["a", "b"], "each subject once");
  await pages.get("c");
  await pages.get("a"); // asked for again: now b is the one longest ago
  await pages.get("d");
  assert.equal(pages.size(), 3);
  await pages.get("a");
  assert.deepEqual(asked, ["a", "b", "c", "d"], "a was still there");
  await pages.get("b");
  assert.deepEqual(asked, ["a", "b", "c", "d", "b"], "b had gone");
  pages.forget();
  assert.equal(pages.size(), 0);
});
