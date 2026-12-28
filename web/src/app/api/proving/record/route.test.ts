/** The three records' public answer, asked of the real GET over the real tables. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { after, before, beforeEach, mock, test } from "node:test";
import { openTestInstall, type TestInstall } from "@/lib/route-testing";
import { readRecord } from "@/world/places/agents/record-read";
import { wrapSqlite } from "../../../../../../worker/src/db";
import { summary } from "../../../../../../worker/src/proving/record/answer";
import { FIRST, Ledger } from "../../../../../../worker/src/proving/record/lines";
import { fingerprint } from "../../../../../../worker/src/proving/record/rules";
import { makeRecordTables, saveLine, saveMemory } from "../../../../../../worker/src/proving/record/store";

let it: TestInstall, now = Date.UTC(2027, 0, 5, 12), GET: (req: Request) => Promise<Response>, LINES: typeof GET;
const T = now, ask = async (query = "") => { const r = await GET(new Request(`http://x/api/proving/record${query}`)); return { status: r.status, cache: r.headers.get("cache-control"), body: (await r.json()) as Record<string, unknown> }; };

before(async () => { it = await openTestInstall(); ({ GET } = await import("./route")); ({ GET: LINES } = await import("./lines/route")); });
after(() => { it.close(); mock.restoreAll(); });
beforeEach((t) => { now += 10 * 60_000; (t as { mock: typeof mock }).mock.timers.enable({ apis: ["Date"], now }); });

test("where nobody keeps a record it is off, and that is an answer", async () => {
  assert.deepEqual(await ask(), { status: 200, cache: "public, max-age=60, s-maxage=60, stale-while-revalidate=240", body: { on: false } });
});
test("a record that has begun is there with all the page asks for", async () => {
  const db = wrapSqlite(it.ledger), writes: Promise<void>[] = [];
  await makeRecordTables(db);
  const l = new Ledger("results", () => T, (row, s) => { const at = summary(s); writes.push((writes.at(-1) ?? Promise.resolve()).then(() => saveLine(db, row, at))); });
  l.open();
  l.add({ kind: "mark", px: {}, worth: { big: 990, small: 297, spy: 1_002, btc: 1_010 } });
  await Promise.all(writes);
  await saveMemory(db, "alive", "1", T + 60_000);
  const { status, body } = await ask(), account = (start: number, worth: number, fall = 0) => ({ start, worth, fall, trades: 0, cost: 0, funding: 0 }), at = new Date(T).toISOString();
  assert.equal(status, 200);
  assert.deepEqual(body, {
    on: true, at: new Date(T + 60_000).toISOString(), records: [{
      key: "results", number: 1, since: at, at, accounts: { big: account(1_000, 990, 0.01), small: account(300, 297, 0.01), spy: account(1_000, 1_002), btc: account(1_000, 1_010) }, rest: 0, rounds: 0, missed: 0, jumps: 0, dead: null, holds: [],
      curve: [{ at, big: 990, spy: 1_002, btc: 1_010 }], rules: fingerprint("results").slice(0, 16), last: { n: 2, hash: l.hash },
    }],
  });
  // The page reads just this answer: nothing of it may be lost on the way.
  const read = readRecord(body);
  assert.ok(read.state === "on");
  const [r, ...more] = read.book.records;
  assert.deepEqual([read.book.at, more.length, r!.id, r!.since, r!.at, r!.rounds, r!.missed, r!.jumps, r!.dead, r!.next, r!.rest], [T + 60_000, 0, "results.1", T, T, 0, 0, 0, null, null, 0]);
  assert.deepEqual([r!.big, r!.small, r!.spy, r!.btc], Object.values((body.records as { accounts: object }[])[0]!.accounts));
  assert.deepEqual([r!.holds, r!.curve, r!.rules, r!.last], [[], [{ at: T, big: 990, spy: 1_002, btc: 1_010 }], fingerprint("results").slice(0, 16), { n: 2, hash: l.hash }]);
});
test("every line is there to be read, and leads to the fingerprint the page shows", async () => {
  const lines = async (query: string) => { const r = await LINES(new Request(`http://x/api/proving/record/lines?${query}`)); return { status: r.status, text: await r.text() }; };
  const { status, text } = await lines("record=results&number=1"), all = text.trimEnd().split("\n"), last = ((await ask()).body.records as { last: { n: number; hash: string } }[])[0]!.last;
  assert.deepEqual([status, all.length], [200, last.n]);
  let before = FIRST;
  for (const line of all) { assert.equal(JSON.parse(line).prev, before); before = createHash("sha256").update(line).digest("hex"); }
  assert.equal(before, last.hash);
  assert.equal((await lines("record=results&number=1&after=1")).text, `${all[1]}\n`);
  assert.deepEqual(await lines("record=results&number=1&after=2"), { status: 200, text: "" });
  for (const wrong of ["", "record=other&number=1", "record=day", "record=day&number=0", "record=day&number=1&after=-1", "record=day&number=1%20OR%201", "record=day&number=1&wallet=perps"]) assert.equal((await lines(wrong)).status, 400, wrong);
});
test("a ledger that refuses is not a record that is off", async (t) => {
  const real = DatabaseSync.prototype.prepare;
  t.mock.method(DatabaseSync.prototype, "prepare", function (this: DatabaseSync, sql: string) { if (/record_|sqlite_master/.test(sql)) throw new Error("disk I/O error"); return real.call(this, sql); });
  const late = await ask();
  assert.ok(late.status === 200 && late.body.on === true && Number(late.body.readAgoS) >= 600 && late.cache === "no-store", "the last good one, and how old it is");
  assert.equal((await LINES(new Request("http://x/api/proving/record/lines?record=results&number=1"))).status, 503);
  t.mock.timers.setTime(now + 2 * 60 * 60_000);
  const gone = await ask();
  assert.deepEqual([gone.status, gone.body.code, gone.cache], [503, "record-unread", "no-store"]);
});
test("another wallet's question is refused, and nobody has to sign in", async () => { assert.equal((await ask("?wallet=perps")).status, 400); });
