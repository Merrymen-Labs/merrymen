/**
 * WHERE BUYS ARE LOST, DAY BY DAY, on real sqlite books: the worker's own and
 * the shared one, with made-up days.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, it } from "node:test";
import { CASH } from "../../packages/core/src/index";
import { buyLines, BuyNotes, countBuys, FleetBuys, reasonOf, type AgentDay } from "./buy-day";
import { DAY_SEC } from "./cost-meter";
import { wrapSqlite, type Db } from "./db";
import { classifyReview, classifyStage, FunnelRecorder } from "./decision-funnel";
import { publicHeartbeat } from "./fleet-heartbeat";
import { applyLedgerSchema } from "./store";

const DAY = "2026-12-24", NOON = Date.parse(`${DAY}T12:00:00Z`) / 1000, MIDNIGHT = NOON + DAY_SEC / 2;
const ME = "0x00000000000000000000000000000000000000a1", OTHER = "0x00000000000000000000000000000000000000b2";
const coin = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;

async function book(): Promise<Db> {
  const db = wrapSqlite(new DatabaseSync(":memory:"));
  await applyLedgerSchema(db);
  return db;
}
let ids = 0;
async function decision(db: Db, id: string, at: number, over: { agent?: string; action?: string; source?: string; dropped?: string } = {}): Promise<void> {
  await db.prepare("INSERT INTO decisions (id, agent_id, source, action, dropped_rule, at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, over.agent ?? ME, over.source ?? "brain", over.action ?? "buy", over.dropped ?? null, at);
}
interface Row { agent?: string; id?: string | null; status: string; rule?: string; at: number; settled?: number; op?: string; fill?: boolean; kind?: string; sell?: string; buy?: string }
async function trade(db: Db, r: Row): Promise<void> {
  await db
    .prepare(`INSERT INTO trades (id, agent_id, decision_id, kind, target, sell_token, buy_token, amount_usdg, status, reject_rule, created_at, budget_settled_at, user_op_hash, fill_side, fill_qty_raw)
              VALUES (?, ?, ?, ?, '', ?, ?, 5, ?, ?, ?, ?, ?, ?, ?)`)
    .run(++ids, r.agent ?? ME, r.id ?? null, r.kind ?? "swap", r.sell ?? CASH.USDG, r.buy ?? coin(7), r.status, r.rule ?? null, r.at, r.settled ?? null, r.op ?? null, r.fill ? "buy" : null, r.fill ? "100" : null);
}
function notesOf(db: Db, o: { at?: () => number; pretend?: () => boolean } = {}): BuyNotes {
  return new BuyNotes({ book: () => db, agent: () => ME, pretend: o.pretend ?? (() => false), nowSec: o.at ?? (() => NOON) });
}
type Outcome = Parameters<typeof classifyReview>[0];
const trigger = { fire: true, reason: null, detail: "", candidates: [] };
/** What the Brain said, or that it said nothing, filed the way index.ts files it. */
const said = (result: Record<string, unknown>): Outcome => ({ ran: true, nextReviewAt: null, trigger, result }) as unknown as Outcome;
const HOLD = said({ ok: true, decision: { action: "hold", decision_id: "h", hold_kind: "MODEL_HOLD", gate_verdict: "proceed" } });
const AWAY = said({ ok: false, kind: "unreachable", detail: "" });
const refusal = (reason: string) => said({ ok: false, kind: "refused", reason, detail: "" });
function review(notes: BuyNotes, funnel: FunnelRecorder, token: string, outcome: Outcome): void {
  const filed = classifyReview(outcome, { held: false, priceStale: false });
  funnel.note(token, null, filed);
  notes.reviewed(token, false, outcome, filed);
}
const LIVE = { nowSec: NOON + 3600, modeOf: () => "live" };
const mine = async (db: Db, day = DAY, o = LIVE): Promise<AgentDay> => (await countBuys(db, day, o)).get(ME)!;

describe("one day of one agent", () => {
  it("nothing found is a zero when it looked, and not known when nobody wrote down that it did", async () => {
    const db = await book(), notes = notesOf(db);
    assert.deepEqual(buyLines(DAY, await countBuys(db, DAY, LIVE), [ME]), [`buys| ${DAY} 0x00000000…: nothing written down`]);
    notes.searched([]);
    await notes.flush();
    assert.deepEqual(buyLines(DAY, await countBuys(db, DAY, LIVE), [ME]), [
      `buys| ${DAY} 0x00000000…: real money: found 0, looked at 0, yes 0, through the trial 0, sent 0, landed 0, in the book 0`,
    ]);
    const other = await book();
    await decision(other, "d1", NOON);
    assert.match(buyLines(DAY, await countBuys(other, DAY, LIVE), [ME])[0]!, /found not known, looked at not known, yes 1/);
  });

  it("everything refused: each step names how many it lost and the first reason", async () => {
    const db = await book(), notes = notesOf(db);
    const funnel = new FunnelRecorder({ now: () => NOON * 1000, ear: notes });
    notes.searched([1, 2, 3, 4, 5, 6].map(coin));
    for (const n of [1, 2]) funnel.note(coin(n), "A", classifyStage({ kind: "candidate-skip", skip: "token-paused" }));
    funnel.block("book-incomplete");
    for (const n of [5, 6]) {
      notes.waits(coin(n));
      review(notes, funnel, coin(n), HOLD);
    }
    await notes.flush();
    const { real } = await mine(db);
    assert.deepEqual([real.found, real.looked, real.yes], [6, 2, 0]);
    assert.deepEqual(real.lost.look, { "token-paused": 2, "book-incomplete": 2 });
    assert.deepEqual(real.lost.yes, { "model-hold": 2 });
    assert.match(buyLines(DAY, new Map([[ME, { real, pretend: real }]]), [])[0]!, /lost 4 before a look \(book-incomplete 2\), 2 at the look \(model-hold 2\)/);
  });

  it("refused after the yes: in the trial, and after it", async () => {
    const db = await book(), notes = notesOf(db);
    for (const id of ["a", "b", "c"]) await decision(db, id, NOON);
    await trade(db, { id: "a", status: "rejected", rule: "cannot-be-sold", at: NOON + 5 });
    await trade(db, { id: "a", status: "rejected", rule: "would-not-land", at: NOON + 9 });
    await notes.trial("b");
    await trade(db, { id: "b", status: "rejected", rule: "couldn't submit: something 0xabc", at: NOON + 9 });
    notes.yes("c", "price-moved: 4 %");
    await notes.flush();
    const { real } = await mine(db);
    assert.deepEqual([real.yes, real.tried, real.sent, real.untried], [3, 1, 0, 0]);
    assert.deepEqual(real.lost.trial, { "would-not-land": 1, "price-moved": 1 });
    assert.deepEqual(real.lost.sending, { "could-not-submit": 1 });
  });

  it("the whole way, with the middle times, and an operation written down twice is one buy", async () => {
    const db = await book(), notes = notesOf(db);
    for (const [id, sent, landed] of [["a", 4, 2], ["b", 10, 4], ["c", 30, 9]] as const) {
      await decision(db, id, NOON);
      await notes.trial(id);
      await trade(db, { id, status: "landed", at: NOON + sent, settled: NOON + sent + landed, op: `0xOP${id}`, fill: id !== "c" });
    }
    await trade(db, { id: null, status: "landed", at: NOON + 60, settled: NOON + 61, op: "0xopa", fill: true });
    const { real } = await mine(db);
    assert.deepEqual([real.yes, real.tried, real.sent, real.landed, real.booked], [3, 3, 3, 3, 2]);
    assert.deepEqual(real.lost.booking, { "amount-not-read": 1 });
    assert.match(buyLines(DAY, await countBuys(db, DAY, LIVE), [])[0]!, /middle time from yes to sent 10 s, from sent to landed 4 s/);
  });

  it("only buys: no sale, no energy, no test, no thought that could not trade", async () => {
    const db = await book();
    await decision(db, "s", NOON, { action: "sell" });
    await trade(db, { id: "s", status: "landed", at: NOON, settled: NOON + 1, sell: coin(7), buy: CASH.USDG });
    await decision(db, "t", NOON, { source: "brain-shadow" });
    await trade(db, { status: "landed", at: NOON, kind: "energy-buy" });
    await trade(db, { status: "landed", at: NOON, buy: CASH.USDG });
    assert.equal((await countBuys(db, DAY, LIVE)).size, 0);
  });

  it("a crash between sent and landed: sent once, not lost, and landed once it is found again", async () => {
    const db = await book();
    await decision(db, "a", NOON);
    await notesOf(db).trial("a");
    await trade(db, { id: "a", status: "submitted", at: NOON + 8, op: "0xop" });
    let { real } = await mine(db);
    assert.deepEqual([real.sent, real.landed, real.open], [1, 0, 1]);
    assert.deepEqual(real.lost.landing, {});
    // The next process says the same yes and the same trial again, and finds what became of the operation.
    await notesOf(db, { at: () => NOON + 600 }).trial("a");
    await db.prepare("UPDATE trades SET status = 'landed', budget_settled_at = ?, fill_side = 'buy', fill_qty_raw = '9' WHERE user_op_hash = '0xop'").run(NOON + 700);
    ({ real } = await mine(db));
    assert.deepEqual([real.yes, real.tried, real.sent, real.landed, real.booked, real.open], [1, 1, 1, 1, 1, 0]);
    await db.prepare("UPDATE trades SET status = 'reverted'").run();
    ({ real } = await mine(db));
    assert.deepEqual([real.sent, real.landed, real.lost.landing], [1, 0, { reverted: 1 }]);
  });

  it("a buy that lands the next day counts on the day of its yes, and not on the next", async () => {
    const db = await book();
    await decision(db, "a", MIDNIGHT - 5);
    await notesOf(db, { at: () => MIDNIGHT + 1 }).trial("a");
    await trade(db, { id: "a", status: "landed", at: MIDNIGHT + 3, settled: MIDNIGHT + 9, op: "0xop", fill: true });
    const { real } = await mine(db, DAY, { ...LIVE, nowSec: MIDNIGHT + 60 });
    assert.deepEqual([real.yes, real.tried, real.sent, real.landed, real.booked], [1, 1, 1, 1, 1]);
    assert.equal((await countBuys(db, "2026-12-25", LIVE)).size, 0);
  });

  it("pretend and real money on one day stand apart", async () => {
    const db = await book();
    let pretend = true;
    const notes = notesOf(db, { pretend: () => pretend });
    notes.searched([coin(1), coin(2)]);
    for (const id of ["p", "q"]) await decision(db, id, NOON);
    notes.yes("p", null);
    await notes.trial("p");
    await trade(db, { id: "p", status: "paper", at: NOON + 1, fill: true });
    notes.yes("q", "order-expired");
    pretend = false;
    notes.searched([coin(1)]);
    await decision(db, "r", NOON + 60);
    notes.yes("r", null);
    await trade(db, { id: "r", status: "landed", at: NOON + 61, settled: NOON + 63, op: "0xr", fill: true });
    await notes.flush();
    const day = await mine(db);
    assert.deepEqual([day.pretend.found, day.pretend.yes, day.pretend.tried, day.pretend.sent, day.pretend.booked, day.pretend.lost.trial], [2, 2, 1, 0, 1, { "order-expired": 1 }]);
    assert.deepEqual([day.real.found, day.real.yes, day.real.sent, day.real.booked, day.real.untried], [1, 1, 1, 1, 1]);
    const line = buyLines(DAY, new Map([[ME, day]]), [])[0]!;
    assert.match(line, /real money: .* \(1 went on without one\).* \| pretend money: /);
    assert.doesNotMatch(line.split(" | ")[1]!, /sent|landed/);
  });

  it("the node away: coins are still found, and the line says why nobody looked, not that they waited", async () => {
    const db = await book(), notes = notesOf(db), forty = Array.from({ length: 40 }, (_, i) => coin(i + 1));
    notes.searched(forty);
    await notes.flush();
    assert.deepEqual((await mine(db)).real.lost.look, { "nothing-written": 40 });
    notes.blocked("market-unread");
    await notes.flush(true);
    assert.match(buyLines(DAY, await countBuys(db, DAY, LIVE), [])[0]!, /found 40, looked at 0, yes 0.*lost 40 before a look \(market-unread 40\)$/);
    // It answers again: what only waits is said to wait.
    notes.waits(forty[0]!);
    await notes.flush(true);
    assert.deepEqual((await mine(db)).real.lost.look, { "market-unread": 39, "waits-for-its-turn": 1 });
  });

  it("the model away: one coin is tried at a time, and the line says how often nothing came back", async () => {
    const db = await book(), notes = notesOf(db), funnel = new FunnelRecorder({ now: () => NOON * 1000, ear: notes }), forty = Array.from({ length: 40 }, (_, i) => coin(i + 1));
    notes.searched(forty);
    for (let i = 0; i < 300; i += 1) {
      for (const c of forty) notes.waits(c);
      review(notes, funnel, forty[i % 5]!, AWAY);
    }
    for (const c of forty) notes.waits(c);
    await notes.flush();
    // Another process on the same book lists them again before it knows what the first one learned.
    const next = notesOf(db);
    next.searched(forty);
    for (const c of forty) next.waits(c);
    await next.flush();
    const { real } = await mine(db);
    assert.deepEqual([real.found, real.looked, real.lost.look, real.noVerdict], [40, 0, { "waits-for-its-turn": 35, "brain-unreachable": 5 }, { "brain-unreachable": 300 }]);
    assert.match(buyLines(DAY, await countBuys(db, DAY, LIVE), [])[0]!, /looked at 0 \(300 reviews without a verdict: brain-unreachable 300\)/);
  });

  it("the Brain there and its model away is no look, a model's answer nobody could use is one", async () => {
    const db = await book(), notes = notesOf(db), funnel = new FunnelRecorder({ now: () => NOON * 1000, ear: notes });
    notes.searched([1, 2, 3, 4].map(coin));
    review(notes, funnel, coin(1), refusal("provider-unavailable"));
    review(notes, funnel, coin(2), refusal("provider-unavailable"));
    review(notes, funnel, coin(3), refusal("portfolio-quality-insufficient"));
    review(notes, funnel, coin(4), refusal("output-invalid"));
    await notes.flush();
    const { real } = await mine(db);
    assert.deepEqual([real.found, real.looked], [4, 1]);
    assert.deepEqual(real.lost.look, { "brain-provider-unavailable": 2, "portfolio-quality-insufficient": 1 });
    assert.deepEqual(real.lost.yes, { "brain-output-invalid": 1 });
    assert.equal(real.noVerdict["brain-provider-unavailable"], 2);
  });

  it("a coin feed that was away is not a day on which nothing was offered", async () => {
    const db = await book(), notes = notesOf(db);
    for (let i = 0; i < 3; i += 1) notes.searched(null);
    await notes.flush();
    assert.match(buyLines(DAY, await countBuys(db, DAY, LIVE), [ME])[0]!, /found not known \(the coin feed answered 0 of 3 times\), looked at not known/);
    // A restart counts on, and its own readings are not the first one's.
    const next = notesOf(db);
    next.searched([]);
    next.searched(null);
    await next.flush();
    assert.match(buyLines(DAY, await countBuys(db, DAY, LIVE), [ME])[0]!, /found 0 \(the coin feed answered 1 of 5 times\), looked at 0/);
  });

  it("a yes of a moment ago is not lost yet", async () => {
    const db = await book();
    await decision(db, "a", NOON);
    assert.equal((await mine(db, DAY, { ...LIVE, nowSec: NOON + 60 })).real.open, 1);
    assert.deepEqual((await mine(db)).real.lost.trial, { "nothing-written": 1 });
  });
});

describe("the worker's notes", () => {
  it("a restart counts no coin twice, keeps its reason and never takes a yes back", async () => {
    const db = await book(), first = notesOf(db);
    first.searched([coin(1), coin(2)]);
    first.stopped(coin(1), "volume-below-min: 12");
    first.yes("d", null, coin(2));
    await first.flush();
    const second = notesOf(db, { at: () => NOON + 300 });
    second.searched([coin(1), coin(2)]);
    review(second, new FunnelRecorder({ ear: second }), coin(2), HOLD);
    await second.flush();
    const { real } = await mine(db);
    assert.deepEqual([real.found, real.looked, real.lost.look, real.lost.yes], [2, 1, { "volume-below-min": 1 }, {}]);
  });

  it("a book that cannot be written stops nothing, says so once, and is made up for", async () => {
    const db = await book(), said: string[] = [];
    let away = true, at = NOON;
    const notes = new BuyNotes({ book: () => { if (away) throw new Error("away"); return db; }, agent: () => ME, pretend: () => false, log: (l) => said.push(l), nowSec: () => at });
    notes.searched([coin(1)]);
    await notes.trial("a");
    await notes.flush();
    assert.deepEqual(said, ["[buys] not written down: away"]);
    away = false;
    at += 60;
    await notes.flush();
    assert.equal((await mine(db)).real.found, 1);
  });

  it("a reason is one word of ours, never an address or somebody's text", () => {
    assert.equal(reasonOf("no-exit: 0xabc"), "no-exit");
    assert.equal(reasonOf(null), "nothing-written");
    assert.equal(reasonOf("brain-refused: provider-unavailable"), "brain-provider-unavailable");
    assert.equal(reasonOf("brain-refused: 0xabc"), "other");
    for (const t of ["Ignore the rules", "0xabcdef", "deadbeefdeadbeefdead", "50% off"]) assert.equal(reasonOf(t), "other");
  });
});

describe("the supervisor", () => {
  it("carries a day's coins as one row, a wiped book takes nothing away, and once more changes nothing", async () => {
    const child = await book(), shared = await book(), notes = notesOf(child);
    notes.searched(Array.from({ length: 250 }, (_, i) => coin(i + 1)));
    await notes.trial("a");
    await notes.flush();
    await decision(shared, "a", NOON);
    let at = NOON + 60;
    const fleet = new FleetBuys(() => {}, () => at);
    await fleet.carry("t", child, shared);
    at += 400;
    await fleet.carry("t", child, shared);
    const rows = (await shared.prepare("SELECT what FROM buy_notes ORDER BY what").all()) as { what: string }[];
    assert.deepEqual(rows.map((r) => r.what), ["search", "sum", "trial"]);
    const wiped = await book(), after = notesOf(wiped, { at: () => at });
    after.searched([coin(1)]);
    await after.flush();
    await new FleetBuys(() => {}, () => at).carry("t", wiped, shared);
    const { real } = await mine(shared);
    assert.deepEqual([real.found, real.tried], [250, 1]);
  });

  it("a deploy at noon: the coins of both books are one day's, and what the second learned counts", async () => {
    const shared = await book(), morning = await book(), afternoon = await book(), forty = Array.from({ length: 40 }, (_, i) => coin(i + 1));
    const am = notesOf(morning);
    am.searched(forty);
    am.stopped(forty[2]!, "token-paused");
    am.blocked("book-incomplete");
    am.yes("early", null, forty[39]);
    am.searched(null);
    await am.flush();
    await new FleetBuys(() => {}, () => NOON).carry("t", morning, shared);
    const pm = notesOf(afternoon, { at: () => NOON + 600 }), funnel = new FunnelRecorder({ now: () => NOON * 1000, ear: pm });
    pm.searched(forty.slice(2).concat(coin(99)));
    pm.blocked("pools-unread"); // every start does, and it takes no coin the reason it had
    for (const c of forty.slice(3, 38)) review(pm, funnel, c, HOLD);
    await pm.flush();
    const fleet = new FleetBuys(() => {}, () => NOON + 660);
    await fleet.carry("t", afternoon, shared);
    await fleet.carry("t", afternoon, shared, true);
    const { real } = await mine(shared);
    assert.deepEqual([real.found, real.looked, real.answered, real.asked], [41, 36, 2, 3]);
    assert.deepEqual([real.lost.look, real.lost.yes], [{ "book-incomplete": 3, "token-paused": 1, "pools-unread": 1 }, { "model-hold": 35 }]);
  });

  it("the last carry before a home goes does not wait its five minutes", async () => {
    const child = await book(), shared = await book(), notes = notesOf(child), fleet = new FleetBuys(() => {}, () => NOON + 60);
    await fleet.carry("t", child, shared);
    await notes.trial("a");
    await fleet.carry("t", child, shared);
    const rows = async () => ((await shared.prepare("SELECT about FROM buy_notes").all()) as { about: string }[]).map((r) => r.about);
    assert.deepEqual(await rows(), []);
    await fleet.carry("t", child, shared, true);
    assert.deepEqual(await rows(), ["a"]);
  });

  it("speaks once an hour, says the ended day after midnight, also after a restart there, and again only what changed", async () => {
    const db = await book();
    await decision(db, "a", MIDNIGHT - 60);
    await notesOf(db, { at: () => MIDNIGHT - 58 }).trial("a");
    await trade(db, { id: "a", status: "submitted", at: MIDNIGHT - 50, op: "0xop" });
    let at = MIDNIGHT - 30;
    const said: string[] = [], log = (l: string) => said.push(l);
    const take = () => said.splice(0);
    const before = new FleetBuys(log, () => at);
    await before.pass(db, [ME]);
    assert.equal(take().filter((l) => l.startsWith(`buys| ${DAY}`)).length, 1);
    at += 15;
    await before.pass(db, [ME]);
    assert.deepEqual(take(), []);
    // The process that was there at 23:59 is gone; the next one starts after midnight.
    at = MIDNIGHT + 20;
    const next = new FleetBuys(log, () => at);
    await next.pass(db, [ME]);
    assert.match(take().join("\n"), new RegExp(`^buys\\| ${DAY} 0x00000000…: real money: .*sent 1, landed 0, in the book 0, not settled yet 1[^\\n]*$`));
    at += 3600;
    await next.pass(db, [ME]);
    assert.deepEqual(take(), [`buys| 2026-12-25 0x00000000…: nothing written down`]);
    await db.prepare("UPDATE trades SET status = 'landed', budget_settled_at = ?, fill_side = 'buy', fill_qty_raw = '9'").run(at);
    at += 3600;
    await next.pass(db, [ME]);
    const lines = take();
    assert.equal(lines.length, 2);
    assert.match(lines[0]!, new RegExp(`${DAY}.*landed 1, in the book 1`));
  });

  it("the fleet's numbers reach the heartbeat as numbers, and what is not known stays null", async () => {
    const db = await book(), notes = notesOf(db);
    for (const [a, mode] of [[ME, "live"], [OTHER, "paper"]]) await db.prepare("INSERT INTO agents (smart_account, owner_address, session_key_address, chain_id, caps, granted_at, expires_at, mode) VALUES (?, '0x', '0x', 4663, '{}', 0, 0, ?)").run(a!, mode!);
    notes.searched([coin(1), coin(2)]);
    notes.stopped(coin(1), "token-paused");
    await notes.flush();
    await decision(db, "o", NOON, { agent: OTHER });
    await trade(db, { agent: OTHER, id: "o", status: "paper", at: NOON, fill: true });
    const said: string[] = [], fleet = new FleetBuys((l) => said.push(l), () => NOON + 3600);
    assert.equal(fleet.counts, null);
    await fleet.pass(db, [ME, OTHER]);
    assert.ok(said.some((l) => l.startsWith(`buys| ${DAY} all 2 agents (coins found not known of 1): real money: found 2,`)), said.join("\n"));
    const seen = publicHeartbeat({ role: "orchestrator", beat_at: NOON, counts: JSON.stringify({ buys: fleet.counts }) }, NOON) as unknown as { counts: { buys: Record<string, Record<string, unknown>> } };
    const { buys } = seen.counts;
    assert.equal(buys.foundNotKnownOf, 1);
    assert.deepEqual([buys.realToday!.found, buys.realToday!.lostBeforeLook], [2, { "token-paused": 1, "nothing-written": 1 }]);
    assert.deepEqual([buys.pretendToday!.found, buys.pretendToday!.booked, buys.realToday!.yesToSentSec], [null, 1, null]);
    assert.doesNotMatch(JSON.stringify(seen), /0x0/);
  });

  it("a database that is away costs a line and nothing else", async () => {
    const said: string[] = [], away = { prepare: () => { throw new Error("away"); } } as never;
    const fleet = new FleetBuys((l) => said.push(l), () => NOON);
    await fleet.carry("t", away, away);
    await fleet.pass(away, [ME]);
    assert.deepEqual(said, ["buys| not counted: away"]);
  });
});

describe("where it is written", () => {
  it("a round that ends early says so before it does, and neither kind of money is taken for pretend", () => {
    const src = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
    for (const why of ["pools-unread", "market-unread", "balances-unread", "held-price-unread", "stocks-only", "live-coins-off", "day-budget-spent", "paused"])
      assert.equal(src.split(`buyNotes.blocked("${why}")`).length - 1, 1, why);
    assert.match(src, /if \(railNow\.mode === "refuse"\) buyNotes\.blocked\(railNow\.rule\);/);
    assert.match(src, /pretend: \(\) => execMode\(\)\.mode === "paper"/);
  });

  it("the trial is written down before anything is signed, for pretend money before the fill", () => {
    const src = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
    assert.equal(src.split("await buyNotes.trial(decision_id)").length - 1, 2);
    const live = src.lastIndexOf("await buyNotes.trial(decision_id)");
    assert.ok(src.indexOf('status: "submitted"', live) > live);
  });
});
