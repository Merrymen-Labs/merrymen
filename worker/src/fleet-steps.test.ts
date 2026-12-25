import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { FleetSteps } from "./fleet-steps";

const T0 = 1_800_000_000_000;
function fixture() {
  const said: string[] = [];
  const clock = { at: T0 };
  return { said, clock, steps: new FleetSteps((l) => said.push(l), () => clock.at) };
}
const never = () => new Promise<void>(() => {});

describe("one step of a pass", () => {
  it("THAT THROWS IS SAID AND THE NEXT ONE RUNS, whether it throws at once or later", async () => {
    const { steps, said } = fixture(), ran: string[] = [];
    assert.equal(await steps.run("a", () => { throw new Error("no disk"); }), "failed");
    assert.equal(await steps.run("b", async () => { await sleep(1); throw new Error("no database"); }, 1_000), "failed");
    assert.equal(await steps.run("c", () => { ran.push("c"); }), "done");
    assert.deepEqual(ran, ["c"]);
    assert.deepEqual(said, [
      "[alert] a: failed — no disk — the rest of the pass goes on without it",
      "[alert] b: failed — no database — the rest of the pass goes on without it",
    ]);
    assert.deepEqual(steps.troubles().map((t) => [t.step, t.why, t.since]), [["a", "failed", T0 / 1000], ["b", "failed", T0 / 1000]]);
  });

  it("THAT DOES NOT ANSWER IS LEFT BEHIND AFTER ITS LIMIT, and is not started a second time beside itself", async () => {
    const { steps, said } = fixture();
    let started = 0, finish!: () => void;
    const slow = () => { started += 1; return new Promise<void>((r) => (finish = r)); };
    const at = Date.now();
    assert.equal(await steps.run("news", slow, 40), "late");
    assert.ok(Date.now() - at < 2_000);
    assert.equal(await steps.run("news", slow, 40), "under-way");
    assert.equal(started, 1);
    assert.deepEqual(steps.troubles().map((t) => [t.step, t.why]), [["news", "late"]]);
    finish();
    await sleep(1);
    assert.deepEqual(steps.troubles(), []);
    assert.match(said.at(-1)!, /^news: works again/);
    assert.equal(await steps.run("news", () => {}, 40), "done");
  });

  it("the same trouble is said once, again after half an hour, at once when it is another one, and when it is over; and it keeps the time it began", async () => {
    const { steps, said, clock } = fixture();
    const failing = (why: string) => steps.run("news", () => { throw new Error(why); });
    for (let i = 0; i < 20; i++) { await failing("refused"); clock.at += 15_000; }
    assert.equal(said.length, 1);
    clock.at = T0 + 31 * 60_000;
    await failing("refused");
    assert.equal(said.length, 2);
    await failing("gone");
    assert.equal(said.length, 3);
    assert.deepEqual(steps.troubles(), [{ step: "news", why: "failed", since: T0 / 1000 }]);
    await steps.run("news", () => {});
    assert.equal(said.at(-1), "news: works again");
    assert.deepEqual(steps.troubles(), []);
  });

  it("the one waited for to its end is watched for movement, not for how long it takes", async () => {
    const { steps, clock } = fixture();
    assert.equal(steps.still(), null, "between two steps nothing stands still");
    void steps.run("the running set", never);
    clock.at += 5 * 60_000;
    assert.deepEqual(steps.still(), { step: "the running set", ms: 300_000 });
    steps.moved();
    clock.at += 20_000;
    assert.deepEqual(steps.still(), { step: "the running set", ms: 20_000 });
  });

  it("one with a limit is never the one waited for", async () => {
    const { steps, clock } = fixture();
    const news = steps.run("news", never, 30);
    clock.at += 60_000;
    assert.equal(steps.still(), null);
    await news;
  });

  it("after a step that failed nothing stands still", async () => {
    const { steps, clock } = fixture();
    await steps.run("copies", () => { throw new Error("x"); });
    clock.at += 60_000;
    assert.equal(steps.still(), null);
  });
});
