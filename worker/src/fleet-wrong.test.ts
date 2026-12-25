import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gather, OutsideView, outsideOf, readsBudget, together, USES, WRONG_WHY, wrongJson, wrongOf, WrongSince, type Wrong, type WrongList } from "./fleet-wrong";

const T = 1_800_000_000;
const row = (w: unknown) => ({ role: "orchestrator", beat_at: T, wrong: typeof w === "string" ? w : JSON.stringify(w) });

describe("the list, there and back", () => {
  it("EVERY WORD THAT CAN BE WRITTEN CAN BE READ, and says nothing but itself", () => {
    const list = Object.entries(WRONG_WHY).flatMap(([what, whys]) => whys.map((why, i) => ({ what, why, level: i % 2 ? "bad" : "watch", since: T + i, n: i + 1 })) as Wrong[]);
    const uses = { chain: "public", coinData: "chain", model: "second", diskUsedPct: 41 } as const;
    assert.deepEqual(wrongOf(row(wrongJson({ list, uses }, T))), { list, uses });
    for (const w of list) assert.match(`${w.what} ${w.why}`, /^[a-z-]+ [a-z-]+$/, "a word, never a sentence or a number");
    for (const set of Object.values(USES)) for (const word of set) assert.match(word, /^[a-z]+$/);
  });

  it("NOTHING ELSE COMES THROUGH: no address, no sentence, no message of somebody else's", () => {
    const secret = "0x00000000000000000000000000000000000000a1";
    const got = wrongOf(row({
      v: 1, at: T, extra: secret,
      list: [
        { what: "chain", level: "bad", since: T, why: `refused for ${secret}`, note: secret, n: 2 },
        { what: secret, level: "bad", since: T, why: "down" },
        { what: "constructor", level: "watch", since: T, why: "down" },
        { what: "disk", level: "loud", since: T, why: "full" }, { what: "disk", level: "bad", since: -1, why: "full" }, { what: "disk", level: "bad", since: "1800000000", why: "full" },
        null, 7, "disk", ["disk"],
        { what: "agents", level: "watch", since: T, why: "down", n: 1.5 },
      ],
      uses: { chain: secret, coinData: "public", model: 3, diskUsedPct: 140, key: secret },
    }))!;
    assert.deepEqual(got, {
      list: [
        { what: "chain", level: "bad", since: T, why: "unknown", n: 2 },
        // A newer worker's word: this build cannot say what it is, and still sees that it is bad.
        { what: "other", level: "bad", since: T, why: "unknown" }, { what: "other", level: "watch", since: T, why: "unknown" },
        { what: "agents", level: "watch", since: T, why: "down" },
      ],
      uses: { coinData: "public" },
    });
    assert.ok(!JSON.stringify(got).includes("0x"));
  });

  it("a row that says nothing is not one that says all is well", () => {
    for (const nothing of [null, undefined, "", "{", "[]", "null", "{}", '{"list":3}', 5]) assert.equal(wrongOf({ beat_at: T, wrong: nothing }), null, String(nothing));
    assert.equal(wrongOf({ beat_at: T }), null, "an older worker's row has no such column");
    assert.deepEqual(wrongOf(row({ v: 1, at: T, list: [] })), { list: [], uses: {} });
    assert.deepEqual(wrongOf({ ...row({ v: 1, at: T, list: [] }), beat_at: String(T) }), { list: [], uses: {} }, "Postgres gives a BIGINT as text");
    assert.equal(wrongOf(row({ v: 1, at: T, list: [], pad: "x".repeat(20_000) })), null);
    assert.equal(wrongOf({ ...row({ v: 1, at: T, list: [] }), beat_at: T + 60 }), null, "the beat is an older worker's, the list is what a newer one left there");
  });
});

describe("one agent's own view", () => {
  it("keeps the time a trouble began while it is met again, forgets it when it works, and after six hours without a word", () => {
    let now = T;
    const v = new OutsideView(() => now);
    v.wrong("fee-payer", "refused");
    now += 3_600;
    v.wrong("fee-payer", "own-eth");
    v.wrong("chain", "on-reserve");
    v.uses({ chain: "public" });
    assert.deepEqual(v.report(), { wrong: [{ what: "fee-payer", why: "own-eth", since: T }, { what: "chain", why: "on-reserve", since: T + 3_600 }], uses: { chain: "public" } });
    v.well("chain");
    now += 6 * 3_600 + 1;
    assert.deepEqual(v.report().wrong, []);
    v.wrong("fee-payer", "refused");
    assert.deepEqual(v.report().wrong, [{ what: "fee-payer", why: "refused", since: now }], "a new trouble, not the old one");
  });

  it("goes through the heartbeat file as words only; an older file says nothing", () => {
    const v = new OutsideView(() => T);
    v.wrong("model", "billing");
    v.uses({ model: "second" });
    assert.deepEqual(outsideOf(JSON.parse(JSON.stringify({ at: T, outside: v.report() }))), v.report());
    for (const old of [null, {}, { at: T }, { outside: 3 }, { outside: { wrong: "x" } }]) assert.deepEqual(outsideOf(old), { wrong: [], uses: {} });
  });
});

describe("what all agents say, as one list", () => {
  const says = (...wrong: Array<{ what: Wrong["what"]; why: Wrong["why"]; since: number }>) => ({ wrong, uses: {} });
  it("ONE AGENT'S TROUBLE IS THAT AGENT'S; what a quarter of them meet is ours", () => {
    const refused = (since: number) => says({ what: "fee-payer", why: "refused", since });
    const seven = (n: number) => gather(Array.from({ length: 7 }, (_, i) => (i < n ? refused(T - i) : says()))).list;
    assert.deepEqual(seven(0), []);
    assert.deepEqual(seven(1), [{ what: "fee-payer", level: "watch", since: T, why: "refused", n: 1 }]);
    assert.deepEqual(seven(2), [{ what: "fee-payer", level: "bad", since: T - 1, why: "refused", n: 2 }]);
    assert.deepEqual(gather([refused(T)]).list[0]!.level, "bad", "of one agent, one is all");
    assert.deepEqual(gather([]), { list: [], uses: {} });
  });
  it("what runs on its reserve is only to be watched, however many say it, and the word is the one most of them use", () => {
    const reserve = says({ what: "chain", why: "on-reserve", since: T }), gone = says({ what: "chain", why: "unreadable", since: T });
    assert.equal(gather([reserve, reserve, reserve]).list[0]!.level, "watch");
    assert.deepEqual([gather([gone, gone, reserve]).list[0]!.level, gather([gone, gone, reserve]).list[0]!.why], ["bad", "unreadable"]);
  });
  it("says what most of them use", () => {
    const uses = (chain: "house" | "public") => ({ wrong: [], uses: { chain } });
    assert.deepEqual(gather([uses("house"), uses("public"), uses("public")]).uses, { chain: "public" });
    // What was read of the chain is a sum, and nothing when nobody counts it.
    assert.equal(gather([{ wrong: [], uses: { chainReads: 1_500 } }, { wrong: [], uses: {} }, { wrong: [], uses: { chainReads: 700 } }]).uses.chainReads, 2_200);
    assert.deepEqual([wrongOf(row({ v: 1, at: T, list: [], uses: { chainReads: -1 } }))!.uses, wrongOf(row({ v: 1, at: T, list: [], uses: { chainReads: "9" } }))!.uses], [{}, {}]);
    // Everything there is more than one of, also what is added later.
    const all = Object.fromEntries(Object.entries(USES).map(([k, v]) => [k, v[0]]));
    assert.deepEqual(gather([{ wrong: [], uses: all }]).uses, all);
  });
});

it("the supervisor's own entries and the agents' become one for each thing: the worse level, the earlier time; bad ones first", () => {
  const agents: WrongList["list"] = [{ what: "chain", level: "watch", since: T, why: "on-reserve", n: 3 }, { what: "telegram", level: "watch", since: T, why: "revoked", n: 1 }];
  const own: WrongList["list"] = [{ what: "agents", level: "bad", since: T + 9, why: "down", n: 2 }, { what: "chain", level: "bad", since: T + 9, why: "unreadable" }];
  assert.deepEqual(together([agents, own]), [
    { what: "chain", level: "bad", since: T, why: "unreadable", n: 3 },
    { what: "agents", level: "bad", since: T + 9, why: "down", n: 2 },
    { what: "telegram", level: "watch", since: T, why: "revoked", n: 1 },
  ]);
  assert.deepEqual(together([]), []);
});

it("SINCE WHEN is kept over a restart of whoever writes it, and over a moment in which it worked", () => {
  const down = (since: number): Wrong => ({ what: "agents", level: "bad", since, why: "down", n: 7 });
  const before = new WrongSince();
  assert.equal(before.keep([down(T)], T)[0]!.since, T);
  const after = new WrongSince();
  after.seed([down(T)], T + 60);
  assert.equal(after.keep([down(T + 200)], T + 200)[0]!.since, T, "the new process saw it only now");
  after.keep([], T + 300);
  assert.equal(after.keep([down(T + 900)], T + 900)[0]!.since, T, "gone for ten minutes: the same one");
  assert.equal(after.keep([down(T + 3_000)], T + 3_000)[0]!.since, T + 3_000, "gone for more than fifteen: a new one");
  const late = new WrongSince();
  late.seed([down(T)], T);
  assert.equal(late.keep([down(T + 9_000)], T + 9_000)[0]!.since, T + 9_000, "a row that is hours old says nothing of now");
});

it("the chain reads of an hour have a budget: so many for each agent, or what the operator says", () => {
  assert.equal(readsBudget(10, {}), 60_000);
  assert.equal(readsBudget(0, {}), null, "nobody runs, nothing is expected");
  assert.equal(readsBudget(10, { MERRYMEN_RPC_HOURLY_BUDGET: "250000" }), 250_000);
  assert.equal(readsBudget(10, { MERRYMEN_RPC_HOURLY_BUDGET: "0" }), null);
  assert.equal(readsBudget(10, { MERRYMEN_RPC_HOURLY_BUDGET: "much" }), 60_000);
});
