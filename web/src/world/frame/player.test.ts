/**
 * WHAT HE ACTS IS A READING OF HIS OWNER'S AGENT, AND NEVER STANDS OVER WHAT IS WRONG WITH IT.
 *
 * Two old promises. A little figure that plays "busy" on a loop looks the same whether the worker is at the market or has
 * been dead for a week: on a page whose whole point is that you can see what your agent is really doing, that is a lie in
 * a place where nobody would look for one. And news about one trade goes by: "Bought PONS!" once stayed up for good, over
 * the words that said the permission had run out.
 */
import { bought, DAY, GRANT, HOUR, ME, MIN, NOW, open, sec, type Server } from "../stand-in";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { act } from "react";
import type { Act } from "../engine/api";
import { key, pointer } from "../kit/test-hand";
import { ARRIVE_MS, Director, SHOW_KEY } from "../logic/director";
import type { OwnerTrade } from "../logic/owner-feed";
import { howElsewhere, isWell, sentenceOf, type Kind } from "../logic/sentence";
import { blank, GAP_MS, inTrouble, itemOf, PEEK_MS, type Look } from "../logic/show";

const KINDS: readonly Kind[] = ["reading", "unreached", "visitor", "check", "stopping", "stopped", "ended", "picked", "picked-late", "old", "chain", "wide", "silent", "held", "not-open", "no-executor", "switched-off", "no-money", "no-fee", "unread", "bought", "sold", "refused", "failed", "dropped", "quiet", "no-trades", "never"];
const WELL = KINDS.filter((kind) => isWell({ kind } as never)), WRONG = KINDS.filter((k) => !WELL.includes(k));
const T0 = Date.UTC(2027, 0, 13, 12, 0);
const trade = (id: number, o: Partial<OwnerTrade> = {}): OwnerTrade => ({ key: `${id}:${o.outcome ?? "landed"}`, id, kind: "swap", op: "trade" as OwnerTrade["op"], side: "buy", status: "landed", outcome: "landed", rule: null, label: null, remedy: null, token: `0xcoin${id}`, symbol: `C${id}`, name: null, sizeUsdg: 5, cashUsdg: null, realizedUsdg: null, realizedVouched: false, hash: "0x1", atMs: T0 - HOUR, reason: "Volume came back.", ...o });
const read = (o: Partial<Look>): Look => ({ nowMs: T0, trades: [], landed: 0, put: null, kind: "quiet", grantedAt: T0 - DAY, heardAt: T0 - MIN, silentSince: null, endsIn: null, thought: null, room: { read: false, answer: null }, ...o });
/** The one who calls him on, with a clock in our hand. */
function house(at: "home" | "away" = "home") {
  let now = T0; const acts: Act[] = [], over: (() => void)[] = [], drawer = new Map<string, string>();
  const d = new Director({ act: (a) => { acts.push(a); return new Promise<void>((ok) => over.push(ok)); }, skip: () => over.pop()?.(), here: () => true }, { get: (k) => drawer.get(k) ?? null, set: (k, v) => void drawer.set(k, v) }, () => now);
  d.words = (i) => i.key; d.sit("0xme"); d.at(at); now += ARRIVE_MS; d.tick();
  return { d, acts: () => acts.map((a) => a.kind), read: (o: Partial<Look>) => d.hear(read({ nowMs: now, ...o })), pass: async (ms: number) => { now += ms; over.pop()?.(); await new Promise((r) => setTimeout(r)); d.tick(); } };
}

test("a buy is acted only when one is on record: sent, failed, turned back and never arrived each look like what they are", () => {
  const acted = (outcome: OwnerTrade["outcome"], o: Partial<OwnerTrade> = {}) => { const i = itemOf(trade(1, { outcome, ...o })); return i && [i.kind, i.practice ?? false]; };
  assert.deepEqual(acted("landed"), ["buy", false]); assert.deepEqual(acted("landed", { side: "sell" }), ["sell", false]);
  assert.deepEqual(acted("paper"), ["buy", true], "practice is acted as practice");
  assert.deepEqual([acted("pending"), acted("reverted"), acted("dropped"), acted("refused")].map((x) => x![0]), ["sent", "failed", "dropped", "refused"]);
  assert.equal(acted("unknown"), null);
});

test("nobody plays at work: what he does by himself is only for one who looks at you, and a silent agent is asleep in every place", () => {
  // The country itself cannot be drawn here, so the one line that lets him is read. Asleep, in the dark, at the wall: none of them.
  const world = readFileSync(new URL("../engine/world.ts", import.meta.url), "utf8");
  assert.match(world, /const FREE = new Set<Pose>\(\["you", "up"\]\);/); assert.match(world, /get free\(\) \{ return this\.place === "home" && FREE\.has\(this\.pose\)/);
  const silent = sentenceOf({ nowMs: T0, account: { session: { hosted: true, address: "0xme" }, status: { exists: true, grant: { grantedAt: 1, expiresAt: T0 / 1000 + 9e5 }, workerAliveAt: T0 / 1000 - 9 * 3600 } } as never, accountFailed: false, owner: "live", autonomy: { state: "live", rule: null, simulated: false }, silentSince: T0 / 1000 - 9 * 3600, checked: false, stop: { phase: "idle", acceptedAt: null, askedAt: null }, feed: null, books: "ok", why: null });
  assert.equal(silent.kind, "silent"); assert.equal(silent.how.pose, "asleep"); assert.equal(howElsewhere(silent).pose, "asleep");
});

test("while something is wrong no trade, no visitor and no thought stands over it; each waits until all is well", async () => {
  assert.deepEqual(KINDS.filter((kind) => inTrouble({ kind })), WRONG);
  for (const kind of WRONG) {
    const h = house(); h.read({ landed: 4, room: { read: true, answer: null }, thought: null }); await h.pass(500);
    const news: Partial<Look> = { landed: 5, trades: [trade(1)], thought: { atMs: T0, say: "I looked and held." }, room: { read: true, answer: { id: 5, atMs: T0, by: { slug: "john", name: "Little John" }, line: "I sold mine.", to: "agent", said: "Bought a little.", practice: false } } };
    h.read({ kind, ...news }); for (let i = 0; i < 6; i++) await h.pass(GAP_MS + 1);
    assert.deepEqual(h.acts().filter((k) => ["buy", "looked", "said"].includes(k)), [], kind);
    h.read({ kind: "quiet", ...news }); for (let i = 0; i < 8; i++) await h.pass(GAP_MS + 1);
    assert.deepEqual([...h.acts().filter((k) => ["buy", "looked", "said"].includes(k))].sort(), ["buy", "looked", "said"], `${kind}: it is told once all is well`);
  }
});

test("one that practises is at work, whatever keeps its real money back: its news is told", async () => {
  for (const kind of ["switched-off", "not-open", "no-money", "no-fee"] as Kind[]) {
    const h = house(); h.read({ kind, practising: true, landed: 0 }); await h.pass(500); h.read({ kind, practising: true, landed: 0, trades: [trade(1, { outcome: "paper", status: "paper" })] }); await h.pass(GAP_MS + 1); assert.deepEqual(h.acts(), ["buy"], kind); assert.equal(h.d.snap.playing?.item.practice, true);
  }
});

test("what its owner asked for does not wait, and neither does money that came", async () => {
  const put = (net: number) => ({ net, known: true, landed: 4, energy: [], atMs: T0 }), h = house(); h.read({ landed: 4, put: put(10) }); await h.pass(500);
  h.d.ordered(1); h.read({ kind: "no-money", landed: 5, trades: [trade(1, { side: "sell" })], put: put(35) }); for (let i = 0; i < 4; i++) await h.pass(GAP_MS + 1);
  assert.deepEqual(h.acts(), ["sell", "moneyIn"]);
});

test("in another place he does not look in with a trade either while something is wrong, and the tag goes by its own clock", async () => {
  const h = house("away"); h.read({ landed: 4 }); await h.pass(500); h.read({ kind: "ended", landed: 5, trades: [trade(1)] }); await h.pass(500); assert.notEqual(h.d.snap.peek?.kind, "buy");
  const g = house("away"); g.read({ landed: 4 }); await g.pass(500); const news = { landed: 5, trades: [trade(1)] }; g.read(news); await g.pass(500); assert.equal(g.d.snap.peek?.key, "1:landed");
  // The timer once hung on the list of trades. Every read brought a new list, so a read within the seconds kept the words up for good.
  await g.pass(PEEK_MS - 1000); g.read({ ...news, trades: [...news.trades] }); assert.equal(g.d.snap.peek?.key, "1:landed"); await g.pass(1001); assert.equal(g.d.snap.peek, null);
  g.read({ ...news, trades: [...news.trades] }); await g.pass(10 * MIN); assert.equal(g.d.snap.peek, null, "read again, it is the same news");
});

/** Somebody who was here four days ago comes back. */
const back = { before: (w: Window) => w.localStorage.setItem(SHOW_KEY + ME.toLowerCase(), JSON.stringify({ ...blank(NOW - 4 * DAY), told: ["7:landed"], landed: 4, well: true, granted: GRANT.grantedAt * 1000 })) };
type Page = Awaited<ReturnType<typeof open>>;
/** Ten seconds go by and the page notices. */
const beat = async (p: Page) => { p.later(10_000); await act(async () => { await new Promise((r) => setTimeout(r, 430)); }); };
const RAN_OUT = { grant: { ...GRANT, expiresAt: sec(NOW - 2 * DAY) } };
/** A touch anywhere ends what plays. While the finger is down nothing on the page changes, so it is lifted again. */
const touch = async (p: Page) => { for (const e of ["pointerdown", "pointerup"]) await pointer(p.dom, document.body, e); };
/** Something else is so from now on, and the page looks. */
const then = async (p: Page, side: Server, ms = 2 * MIN) => { p.now(side); p.later(ms); await act(async () => { document.dispatchEvent(new Event("visibilitychange")); }); await p.settle(); };
const head = (p: Page) => p.text(".home-said h1");

test("somebody who comes back to a permission that ran out reads that, and the bow that renews it stays where it is", async () => {
  const feed = { trades: [bought(8, 5, 2 * DAY + 3 * HOUR), bought(7, 5, 5 * DAY)], landed: 5 }, side: Server = { status: RAN_OUT, feed }, p = await open("/home", side, back);
  try {
    let said = 0; const line = p.container.querySelector<HTMLElement>('p[role="status"][aria-live="polite"]')!;
    for (let i = 0; i < 8; i++) { await beat(p); if (/permission has ended/.test(line.textContent ?? "")) said++; assert.match(head(p), /^My permission ended on /, `after ${(i + 1) * 10} seconds`); assert.ok(p.find("Renew it"), "the bow is gone"); assert.doesNotMatch(line.textContent ?? "", /Bought/); }
    assert.ok(p.find(/^Last: bought PEPE/), "the trade itself is not hidden: it has its own line");
    // It is said to a screen reader as well, by a line of its own: what lies inside of a picture is never read out.
    assert.ok(said > 0, "nobody was told aloud"); assert.equal(line.closest('[role="img"],[aria-hidden="true"]'), null);
    // Signed anew and picked up: now there is room for what happened before.
    await then(p, { feed, status: { grant: { ...GRANT, grantedAt: sec(NOW), expiresAt: sec(NOW + 30 * DAY) }, workerAliveAt: sec(NOW + 2 * MIN) } });
    const heard = new Set<string>(); for (let i = 0; i < 8 && ![...heard].some((s) => /^Bought/.test(s)); i++) { await touch(p); await beat(p); heard.add(line.textContent ?? ""); }
    assert.ok([...heard].some((s) => /^Bought \$5 of PEPE/.test(s)), [...heard].join(" | "));
  } finally { await p.done(); }
});

test("a trade that was left open steps aside when the permission ends, and whoever wants it back can have it", async () => {
  const feed = { trades: [bought(9, 5, 30 * MIN, "rejected", { reject_rule: "daily-cap", tx_hash: null }), bought(8, 5, 50 * MIN), bought(7, 5, 5 * DAY)], landed: 5 }, p = await open("/home", { feed }, back);
  try {
    // While all is well, what was acted stays: also if it is not the last thing that happened.
    for (let i = 0; i < 6 && !/^Bought/.test(head(p)); i++) await beat(p); await touch(p); assert.match(head(p), /^Bought \$5 of PEPE/); await beat(p); assert.match(head(p), /^Bought \$5 of PEPE/); assert.ok(p.find("back to now"));
    await then(p, { feed, status: { grant: { ...GRANT, expiresAt: sec(NOW - MIN) } } }); assert.match(head(p), /^My permission ended/); assert.ok(p.find("Renew it")); assert.equal(p.find("back to now"), null);
    await key(p.dom, document.body, "keydown", "ArrowLeft"); assert.doesNotMatch(head(p), /permission/); await p.tap("back to now"); assert.ok(p.find("Renew it"));
    // Quick fingers: what had only just been leafed to does not come back over it a moment later.
    await beat(p); assert.match(head(p), /^My permission ended/); assert.ok(p.find("Renew it"));
  } finally { await p.done(); }
});

test("practice is told as practice, and then what keeps real money back stands again", async () => {
  const practice = { mode: "paper", liveBlocker: "live-not-enabled" }, feed = { trades: [bought(8, 5, 50 * MIN, "paper", { tx_hash: null }), bought(7, 5, 5 * DAY, "paper", { tx_hash: null })], landed: 0 }, p = await open("/home", { feed, status: practice }, back);
  try {
    assert.equal(head(p), "Real trading is switched off."); const seen = new Set<string>(); for (let i = 0; i < 6 && ![...seen].some((s) => /PEPE/.test(s)); i++) { await beat(p); seen.add(head(p)); }
    const news = [...seen].find((s) => /PEPE/.test(s)); assert.match(news ?? "", /practice/i, [...seen].join(" | ")); await touch(p); await beat(p); assert.equal(head(p), "Real trading is switched off."); assert.ok(p.find(/^Last, in practice: bought PEPE/));
  } finally { await p.done(); }
});
