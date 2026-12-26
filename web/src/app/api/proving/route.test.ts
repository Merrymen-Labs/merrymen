/** The proving ground's public answer, asked of the real GET over the real tables, and read the way the page reads it. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { after, before, beforeEach, mock, test } from "node:test";
import { openTestInstall, type TestInstall } from "@/lib/route-testing";
import { readYard, standOf } from "@/world/places/agents/yard-read";
import { wrapSqlite } from "../../../../../worker/src/db";
import type { DayRow } from "../../../../../worker/src/proving/book";
import { RULES, wayId } from "../../../../../worker/src/proving/rules";
import { makeProvingTables, saveBatch } from "../../../../../worker/src/proving/store";

let it: TestInstall, now = Date.UTC(2027, 0, 31, 12), GET: (req: Request) => Promise<Response>;
const ask = async (query = "") => { const r = await GET(new Request(`http://x/api/proving${query}`)); return { status: r.status, cache: r.headers.get("cache-control"), body: (await r.json()) as Record<string, unknown> }; };
const TODAY = Math.floor(now / 86_400_000);

before(async () => { it = await openTestInstall(); ({ GET } = await import("./route")); });
after(() => { it.close(); mock.restoreAll(); });
beforeEach((t) => { now += 10 * 60_000; (t as { mock: typeof mock }).mock.timers.enable({ apis: ["Date"], now }); });

test("a ledger without a proving ground: it is off, and that is an answer", async () => {
  assert.deepEqual(await ask(), { status: 200, cache: "public, max-age=60, s-maxage=60, stale-while-revalidate=240", body: { on: false } });
});
test("with one at work, the page reads every way, its curve, its flippers and what the gate said", async () => {
  const db = wrapSqlite(it.ledger), gate = { asked: "2027-01-30", may: false, long: { ok: true, days: 35, trades: 140 }, luck: { ok: false, low: -0.01 }, flips: { ok: false, ahead: 611 }, rest: { ok: false, dollars: -9.5 } };
  await makeProvingTables(db);
  const days = RULES.flatMap((r, i) => Array.from({ length: 36 }, (_, k): DayRow => ({ way: wayId(r), day: TODAY - 35 + k, trades: 4 * k, open: i % 2, stake: r.stake, dollars: 100 + (2 - i) * k, middle: -0.01, ahead: 611, low: 60, mid: 90, high: 130, gate: k === 34 ? gate : null })));
  await saveBatch(db, { look: { n: 1, block: 1, at: now / 1_000 - 300, ether: 1, gas: 1, judged: true, choice: 131, pools: "[]" }, days });
  const { status, body } = await ask(), yard = readYard(body);
  assert.equal(status, 200);
  assert.ok(yard.state === "on");
  assert.deepEqual(yard.yard.ways.map((w) => [w.key, w.dollars, w.days, w.trades]), [["trencher", 170, 35, 140], ["trencher-thrift", 135, 35, 140], ["sharp-fall", 100, 35, 140], ["learner", 65, 35, 140], ["coin-flip", 30, 35, 140]]);
  assert.deepEqual([yard.yard.coins, yard.yard.flippers, yard.yard.start, yard.yard.at, yard.yard.need], [131, 1_000, 100, now - 300_000, { days: 30, trades: 100, ahead: 990, sure: 99.9, every: 7 }]);
  assert.deepEqual(yard.yard.ways.map((w) => standOf(w, yard.yard).key), ["sLuck", "sLuck", "sFlat", "sLost", "sLost"]);
  assert.equal(yard.yard.ways[0]!.curve.length, 36);
  assert.deepEqual(yard.yard.ways[0]!.curve.at(-1)!.flips, { low: 60, mid: 90, high: 130 });
  assert.equal(yard.yard.ways[0]!.asked!.flips.ahead, 611);
});
test("a ledger that refuses is not a proving ground that is off", async (t) => {
  const real = DatabaseSync.prototype.prepare;
  t.mock.method(DatabaseSync.prototype, "prepare", function (this: DatabaseSync, sql: string) { if (/proving/.test(sql) || /sqlite_master/.test(sql)) throw new Error("disk I/O error"); return real.call(this, sql); });
  const late = await ask();
  assert.equal(late.status, 200);
  assert.ok(late.body.on === true && Number(late.body.readAgoS) >= 600 && late.cache === "no-store", "the last good one, and how old it is");
  t.mock.timers.setTime(now + 2 * 60 * 60_000);
  const gone = await ask();
  assert.deepEqual([gone.status, gone.body.code, gone.cache], [503, "proving-unread", "no-store"]);
  assert.equal(readYard(gone.body).state, "unread");
});
test("it is asked for by nobody in particular: another wallet's question is refused, and no session is read", async () => {
  assert.equal((await ask("?wallet=perps")).status, 400);
});
