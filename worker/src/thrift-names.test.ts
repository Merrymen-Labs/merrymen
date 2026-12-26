/** What coins call themselves (thrift-names.ts): one question for all, kept an hour, nobody waits, and unread is null. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { readNames, ThriftNames, type ReadNames } from "./thrift-names";

const at = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as `0x${string}`;
const HOUR = 3_600_000, MINUTE = 60_000;
/** The reading that was started has answered. */
const answered = () => new Promise((done) => setImmediate(done));

/** A reader that says "C1/Coin 1" and so on, keeps what it was asked, and can fail, name nothing or never answer. */
function asked(over: { fail?: boolean; none?: ReadonlySet<string>; hang?: boolean } = {}) {
  const questions: string[][] = [], state = { ...over, word: "Coin" };
  const read: ReadNames = async (tokens) => {
    questions.push([...tokens]);
    if (state.hang) return new Promise(() => { /* never */ });
    if (state.fail) throw new Error("no answer");
    return tokens.map((t) => (state.none?.has(t) ? null : { symbol: `C${Number(t)}`, name: `${state.word} ${Number(t)}` }));
  };
  let now = 0;
  const names = new ThriftNames(read, () => now);
  return { questions, state, later: (ms: number) => { now += ms; }, say: (...tokens: `0x${string}`[]) => { const said = names.of(tokens); return tokens.map((t) => said(t)); } };
}

test("the first look has no answer yet, the next one has them all from one question", async () => {
  const { say, questions, later } = asked(), mixed = "0x00000000000000000000000000000000000000Ab" as const;
  assert.deepEqual(say(at(1), at(2), at(1), mixed), [undefined, undefined, undefined, undefined]);
  say(at(1), at(2), mixed);
  await answered();
  assert.deepEqual(say(at(1), mixed), [{ symbol: "C1", name: "Coin 1" }, { symbol: "C171", name: "Coin 171" }]);
  assert.deepEqual(questions, [[at(1), at(2), mixed.toLowerCase()]], "one at a time, and each coin once");
  later(HOUR - 1);
  say(at(1), at(3));
  await answered();
  assert.deepEqual(questions[1], [at(3)]);
});

test("an answer stands while it is asked again after an hour, and then the new one does", async () => {
  const { say, state, later } = asked();
  say(at(1));
  await answered();
  later(HOUR);
  state.word = "United States Dollar";
  assert.equal(say(at(1))[0]?.name, "Coin 1");
  await answered();
  assert.equal(say(at(1))[0]?.name, "United States Dollar 1");
});

test("what could not be read is null, and is asked again after five minutes", async () => {
  for (const over of [{ fail: true }, { none: new Set([at(1)]) }]) {
    const { say, questions, state, later } = asked(over);
    say(at(1));
    await answered();
    assert.deepEqual(say(at(1)), [null]);
    later(5 * MINUTE - 1);
    assert.deepEqual([say(at(1)), questions.length], [[null], 1]);
    later(1);
    Object.assign(state, { fail: false, none: undefined });
    say(at(1));
    await answered();
    assert.equal(say(at(1))[0]?.symbol, "C1");
  }
});

test("a question that is never answered holds nobody up, and is given up after a minute", async () => {
  const { say, questions, state, later } = asked({ hang: true });
  assert.deepEqual(say(at(1)), [undefined]);
  later(MINUTE - 1);
  say(at(1));
  await answered();
  assert.equal(questions.length, 1);
  later(1);
  state.hang = false;
  say(at(1));
  await answered();
  assert.equal(say(at(1))[0]?.symbol, "C1");
});

test("the reading: symbol and name of each, and null where one of them is missing", async () => {
  const calls: { address: string; functionName: string }[] = [];
  const ok = (result: unknown) => ({ status: "success", result }), no = { status: "failure", error: new Error("reverted") };
  const client = { multicall: async (o: { contracts: { address: string; functionName: string }[] }) => { if (o.contracts.length === 2) return [no, no]; calls.push(...o.contracts); return [ok("CHUMP"), ok("Chump"), ok("X"), no, no, ok("Y"), ok("L".repeat(5_000)), ok("")]; } };
  const said = await readNames(() => client as never)([at(1), at(2), at(3), at(4)]);
  assert.deepEqual(calls.map((c) => `${Number(c.address)}.${c.functionName}`), ["1.symbol", "1.name", "2.symbol", "2.name", "3.symbol", "3.name", "4.symbol", "4.name"]);
  assert.deepEqual(said.slice(0, 3), [{ symbol: "CHUMP", name: "Chump" }, null, null]);
  assert.deepEqual([said[3]!.symbol.length, said[3]!.name], [160, ""]);
});

test("a contract that burns the gas of the question costs only itself its name", async () => {
  const BAD = at(0xbad), asked: number[] = [];
  const ok = (result: string) => ({ status: "success", result }), no = { status: "failure", error: new Error("out of gas") };
  const client = { multicall: async ({ contracts }: { contracts: { address: string }[] }) => { asked.push(contracts.length / 2); return contracts.map((c) => (contracts.some((x) => x.address === BAD) ? no : ok(`C${Number(c.address)}`))); } };
  assert.deepEqual(await readNames(() => client as never)([at(1), BAD, at(2)]), [{ symbol: "C1", name: "C1" }, null, { symbol: "C2", name: "C2" }]);
  assert.deepEqual(asked, [3, 1, 1, 1], "all at once, and then each that said nothing, once");
  // A question nobody answers at all is still nobody's name, and no more than one question a coin.
  asked.length = 0;
  const dead = { multicall: async ({ contracts }: { contracts: unknown[] }) => { asked.push(contracts.length / 2); if (contracts.length === 2) throw new Error("429"); return contracts.map(() => no); } };
  assert.deepEqual(await readNames(() => dead as never)([at(1), at(2)]), [null, null]);
  assert.deepEqual(asked, [2, 1, 1]);
});
