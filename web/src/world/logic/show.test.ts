/**
 * The queue behind what he acts out: news once, history silent, never a burst, nothing concluded from a failed read,
 * and nothing in the way while something serious is on the page.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Act } from "../engine/api";
import { ARRIVE_MS, Director, SHOW_KEY } from "./director";
import type { OwnerTrade } from "./owner-feed";
import { actOf, blank, GAP_MS, isShort, itemOf, line, look, next, PEEK_GAP_MS, recall, VISIT_GAP_MS, type Look } from "./show";
import { answerTo, onPaper, type Answer } from "./useRoomNews";
import type { PublicMessage } from "../../../../worker/src/groupchat/types";

const T0 = new Date(2026, 11, 25, 14, 0, 0).getTime(), MIN = 60_000;
const trade = (id: number, o: Partial<OwnerTrade> = {}): OwnerTrade => {
  const outcome = o.outcome ?? "landed";
  return { key: `${id}:${outcome}`, id, kind: "swap", op: "trade" as OwnerTrade["op"], side: "buy", status: "landed", outcome, rule: null, label: null, remedy: null, token: `0xcoin${id}`, symbol: `C${id}`, name: null, sizeUsdg: 5, cashUsdg: null, realizedUsdg: null, realizedVouched: false, hash: "0x1", atMs: T0 + id * MIN, reason: "Volume came back.", ...o };
};
const seen = (o: Partial<Look> = {}): Look => ({ nowMs: T0, trades: [], landed: 0, put: null, kind: "quiet", grantedAt: T0 - 86_400_000, heardAt: T0 - MIN, silentSince: null, endsIn: null, thought: null, room: { read: false, answer: null }, ...o });
const after = (first: Partial<Look>, then: Partial<Look>, ordered?: Set<number>) => look(look(null, seen(first)).mem, seen({ nowMs: T0 + 5 * MIN, ...then }), ordered);

test("the first look ever is silent, and waits for a good read", () => {
  assert.equal(look(null, seen({ trades: null })).mem, null);
  const a = look(null, seen({ trades: [trade(2), trade(1)], landed: 2 }));
  assert.deepEqual(a.items, []); assert.deepEqual(a.mem!.told, ["2:landed", "1:landed"]);
  assert.deepEqual(look(a.mem, seen({ trades: [trade(2), trade(1)], landed: 2 })).items, []);
});

test("a trade is news once, oldest first, and an order that lands is news again", () => {
  const sent = trade(1, { outcome: "pending" }), a = after({}, { trades: [trade(2), sent], landed: 5 });
  assert.deepEqual(a.items.map((i) => [i.key, i.kind]), [["1:pending", "sent"], ["2:landed", "buy"]]);
  const told = { ...a.mem!, told: ["1:pending", "2:landed"] }, b = look(told, seen({ nowMs: T0 + 6 * MIN, trades: [trade(2), trade(1)], landed: 6 }));
  assert.deepEqual(b.items.map((i) => i.key), ["1:landed"]);
});

test("a word nobody knows and a row without a number are never acted", () => {
  const r = after({}, { trades: [trade(3, { outcome: "unknown" }), trade(4, { key: null }), trade(5, { side: null }), trade(6, { side: null, outcome: "paper" })] });
  assert.deepEqual(r.items, []); assert.deepEqual([...r.silent].sort(), ["3:unknown", "5:landed", "6:paper"], "which way it went is not on record: nothing is made up to act");
});

test("the same coin turned back by the same rule is one act a day; another rule is another", () => {
  const no = (id: number, rule: string, atMs = T0 + id * MIN) => trade(id, { outcome: "refused", rule, token: "0xpepe", atMs });
  const r = after({}, { trades: [no(4, "no-route"), no(3, "daily-cap"), no(2, "daily-cap"), no(1, "daily-cap")] });
  assert.deepEqual(r.items.map((i) => i.key), ["1:refused", "4:refused"]); assert.deepEqual(r.silent, ["2:refused", "3:refused"]);
  const next1 = after({}, { trades: [no(6, "daily-cap", T0 + 24 * 60 * MIN), no(1, "daily-cap")], nowMs: T0 + 24 * 60 * MIN + MIN }); assert.equal(next1.items.length, 2);
});

test("the first real buy ever is known by the count, never by the list", () => {
  assert.equal(after({ landed: 0 }, { trades: [trade(1)], landed: 1 }).items[0]!.first, true);
  assert.equal(after({ landed: null }, { trades: [trade(1)], landed: 1 }).items[0]!.first, undefined);
  assert.equal(after({ landed: 0 }, { trades: [trade(1)], landed: null }).items[0]!.first, undefined);
  assert.equal(after({ landed: 3 }, { trades: [trade(1)], landed: 4 }).items[0]!.first, undefined);
  assert.equal(after({ landed: 0 }, { trades: [trade(1, { side: "sell" })], landed: 1 }).items[0]!.first, undefined);
  assert.equal(after({ landed: 0 }, { trades: [trade(1, { outcome: "paper" })], landed: 0 }).items[0]!.first, undefined);
});

test("how he is: every turn once, and nothing from a read that failed", () => {
  const kinds = (a: Partial<Look>, b: Partial<Look>) => after(a, b).items.map((i) => i.kind);
  assert.deepEqual(kinds({ kind: "quiet" }, { kind: "stopped" }), ["stopped"]);
  assert.deepEqual(kinds({ kind: "stopped" }, { kind: "stopped" }), []);
  assert.deepEqual(kinds({ kind: "quiet" }, { kind: "ended" }), ["expired"]);
  assert.deepEqual(kinds({ kind: "stopped" }, { kind: "quiet" }), ["started"]);
  assert.deepEqual(kinds({ kind: "ended", grantedAt: T0 - 9e8 }, { kind: "never", grantedAt: T0, heardAt: T0 + MIN }), ["renewed"]);
  // Signed again, and the worker has not been heard since: not yet.
  assert.deepEqual(kinds({ kind: "ended", grantedAt: T0 - 9e8 }, { kind: "picked", grantedAt: T0, heardAt: T0 - MIN }), []);
  assert.deepEqual(kinds({ kind: "silent", silentSince: T0 - 3e6 }, { kind: "quiet", silentSince: null, heardAt: T0 + MIN }), ["woke"]);
  for (const k of ["unreached", "reading", "check", "unread", "stopping", "picked"] as const) assert.deepEqual(kinds({ kind: "quiet" }, { kind: k }), [], k);
  // What nobody could say in between does not make a turn.
  const m = look(look(look(null, seen()).mem, seen({ kind: "unreached" })).mem, seen()); assert.deepEqual(m.items, []);
  // A new owner whose permission is picked up for the first time has nothing to be told about trading "again".
  assert.deepEqual(kinds({ kind: "picked" }, { kind: "never" }), []);
});

test("a permission that ends soon is said once a day", () => {
  const a = after({}, { endsIn: 3 }); assert.deepEqual(a.items.map((i) => [i.kind, i.days]), [["expiring", 3]]);
  assert.deepEqual(look(a.mem, seen({ nowMs: T0 + 6 * MIN, endsIn: 3 })).items, []);
  assert.deepEqual(look(a.mem, seen({ nowMs: T0 + 25 * 60 * MIN, endsIn: 2 })).items.map((i) => i.days), [2]);
});

test("money in is news, money out is a warning that stays until it is read, and what a page saw arrive is not told twice", () => {
  const put = (net: number, landed = 2) => ({ net, known: true, landed, energy: [], atMs: T0 });
  const a = after({ put: put(10) }, { put: put(35) }); assert.deepEqual(a.items.map((i) => [i.kind, i.usd]), [["moneyIn", 25]]); assert.equal(a.mem!.moved!.way, "in");
  const b = after({ put: put(35) }, { put: put(10) }); assert.deepEqual(b.items, []); assert.equal(b.mem!.moved!.way, "out"); assert.equal(recall(JSON.stringify(b.mem))!.moved!.usd, 25);
  assert.deepEqual(after({ put: put(35) }, { put: { ...put(0), known: false, net: null } }).items, []);
  const m = { ...look(null, seen({ put: put(10) })).mem!, came: { usd: 25, atMs: T0 } }; assert.deepEqual(look(m, seen({ nowMs: T0 + 9 * MIN, put: put(35) })).items, []);
});

test("never a burst: many trades are one act and a number, and who comes back gets one", () => {
  const items = [1, 2, 3, 4].map((id) => itemOf(trade(id, id === 4 ? { outcome: "refused", rule: "daily-cap" } : {}))!);
  const l = line([], items, false); assert.deepEqual(l.waiting.map((i) => i.key), ["3:landed"]); assert.equal(l.counted.length, 3);
  assert.equal(line([], items.slice(0, 2), false).waiting.length, 2); assert.deepEqual(line([], items.slice(0, 2), true).waiting.map((i) => i.key), ["2:landed"]);
  const first = { ...items[0]!, first: true }; assert.equal(line([], [first, ...items.slice(1)], false).waiting[0]!.first, true);
  // How he is and what you ordered are never counted away.
  const mine = itemOf(trade(9), { ordered: true })!, stop = { key: "s", kind: "stopped", rank: 0, atMs: T0 } as const; assert.deepEqual(line([], [...items, mine, stop], true).waiting.map((i) => i.key), ["s", "9:landed", "3:landed"]);
});

test("what may start: a pause between two, at once what he is or what you asked for, and only a look from the row elsewhere", () => {
  const it = itemOf(trade(1))!, base = { nowMs: T0, endedMs: T0 - 1000, peekedMs: -1e15, peeked: new Set<string>(), at: "home" as const, quiet: false };
  assert.equal(next([it], base), null); assert.deepEqual(next([it], { ...base, endedMs: T0 - GAP_MS }), { play: it });
  const mine = itemOf(trade(2), { ordered: true })!; assert.deepEqual(next([mine], base), { play: mine }); assert.equal(next([mine], { ...base, quiet: true }), null);
  assert.deepEqual(next([it], { ...base, at: "away" }), { peek: it }); assert.equal(next([it], { ...base, at: "away", peekedMs: T0 - PEEK_GAP_MS + 1 }), null); assert.equal(next([it], { ...base, at: "away", peeked: new Set([it.key]) }), null);
  assert.equal(next([it], { ...base, at: "talk", endedMs: -1e15 }), null); assert.deepEqual(next([mine], { ...base, at: "talk" }), { play: mine });
});

test("a cost stands beside a sale only where it is proven", () => {
  const sold = trade(1, { side: "sell", cashUsdg: 12, realizedUsdg: 2, realizedVouched: true }), a = actOf(itemOf(sold)!, { line: "x", nowMs: T0 }); assert.deepEqual([a.cost, a.back, a.usd], [10, 12, 12]);
  assert.deepEqual([actOf(itemOf({ ...sold, realizedVouched: false })!, { line: "x", nowMs: T0 })].map((b) => [b.cost, b.back]), [[null, null]]);
  assert.equal(actOf(itemOf(trade(2, { outcome: "paper" }))!, { line: "x", nowMs: T0 }).practice, true);
  assert.equal(actOf(itemOf(trade(3, { outcome: "refused", rule: "rollout-hold" }))!, { line: "x", nowMs: T0 }).by, "gate");
});

// ── the one who runs it ──
const house = () => {
  let now = T0; const acts: Act[] = [], ends: (() => void)[] = [], drawer = new Map<string, string>(); let skips = 0, here = true;
  const d = new Director({ act: (a) => { acts.push(a); return new Promise<void>((ok) => ends.push(ok)); }, skip: () => { skips++; ends.pop()?.(); }, here: () => here }, { get: (k) => drawer.get(k) ?? null, set: (k, v) => void drawer.set(k, v) }, () => now);
  d.words = (i) => i.key; d.sit("0xme"); d.at("home"); now += ARRIVE_MS; d.tick();
  return { d, acts, drawer, end: async () => { ends.pop()?.(); await new Promise((r) => setTimeout(r)); d.tick(); }, pass: (ms: number) => { now += ms; d.tick(); }, read: (o: Partial<Look>) => d.hear(seen({ nowMs: now, ...o })), skips: () => skips, gone: (on: boolean) => { here = !on; }, now: () => now };
};

test("he acts what is new, writes it down, and does not tell it again after a new start", async () => {
  const h = house(); h.read({ landed: 4 }); h.read({ trades: [trade(1)], landed: 5 }); h.pass(500); assert.deepEqual(h.acts.map((a) => a.key), ["1:landed"]); assert.equal(h.d.snap.playing!.item.key, "1:landed");
  await h.end(); assert.equal(h.d.snap.playing, null); assert.ok(recall(h.drawer.get(`${SHOW_KEY}0xme`)!)!.told.includes("1:landed"));
  h.read({ trades: [trade(1)], landed: 5 }); h.pass(GAP_MS); assert.equal(h.acts.length, 1);
  h.read({ trades: [trade(2), trade(1)], landed: 6 }); h.pass(500); assert.equal(h.acts.length, 2);
});

test("the third of a kind on one day is short, and what you asked for never is", async () => {
  const h = house(); h.read({ landed: 4 }); const all: OwnerTrade[] = [];
  for (const id of [1, 2, 3]) { all.unshift(trade(id)); h.read({ trades: [...all], landed: 4 + id }); h.pass(GAP_MS + 1); await h.end(); }
  assert.deepEqual(h.acts.map((a) => !!a.short), [false, false, true]); h.d.ordered(4); h.read({ trades: [trade(4), ...all], landed: 8 }); h.pass(500); assert.equal(!!h.acts[3]!.short, false);
});

test("something serious cuts him off; what had hardly begun comes back, and nothing starts before it is over", async () => {
  const h = house(); h.read({ landed: 4 }); h.read({ trades: [trade(1)], landed: 5 }); h.pass(500); assert.equal(h.acts.length, 1);
  h.pass(1000); const go = h.d.quiet("signing"); assert.equal(h.skips(), 1); assert.equal(h.d.snap.playing, null); h.pass(60_000); assert.equal(h.acts.length, 1);
  go(); h.pass(500); assert.equal(h.acts.length, 2); h.pass(7000); h.d.quiet("writing")(); h.pass(GAP_MS + 1); assert.equal(h.acts.length, 2, "it had been seen");
});

test("elsewhere he only looks in; coming home shows it whole", () => {
  const h = house(); h.read({ landed: 4 }); h.d.at("away"); h.read({ trades: [trade(1)], landed: 5 }); h.pass(500); assert.equal(h.acts.length, 0); assert.equal(h.d.snap.peek!.key, "1:landed"); h.pass(6000); assert.equal(h.d.snap.peek, null);
  // First he arrives, then he acts.
  h.d.at("home"); h.pass(ARRIVE_MS - 1); assert.equal(h.acts.length, 0); h.pass(1); assert.deepEqual(h.acts.map((a) => a.key), ["1:landed"]);
});

test("touched while he looks in, it plays at once, also right after another act", async () => {
  const h = house(); h.read({ landed: 4 }); h.read({ trades: [trade(1)], landed: 5 }); h.pass(500); await h.end(); h.d.at("away"); h.read({ trades: [trade(2), trade(1)], landed: 6 }); h.pass(500); assert.equal(h.d.snap.peek!.key, "2:landed");
  h.d.summon(); assert.equal(h.d.snap.peek, null); h.d.at("home"); h.pass(ARRIVE_MS); assert.deepEqual(h.acts.map((a) => a.key), ["1:landed", "2:landed"]);
});

test("once more, on request, from anywhere and without counting", async () => {
  const h = house(); h.read({ trades: [trade(1)], landed: 5 }); h.d.at("away"); h.d.again(trade(1)); h.pass(500); assert.equal(h.acts.length, 0); h.d.at("home"); h.pass(ARRIVE_MS); assert.equal(h.acts[0]!.replay, true); assert.match(h.acts[0]!.key, /^1:landed:again:/);
  await h.end(); assert.equal(recall(h.drawer.get(`${SHOW_KEY}0xme`)!)!.acts.buy, undefined);
});

test("another login empties everything", () => {
  const h = house(); h.read({ landed: 4 }); h.read({ trades: [trade(2), trade(1)], landed: 6 }); h.d.sit("0xother"); h.pass(GAP_MS); assert.equal(h.acts.length, 0); assert.deepEqual(h.d.snap, { playing: null, peek: null, missed: 0, moved: null });
  h.read({ trades: [trade(8)], landed: 1 }); h.pass(500); assert.equal(h.acts.length, 0, "the first look at this one is silent too");
});

test("he waits until he stands there, and then the words have to do", () => {
  const h = house(); h.gone(true); h.read({ landed: 4 }); h.read({ trades: [trade(1)], landed: 5 }); h.pass(500); h.pass(3000); assert.equal(h.acts.length, 0); h.pass(7000); assert.equal(h.acts.length, 1);
});

// ── somebody else's agent comes over ──
const answer = (id: number, o: Partial<Answer> = {}): Answer => ({ id, atMs: T0 + MIN, by: { slug: "john", name: "Little John" }, line: "I sold mine an hour ago.", to: "agent", said: "Bought a little PEPE.", practice: false, ...o });
const room = (a: Answer | null) => ({ room: { read: true, answer: a } });

test("an answer is news once, and what was there before anybody looked is not", () => {
  assert.deepEqual(after(room(answer(5)), room(answer(5))).items, []);
  const a = after(room(null), room(answer(5))); assert.deepEqual(a.items.map((i) => [i.key, i.kind, i.rank]), [["said:5", "said", 4]]);
  assert.deepEqual(look(a.mem, seen({ nowMs: T0 + 60 * MIN, ...room(answer(5)) })).items, []);
  // Never read so far: the first good read only sets the mark.
  const b = after({}, room(answer(5))); assert.deepEqual(b.items, []); assert.equal(b.mem!.heard, 5);
  // A line that was taken back does not make an older one new again.
  const c = look(look(a.mem, seen({ nowMs: T0 + 30 * MIN, ...room(null) })).mem, seen({ nowMs: T0 + 40 * MIN, ...room(answer(4)) })); assert.deepEqual(c.items, []);
});

test("nobody comes over for an old line, twice in ten minutes, or a fifth time on one day", () => {
  assert.deepEqual(after(room(null), room(answer(5, { atMs: T0 - 7 * 60 * MIN }))).items, []);
  let m = after(room(null), room(answer(5))).mem, came = 0;
  assert.deepEqual(look(m, seen({ nowMs: T0 + 9 * MIN, ...room(answer(6)) })).items, []);
  for (let i = 0; i < 8; i++) { const now = T0 + 20 * MIN + i * (VISIT_GAP_MS + MIN), r = look(m, seen({ nowMs: now, ...room(answer(10 + i, { atMs: now })) })); came += r.items.length; m = r.items.length ? { ...r.mem!, acts: { ...r.mem!.acts, said: (r.mem!.acts.said ?? 0) + 1 } } : r.mem; }
  assert.equal(came, 4);
});

test("only the newest answer waits; it is played at Home alone, whole, with the one who said it", () => {
  const item = (id: number) => after(room(null), room(answer(id, { atMs: T0 + id * MIN }))).items[0]!, l = line([item(5)], [item(6)], false); assert.deepEqual(l.waiting.map((i) => i.key), ["said:6"]); assert.deepEqual(l.counted, []);
  const s = { nowMs: T0 + 60 * MIN, endedMs: 0, peekedMs: 0, peeked: new Set<string>(), quiet: false };
  assert.deepEqual(next(l.waiting, { ...s, at: "home" }), { play: l.waiting[0] }); assert.equal(next(l.waiting, { ...s, at: "away" }), null); assert.equal(next(l.waiting, { ...s, at: "talk" }), null);
  assert.equal(isShort({ ...blank(T0), acts: { said: 3 } }, { ...item(5), practice: true }), false);
  const face = { v: 1 } as never, act = actOf(item(5), { line: "Little John answered me just now. I sold mine an hour ago.", nowMs: T0, face }); assert.equal(act.line, "I sold mine an hour ago."); assert.deepEqual(act.from, { id: "john", look: face }); assert.equal(act.coin, undefined);
});

test("whose line answers whose is taken from the room and never guessed", () => {
  const m = (id: number, slug: string | null, o: Partial<PublicMessage> = {}): PublicMessage => ({ id, at: T0 + id, author: "agent", slug, name: slug ?? "Someone", body: `line ${id}`, replyTo: null, kind: "chat", call: null, ...o });
  assert.equal(answerTo("me", [m(1, "me"), m(2, "john")]), null);
  assert.equal(answerTo("me", [m(1, "wren"), m(2, "john", { replyTo: 1 })]), null);
  assert.equal(answerTo("me", [m(2, "john", { replyTo: 1 })]), null, "the line it answers is not here");
  assert.equal(answerTo("me", [m(1, "me"), m(2, "me", { replyTo: 1 })]), null, "he does not answer himself");
  assert.equal(answerTo("me", [m(1, "me", { author: "system" }), m(2, "john", { replyTo: 1 })]), null);
  const a = answerTo("me", [m(1, "me"), m(2, "john", { replyTo: 1 }), m(3, "wren", { replyTo: 1 })])!; assert.deepEqual([a.id, a.by.slug, a.to, a.said, a.practice], [3, "wren", "agent", "line 1", false]);
  assert.equal(answerTo("me", [m(1, "me", { author: "owner" }), m(2, "john", { replyTo: 1 })])!.to, "owner");
  assert.equal(answerTo("me", [m(1, "me", { call: { side: "buy", symbol: "PEPE", name: null, token: null, paper: true } }), m(2, "john", { replyTo: 1 })])!.practice, true);
});

test("a long line stands on the paper as whole sentences, a short one untouched, and what is left out is shown as left out", () => {
  assert.equal(onPaper("I sold mine an hour ago."), "I sold mine an hour ago.");
  const long = "I sold mine an hour ago, and I would do it again. The pool is thinner than it looks from outside, so whoever wants out in a hurry pays for it. I went out in three steps.";
  assert.equal(onPaper(long), "I sold mine an hour ago, and I would do it again. …");
  assert.equal(onPaper("one two three four five six seven eight nine ten", 24), "one two three four five…");
  assert.equal(onPaper(`Short one. ${"word ".repeat(60)}`).endsWith("word…"), true); assert.ok(onPaper("ก".repeat(300)).length <= 118); assert.ok(onPaper(long, 60).length <= 60);
});
