/**
 * THE PROVING GROUND AT WORK, against a chain that is made up and a real sqlite file: what it asks, what it writes, and
 * that a stop in any place loses nothing and counts nothing twice (look.ts, fill.ts, store.ts, ground.ts).
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { wrapSqlite, type Db } from "../db";
import type { DayRow } from "./book";
import { flip } from "./gate";
import { Ground } from "./ground";
import { blockNear, bornOf, papersOf, provenOf, readLook, Unanswered } from "./look";
import { Chain, HEAD, known, lineOf, live, POOLS, START } from "./chain-fixture";
import type { Coin } from "./market";
import { lookAt, RULES, timeOf, wayId } from "./rules";
import { AlreadyThere, makeProvingTables, readDays, readPage, saveBatch, type KeptLook } from "./store";

const newDb = async (): Promise<Db> => { const db = wrapSqlite(new DatabaseSync(":memory:")); await makeProvingTables(db); return db; };
const rowsOf = async (db: Db, sql: string) => (await db.prepare(sql).all()) as Record<string, unknown>[];

test("a day and more: it finds the coins and only them, knows their age, buys, sells, and prices every trade at the chain's own quote", async () => {
  const { db, chain } = await live(await newDb(), 450), coins = (await readPage(db, "coins", [0])) as Coin[];
  assert.deepEqual(coins.map((c) => c.pool).sort(), POOLS.slice(0, 10).map((p) => p.pool), "the shallow one, the share, the dollar and the false pool are not on the list");
  for (const c of coins) { const p = POOLS.find((x) => x.pool === c.pool)!, age = START - p.born, taken = START - c.born!; assert.ok(taken <= age + 5 && (taken >= Math.min(age, 49 * 86_400) * 0.94), `${c.pool}: ${taken} of ${age}`); assert.equal(c.part, 0.75); }
  const trades = await rowsOf(db, "SELECT * FROM proving_trades ORDER BY way, no");
  for (const r of RULES) assert.ok(trades.some((t) => t.way === wayId(r)), `${r.key} bought`);
  const over = trades.filter((t) => t.result !== null);
  assert.ok(over.length > 20);
  // The quote is asked at the block 300 later, and here the price stands still that long: our own arithmetic says nearly the same.
  for (const t of over) if (t.calc !== null) assert.ok(Math.abs(Number(t.result) - Number(t.calc)) < 0.002, `${t.way} ${t.no}: ${t.result} ${t.calc}`);
  assert.ok(over.every((t) => Number(t.out_look) > Number(t.look) && t.got !== null && t.back !== null));
  const looks = await rowsOf(db, "SELECT n, judged FROM proving_looks ORDER BY n"), judged = looks.filter((l) => Number(l.judged) === 1).map((l) => Number(l.n));
  assert.equal(judged.at(-1), lookAt(START) + 450);
  assert.ok(looks.length < 480, "it lets go of what nobody looks back to");
  const pools = new Map(coins.map((c) => [c.id, c.pool.slice(-2)])), told = trades.map((t) => [String(t.way).split(".")[0], Number(t.look) - lookAt(START), pools.get(Number(t.coin)), t.out_look === null ? null : Number(t.out_look) - lookAt(START), t.why].join(" "));
  assert.equal(createHash("sha256").update(told.join("\n")).digest("hex").slice(0, 10), "913304839a", `WHAT THE WAYS DO HAS CHANGED, and a changed rule is a new way. If that is meant, give the rules that changed today's date (rules.ts), and put the new print in here.\n${told.join("\n")}`);
  const aDay = (chain.asked.length / 450) * 360;
  assert.ok(aDay < 2_500, `${Math.round(aDay)} questions a day`);
});

test("stopped again and again, in every place, it ends with the same trades and the same days", async () => {
  const calm = await live(await newDb(), 130);
  let k = 0;
  const wild = await live(await newDb(), 130, (begun) => begun && flip(77, k++) < 1 / 30);
  assert.ok(wild.stops > 20, `${wild.stops} stops`);
  const trades = "SELECT way, no, look, coin, stake, could, gone, out_look, why, round(gas, 6) AS gas, round(result, 4) AS result, round(calc, 4) AS calc FROM proving_trades ORDER BY way, no";
  const pools = async (db: Db) => new Map((await rowsOf(db, "SELECT id, pool FROM proving_coins")).map((c) => [Number(c.id), String(c.pool)]));
  const named = async (db: Db) => { const p = await pools(db); return (await rowsOf(db, trades)).map((t) => ({ ...t, coin: p.get(Number(t.coin)), could: (JSON.parse(String(t.could)) as number[]).map((id) => p.get(id)).sort() })); };
  assert.deepEqual(await named(wild.db), await named(calm.db));
  assert.ok((await named(calm.db)).length > 10);
  const days = "SELECT way, day, trades, open, round(dollars, 1) AS dollars, ahead FROM proving_days ORDER BY way, day";
  const close = (a: Record<string, unknown>[], b: Record<string, unknown>[]) => { assert.deepEqual(a.map((x) => [x.way, x.day, x.trades, x.open]), b.map((x) => [x.way, x.day, x.trades, x.open])); a.forEach((x, i) => assert.ok(Math.abs(Number(x.dollars) - Number(b[i]!.dollars)) <= 0.2)); };
  close(await rowsOf(wild.db, days), await rowsOf(calm.db, days));
  const looks = "SELECT n, judged FROM proving_looks WHERE judged = 1 ORDER BY n";
  assert.deepEqual(await rowsOf(wild.db, looks), await rowsOf(calm.db, looks));
});

test("stopped while it makes its list and reads in three days, it goes on where it was, and the ways begin once", async () => {
  let k = 0;
  const { db, stops } = await live(await newDb(), 40, (begun) => !begun && ++k % 397 === 0), looks = await rowsOf(db, "SELECT n, judged FROM proving_looks ORDER BY n"), judged = looks.filter((l) => Number(l.judged) === 1).map((l) => Number(l.n));
  assert.ok(stops >= 2, `${stops} stops`);
  assert.deepEqual(judged, Array.from({ length: judged.length }, (_, i) => judged[0]! + i));
  assert.ok(looks.filter((l) => Number(l.n) % 3 === 0 && Number(l.n) < judged[0]!).length >= 350);
  assert.equal((await readPage(db, "coins", [0])).length, 10);
  assert.deepEqual([...new Set((await rowsOf(db, "SELECT MIN(day) AS first FROM proving_days GROUP BY way")).map((w) => Number(w.first)))], [Math.floor(timeOf(judged[0]!) / 86_400)]);
});

test("a second process writes nothing of a look that is there", async () => {
  const db = await newDb(), look: KeptLook = { n: 9, block: 1, at: 2, ether: 1, gas: 1, judged: true, choice: 0, pools: "[]" }, way = wayId(RULES[0]!);
  const day: DayRow = { way, day: 1, trades: 1, open: 0, stake: 2.5, dollars: 99, middle: 0, ahead: 1, low: 1, mid: 2, high: 3, gate: null };
  await saveBatch(db, { look, days: [day] });
  await assert.rejects(saveBatch(db, { look, days: [{ ...day, dollars: 50 }] }), AlreadyThere);
  assert.equal((await readDays(db))!.days[0]!.dollars, 99);
  await assert.rejects(saveBatch(db, { days: [{ ...day, dollars: Number.NaN }] }), /not a batch/);
  await assert.rejects(saveBatch(db, { days: [{ ...day, way: "x'; DROP" }] }), /not a batch/);
});
test("without its tables there is nothing to read", async () => assert.equal(await readDays(wrapSqlite(new DatabaseSync(":memory:"))), null));

test("a pause of a few hours is made up for look by look; after more than a day the ways go on from now", async () => {
  const clock = { ms: START * 1_000 }, chain = new Chain(clock), db = await newDb(), said: string[] = [];
  const start = async () => { const g = new Ground(await known(db), { line: lineOf(chain, clock), save: (b) => saveBatch(db, b), now: () => clock.ms, sleep: async (ms) => { clock.ms += Math.max(0, ms); }, say: (x) => said.push(x), trees: { base: 0, rate: 1, trees: [[[0]]] } }); await g.prepare(); return g; };
  let g = await start();
  const first = g.next;
  while (g.next < first + 6) await g.pass();
  clock.ms += 5 * 3_600_000;
  g = await start();
  assert.equal(g.next, first + 6);
  while (timeOf(g.next) * 1_000 < clock.ms) await g.pass();
  const n = g.next, looks = async () => (await rowsOf(db, "SELECT n, at FROM proving_looks WHERE judged = 1 ORDER BY n")).map((l) => [Number(l.n), Number(l.at)] as const);
  assert.deepEqual((await looks()).map(([k]) => k), Array.from({ length: n - first }, (_, k) => first + k), "none is missing");
  assert.ok((await looks()).every(([k, at]) => Math.abs(at - timeOf(k)) <= 60), "each is read at its own time");
  clock.ms += 40 * 3_600_000;
  g = await start();
  assert.equal(g.next, lookAt(clock.ms / 1_000 - 200) + 1 > n + 360 ? g.next : -1);
  assert.ok(g.next > n + 590, "the ways go on from now");
  const between = (await rowsOf(db, `SELECT n FROM proving_looks WHERE judged = 0 AND n > ${n}`)).length;
  assert.ok(between >= 198, `${between} long looks of the pause are there to look back to`);
});

test("a node that is minutes behind is not taken for the moment: the look is read at its own block instead", async () => {
  const clock = { ms: START * 1_000 }, chain = new Chain(clock), db = await newDb();
  const g = new Ground(await known(db), { line: lineOf(chain, clock), save: (b) => saveBatch(db, b), now: () => clock.ms, sleep: async (ms) => { clock.ms += Math.max(0, ms); }, say: () => {}, trees: { base: 0, rate: 1, trees: [[[0]]] } });
  await g.prepare();
  while (timeOf(g.next) * 1_000 < clock.ms) await g.pass();
  const n = g.next;
  chain.behind = 600;
  await assert.rejects(g.pass(), Unanswered);
  assert.equal(g.next, n);
  clock.ms += 90_000;
  await g.pass();
  const [look] = await rowsOf(db, `SELECT at FROM proving_looks WHERE n = ${n}`);
  assert.ok(Math.abs(Number(look!.at) - timeOf(n)) <= 60);
});

test("the line asks slowly, so many times a day, and believes a refusal when it is said twice", async () => {
  const clock = { ms: START * 1_000 }, chain = new Chain(clock), line = lineOf(chain, clock, 5), from = clock.ms;
  await readLook(line, 1, [], "latest");
  await readLook(line, 1, [], "latest");
  await readLook(line, 1, [], "latest");
  assert.ok(clock.ms - from >= 2_000);
  chain.down = 1;
  await readLook(line, 1, [], "latest");
  await assert.rejects(readLook(line, 1, [], "latest"), (e) => e instanceof Unanswered && /used up/.test(e.message));
  clock.ms += 86_400_000;
  chain.down = 9;
  await assert.rejects(readLook(line, 1, [], "latest"), (e) => e instanceof Unanswered && /too many/.test(e.message));
});
test("a pool is never taken for older than it is, and an age costs few questions", async () => {
  const clock = { ms: START * 1_000 }, chain = new Chain(clock), line = lineOf(chain, clock), now = { block: HEAD, at: START, ether: 1_600 };
  const { good, never } = await papersOf(line, POOLS.map((p) => p.pool), now, 15_000), proven = await provenOf(line, good, HEAD);
  assert.deepEqual([good.length, never.length, proven.good.length, proven.never.length], [12, 1, 10, 2]);
  chain.asked = [];
  const born = await bornOf(line, proven.good.map((p) => p.pool), now);
  for (const p of POOLS.slice(0, 10)) assert.ok(born.get(p.pool)! >= p.born);
  assert.ok(chain.asked.length <= 60, `${chain.asked.length} for ten pools`);
});
test("a stranger's contract that uses up the work of a question costs only itself its place", async () => {
  const pools = POOLS.map((p) => p.pool), now = { block: HEAD, at: START, ether: 1_600 }, burner = `0x${"b".repeat(40)}`;
  const met = async (set: (c: Chain) => void) => {
    const clock = { ms: START * 1_000 }, chain = new Chain(clock), line = lineOf(chain, clock); set(chain);
    const { good, never } = await papersOf(line, [...pools.slice(0, 5), burner, ...pools.slice(5)], now, 15_000), proven = await provenOf(line, good, HEAD);
    return { good: proven.good.map((p) => p.pool), never: [...never, ...proven.never], asked: chain.asked.length };
  };
  const calm = await met(() => {}), others = calm.never.filter((p) => p !== burner);
  assert.deepEqual([calm.good.length, others.length, calm.never.includes(burner)], [10, 3, true]);
  const burnt = await met((c) => { c.burns.add(burner); });
  assert.deepEqual([burnt.good, burnt.never.sort()], [calm.good, calm.never.sort()], "everybody else is met as if it were not there");
  assert.ok(burnt.asked <= 20, `${burnt.asked} questions`);
  // A coin whose own name() does it, and one that leaves too little for those behind it.
  const evil = POOLS[3]!;
  for (const how of [(c: Chain) => { c.burns.add(evil.token); }, (c: Chain) => { c.starves = evil.token; }]) {
    const one = await met(how);
    assert.deepEqual([one.good, one.never.includes(evil.pool)], [calm.good.filter((p) => p !== evil.pool), true]);
  }
  // And when the node has no answer at all, nobody is struck off the list for good.
  await assert.rejects(met((c) => { c.down = 9; }), Unanswered);
});
test("the block of a time lies between the blocks that are known, or as far beyond them as the last ones say", () => {
  const known = [{ block: 1_000, at: timeOf(10) }, { block: 3_400, at: timeOf(11) }, { block: 5_320, at: timeOf(12) }];
  assert.deepEqual([9, 10, 11, 12, 13].map((n) => blockNear(n, known)), [-1_400, 1_000, 3_400, 5_320, 7_240]);
  assert.equal(blockNear(11, [{ block: 1_000, at: timeOf(10) }]), 1_000 + 240 * 9);
});
