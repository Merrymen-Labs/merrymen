/** What an order would have got, and the one door to the venue. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { MINUTE } from "./calendar";
import { eat, order } from "./desk";
import { Venue, type Heard } from "./venue";
import { FakeWorld, reply } from "./world-fixture";

const BOOK = { asks: [[100, 1], [100, 0.5], [101, 1], [102.01, 5]] as [number, number][], bids: [[99, 2], [97, 1], [96, 9]] as [number, number][] };
test("an order is filled level by level, only with what is there and nothing much worse than the best price", () => {
  assert.deepEqual(eat(BOOK, "buy", 2, 2), { got: [[100, 1.5], [101, 0.5]], filled: 2 });
  assert.deepEqual(eat(BOOK, "buy", 9, 2), { got: [[100, 1.5], [101, 1]], filled: 2.5 });
  assert.deepEqual(eat(BOOK, "sell", 9, 2), { got: [[99, 2]], filled: 2 });
  assert.deepEqual(eat({ asks: [], bids: [] }, "buy", 1, 2), { got: [], filled: 0 });
});
test("an order is a whole number of the venue's steps, and none below its smallest", () => {
  const m = { step: 2, least: 0.05, leastUsd: 10 };
  assert.deepEqual(order(1, -0.504, m, 100), { side: "sell", size: 1.5 });
  assert.equal(order(0, 0.09, m, 100), null);
  assert.equal(order(0, 0.04, m, 1_000), null);
  assert.equal(order(1, 1.001, m, 1e6), null);
});

const world = (answer: (n: number, at: number) => { status?: number; cache?: string; date?: number; body?: object }) => {
  const w = new FakeWorld(Date.UTC(2027, 0, 5), { price: () => 100 });
  let n = 0;
  w.fetch = (async () => { const at = w.now(); w.asked.push({ url: "", at }); await w.sleep(100); const { status = 200, cache = "Miss", date = w.now(), body = { code: 200, asks: [], bids: [] } } = answer(n++, at); return reply(body, status, { "x-cache": cache, date: new Date(date).toUTCString() }); }) as unknown as typeof fetch;
  return w;
};
test("never more than eleven questions in a minute nor 340 in an hour, and an order's goes first", async () => {
  const w = world(() => ({})), v = new Venue(w), order: string[] = [];
  for (let k = 0; k < 400; k++) void v.ask(`a${k}`).then(() => order.push("a"));
  void v.ask("b", { rank: 0 }).then(() => order.push("b"));
  await w.until(w.now() + 90 * MINUTE, new Promise(() => {}));
  const most = (span: number) => Math.max(...w.asked.map((x, i) => w.asked.slice(i).filter((y) => y.at < x.at + span).length));
  assert.deepEqual([order.length, order.indexOf("b") <= 1, most(MINUTE), most(60 * MINUTE)], [401, true, 11, 340]);
});
test("when the venue has had enough, it is left alone for a minute", async () => {
  const w = world((n) => (n === 0 ? { status: 429, body: { code: 23000 } } : {})), v = new Venue(w), heard: Heard[] = [];
  await w.until(w.now() + 5 * MINUTE, v.ask("a").then((h) => heard.push(h)));
  assert.equal(heard.length, 1);
  assert.ok(w.asked[1]!.at - w.asked[0]!.at >= MINUTE);
});
test("a stored book from before the decision does not count", async () => {
  const since = Date.UTC(2027, 0, 5) + 400, w = world((n) => (n < 2 ? { cache: "Hit from cloudfront", date: since - 1_400 } : { cache: "Hit from cloudfront", date: since + 3_600 })), v = new Venue(w);
  let sent = 0;
  await w.until(w.now() + MINUTE, v.book(1, since).then((b) => { sent = b.sent; assert.equal(b.stored, true); }));
  assert.ok(w.asked.length >= 3 && sent > since);
  const old = world(() => ({ cache: "Hit from cloudfront", date: since - 1_400 }));
  await assert.rejects(old.until(old.now() + MINUTE, new Venue(old).book(1, since)), /only books from before the decision/);
});
test("a new book of yesterday, or with a clock of ours that is wrong, does not count", async () => {
  for (const off of [-24 * 60, -10 / 60, 10 / 60, 60]) {
    const w = world((_, at) => ({ date: at + off * MINUTE }));
    await assert.rejects(w.until(w.now() + 2 * MINUTE, new Venue(w).book(1, w.now())), /our clock is wrong/);
  }
  const w = world((_, at) => ({ date: at - 2_000 }));
  let got = false;
  await w.until(w.now() + MINUTE, new Venue(w).book(1, w.now()).then(() => { got = true; }));
  assert.ok(got);
});
