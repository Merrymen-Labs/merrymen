import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { linkStudio } from "./link-studio";

const S = { keep: 2, queue: 3, wait: 60, work: 90 }, soon = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
test("the same picture asked for by many is painted once, and then kept", async () => {
  let n = 0; const ask = linkStudio<string>(async (w) => { n++; await soon(5); return Buffer.from(w); }, S);
  const all = await Promise.all(["a", "a", "a"].map((k) => ask(k, "Robin"))); assert.deepEqual(all.map(String), ["Robin", "Robin", "Robin"]); await ask("a", "Robin"); assert.equal(n, 1);
});
test("one at a time, and who finds too many waiting is told so at once", async () => {
  let now = 0, most = 0; const ask = linkStudio<string>(async (w) => { most = Math.max(most, ++now); await soon(5); now--; return Buffer.from(w); }, S);
  const all = await Promise.all(["a", "b", "c", "d"].map((k) => ask(k, k))); assert.deepEqual(all.map((b) => b && String(b)), ["a", "b", "c", null]); assert.equal(most, 1); assert.equal(String(await ask("d", "d")), "d", "and afterwards there is room again");
});
test("only the last few are kept, and what is asked for stays longest", async () => {
  const made: string[] = [], ask = linkStudio<string>(async (w) => { made.push(w); return Buffer.from(w); }, S);
  for (const k of ["a", "b", "a", "c", "a", "b"]) await ask(k, k); assert.deepEqual(made, ["a", "b", "c", "b"]);
});
test("a painter that fails has no picture, says so in the log, and may try again", async (t) => {
  const said = mock.method(console, "warn", () => {}); t.after(() => said.mock.restore()); let n = 0; const ask = linkStudio<string>(async (w) => { if (!n++) throw new Error("no brush"); return Buffer.from(w); }, S);
  assert.equal(await ask("a", "a"), null); assert.match(String(said.mock.calls[0]!.arguments[0]), /no brush/); assert.equal(String(await ask("a", "a")), "a");
});
test("nobody waits for a slow one, which is finished for the next who asks; one that never ends holds nobody up", async () => {
  let n = 0; const until: number[] = [], ask = linkStudio<string>(async (w, end) => { until.push(end - performance.now()); if (!n++) await soon(75); else if (w === "never") await new Promise(() => {}); return Buffer.from(w); }, S);
  assert.equal(await ask("a", "a"), null); await soon(30); assert.equal(String(await ask("a", "a")), "a"); assert.equal(n, 1); assert.ok(until[0]! > 60 && until[0]! <= 90, "the painter is told when to stop");
  assert.equal(await ask("b", "never"), null); await soon(50); assert.equal(String(await ask("c", "c")), "c");
});
test("who had enough painted gets no new one, and still has every one that is kept or on its way", async () => {
  let n = 0, left = 2; const ask = linkStudio<string>(async (w) => { n++; await soon(5); return Buffer.from(w); }, S), may = () => left-- > 0;
  assert.equal(String(await ask("a", "a", may)), "a"); assert.deepEqual((await Promise.all([ask("b", "b", may), ask("b", "b", may)])).map(String), ["b", "b"]);
  assert.equal(await ask("c", "c", may), null); assert.equal(String(await ask("a", "a", may)), "a"); assert.equal(n, 2); assert.equal(String(await ask("c", "c")), "c", "somebody else has it painted");
});
