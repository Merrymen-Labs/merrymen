/**
 * An agent that should run and does not is said to be down, whatever the
 * reason is, and one that dies again and again is not one that runs.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DOWN_AFTER_SEC, WorkersDown } from "./fleet-down";

const T = 1_798_000_000;
const A = "0xa", B = "0xb";

describe("who should run and does not", () => {
  it("IS DOWN AFTER TEN MINUTES, since the first look that did not find it running", () => {
    const w = new WorkersDown();
    w.meant([A, B]);
    const up = (t: string) => t === B;
    assert.deepEqual(w.look(up, T), []);
    assert.deepEqual(w.look(up, T + DOWN_AFTER_SEC - 1), [], "a start takes a while");
    assert.deepEqual(w.look(up, T + DOWN_AFTER_SEC), [{ tenant: A, since: T, why: "down", deaths: 0 }]);
    assert.deepEqual(w.look(() => true, T + DOWN_AFTER_SEC + 15), []);
    assert.deepEqual(w.look(up, T + DOWN_AFTER_SEC + 30), [], "a new one begins anew");
  });

  it("nobody is down who is not meant to run", () => {
    const w = new WorkersDown();
    w.meant([A]);
    w.look(() => false, T);
    w.death(A, T);
    w.meant([]);
    assert.deepEqual(w.look(() => false, T + 9_999), []);
    w.meant([A]);
    assert.deepEqual(w.look(() => false, T + 10_000), [], "and one that comes back has the same time as everybody");
    assert.equal(w.size, 1);
  });

  it("ONE THAT DIES EVERY FEW MINUTES IS CRASHING, though it runs whenever it is looked at", () => {
    const w = new WorkersDown();
    w.meant([A]);
    for (const at of [0, 300, 600]) { w.death(A, T + at); assert.deepEqual(w.look(() => true, T + at + 90), []); }
    w.death(A, T + 900);
    assert.deepEqual(w.look(() => true, T + 990), [{ tenant: A, since: T, why: "crashing", deaths: 4 }]);
    assert.deepEqual(w.look(() => true, T + 3_600), [], "an hour later there are three left");
  });

  it("says once that somebody is back", () => {
    const w = new WorkersDown();
    w.meant([A, B]);
    w.look(() => false, T);
    assert.deepEqual(w.back(w.look(() => false, T + DOWN_AFTER_SEC)), []);
    assert.deepEqual(w.back(w.look((t) => t === A, T + DOWN_AFTER_SEC + 15)), [A]);
    assert.deepEqual(w.back(w.look((t) => t === A, T + DOWN_AFTER_SEC + 30)), []);
  });
});
