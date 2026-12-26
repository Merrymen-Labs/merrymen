/**
 * THE RANKING IN ITS GROUPS.
 *
 * The rows go through `boardOrder` and `performanceFromWire`, as on the page.
 * The agents have the shape /api/leaderboard sends; names are invented. The
 * words of one row are held by the older tests that came with them.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { performanceFromWire } from "@/terminal/agent-performance";
import { boardOrder } from "@/terminal/board-order";
import type { LiveAgent, RetiredAgent } from "@/terminal/live";
import { readRanking } from "./board-rows";

const NOW_SEC = Date.UTC(2026, 11, 25, 14, 5, 0) / 1000;
const book = (over: object = {}) => performanceFromWire({
  book: "live", equityUsdg: null, equityAt: NOW_SEC - 60, pnlUsdg: null, pnlBps: null, pnlAt: NOW_SEC - 60, publicBook: false, gasComplete: true, held: false,
  fills: 9, fillsAtMark: 9, lastFillAt: NOW_SEC - 900, funded: true, valuation: "current", gasOps: null, underReview: false, ...over,
});
const agent = (name: string, over: Partial<LiveAgent> = {}): LiveAgent => ({
  slug: name.toLowerCase(), name, handle: null, owner: null, pnlBps: null, unrankedWhy: null, curve: [], landed: 0, filledPaper: 0, liveFills: 0, paperFills: 0,
  mode: "live", last: null, thesis: "", glance: { id: "custom", known: false, label: "" }, performance: book(), ...over,
});
const real = (name: string, bps: number, over: Partial<LiveAgent> = {}) => agent(name, { pnlBps: bps, liveFills: 9, landed: 9, performance: book({ pnlBps: bps }), ...over });
/** A practice book, as the live site sends all of them today. */
const practising = (name: string, bps: number, fills: number, over: Partial<LiveAgent> = {}) => agent(name, {
  mode: "paper", unrankedWhy: "paper", paperPnlBps: bps, filledPaper: fills, paperFills: fills, performance: book({ book: "paper", pnlBps: bps, fills, fillsAtMark: fills, funded: null }), ...over,
});
const retiredRow = (over: Partial<RetiredAgent> = {}): RetiredAgent => ({ slug: "old", name: "Old", book: "paper", pnlBps: 8802.5, pnlUsdg: null, estimated: false, trades: 1, lastValuedAt: NOW_SEC - 90_000, ...over });

const ranking = (agents: LiveAgent[], over: Partial<Parameters<typeof readRanking>[0]> = {}) => readRanking({ rows: boardOrder(agents), folded: 0, nowSec: NOW_SEC, read: "ok", retiredAgents: [], ...over });
const groups = (agents: LiveAgent[]) => ranking(agents).groups.map((g) => [g.caption, g.rows.map((r) => [r.place, r.a.name, r.words])]);

describe("the groups of the ranking", () => {
  it("ranks real returns alone; a practice return stands below them without a place, and the rest say why they have none", () => {
    assert.deepEqual(groups([
      practising("Ash", 880, 4), real("Tuck", -310), agent("Reed", { performance: book({ fills: 0, fillsAtMark: 0 }) }), real("Wren", 1240, { performance: book({ pnlBps: 1240, pnlEstimated: true }) }),
      agent("Hob", { performance: book({ fills: 0, fillsAtMark: 0, funded: false }) }), agent("Fen", { performance: book({ pnlBps: 500, underReview: true }), unrankedWhy: "review-pending" }), agent("Sedge", { liveFills: 2, performance: book({ fills: 2, fillsAtMark: 0 }) }),
    ]), [
      ["Ranked, real money", [[1, "Wren", "≈ +12.4%"], [2, "Tuck", "−3.1%"]]],
      ["Shows a return, not ranked", [["—", "Ash", "+8.8%"]]],
      ["No return yet", [["—", "Reed", "Funded · no trades yet"], ["—", "Hob", "No deposit yet"], ["—", "Fen", "Return under review"], ["—", "Sedge", "Awaiting first valuation"]]],
    ]);
  });

  it("leaves out a group with nobody in it, as on a day when all of them practise", () => {
    const day = ranking([practising("Ash", 0, 0), practising("Tuck", 0, 0)]);
    assert.deepEqual([day.state, day.words, day.strip, day.groups.map((g) => g.id)], ["ready", "Nobody has a ranked real return yet.", null, ["none"]]);
  });

  it("a row says whether practice money made it, by the book it was measured on", () => {
    const rows = ranking([real("Wren", 5), practising("Ash", 880, 4), real("Moved", 7, { mode: "paper", pnlBps: null }), agent("New", { mode: "paper", performance: undefined }), agent("Fresh", { mode: "paper", performance: book({ book: null }) }), agent("Hob", { performance: book({ book: null }) })]).groups.flatMap((g) => g.rows);
    assert.deepEqual(rows.map((r) => [r.a.name, r.practice]), [["Wren", false], ["Ash", true], ["Moved", false], ["New", true], ["Fresh", true], ["Hob", false]]);
  });

  it("counts practice trades apart, and never calls anything else a trade", () => {
    const trades = (over: Partial<LiveAgent>) => ranking([agent("Wren", over)]).groups[0]!.rows[0]!.trades;
    assert.equal(trades({ liveFills: 31, paperFills: 1 }), "31 trades, 1 practice trade");
    assert.equal(trades({ liveFills: 0, paperFills: 1_204, filledPaper: 1_300 }), "1,204 practice trades");
    assert.equal(trades({ liveFills: 0, landed: 2 }), "No trades yet", "a deposit that landed is no trade");
    assert.equal(trades({ liveFills: undefined, paperFills: undefined, landed: 1, filledPaper: 2 }), "1 trade, 2 practice trades", "an older server counts only these");
  });

  it("knows the reader's own, and says no more about an agent than was told or proven", () => {
    const [mine, other] = ranking([real("Wren", 5, { glance: { id: "steady-basket", label: "" }, owner: "@somebody", ownerVerified: true }), real("Tuck", 4, { owner: "@typed", profileAvailable: false })], { mineSlug: "wren" }).groups[0]!.rows as [never, never] as { mine: boolean; how: string | null; owner: string | null; opens: boolean }[];
    assert.deepEqual([mine!.mine, mine!.how, mine!.owner, mine!.opens], [true, "Steady basket", "@somebody", true]);
    assert.deepEqual([other!.mine, other!.how, other!.owner, other!.opens], [false, null, null, false]);
  });

  it("lists retired accounts last, by the server's count, with no place", () => {
    const { retired } = ranking([], { folded: 1_203, retiredAgents: [retiredRow(), retiredRow({ slug: null, book: "live", pnlBps: null, trades: 0 })] });
    assert.equal(retired!.caption, "Retired accounts (1,203)");
    assert.deepEqual(retired!.rows.map((r) => [r.slug, r.words, r.trades, r.practice]), [["old", "+88.0%", "1 paper trade", true], [null, "No trades", "No trades", false]]);
    assert.equal(ranking([]).retired, null);
  });
});

describe("the strip above the ranking", () => {
  const strip = (...bps: number[]) => ranking(bps.map((b, i) => real(`N${i}`, b)), { mineSlug: "n4" }).strip!;
  const marks = (...bps: number[]) => strip(...bps).marks.map((m) => m.words);
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

  it("puts every ranked return on one straight scale, a loss on the other side of 0", () => {
    const { flags, marks: at } = strip(1_240, -310);
    assert.deepEqual(flags.map((f) => [f.place, f.name, f.bps]), [[1, "N0", 1_240], [2, "N1", -310]]);
    const x = (words: string) => at.find((m) => m.words === words)!.x;
    near((flags[0]!.x - x("0%")) / (x("+5%") - x("0%")), 12.4 / 5);
    near((flags[1]!.x - x("0%")) / (x("+5%") - x("0%")), -3.1 / 5);
    assert.deepEqual([at[0]!.x, at.at(-1)!.x], [0, 1]);
  });

  it("reaches the furthest return, and leaves room on both sides of 0", () => {
    assert.deepEqual(marks(1_240, -310), ["−5%", "0%", "+5%", "+10%", "+15%"]);
    assert.deepEqual(marks(0), ["−10%", "0%", "+10%"]);
    assert.deepEqual(marks(-90_000), ["−1000%", "−500%", "0%", "+500%"]);
    assert.deepEqual(marks(3), ["−0.01%", "0%", "+0.01%", "+0.02%", "+0.03%"]);
    assert.deepEqual(marks(0.55), ["−0.002%", "0%", "+0.002%", "+0.004%", "+0.006%"], "no long tail of digits");
    for (const bps of [[1, -9_999], [264_330], [7_777, 7_778], [-1]]) assert.ok(strip(...bps).flags.every((f) => f.x >= 0 && f.x <= 1), bps.join());
  });

  it("names the first three and the reader's own", () => {
    assert.deepEqual(strip(6, 5, 4, 3, 2, 1).flags.map((f) => [f.name, f.label]), [["N0", true], ["N1", true], ["N2", true], ["N3", false], ["N4", true], ["N5", false]]);
  });
});

describe("what stands there without rows", () => {
  it("tells not read, refused and empty apart, and says nothing about agents it did not read", () => {
    const of = (over: Partial<Parameters<typeof readRanking>[0]>) => { const r = ranking([], over); return [r.state, r.words, r.foot, r.retired?.caption ?? null]; };
    assert.deepEqual(of({ read: "unread" }), ["unread", "Looking up…", null, null]);
    assert.deepEqual(of({ read: "unreadable", folded: 3 }), ["refused", "We cannot read the ranking right now. That is our trouble.", null, null]);
    assert.deepEqual(of({}), ["empty", "Nobody has traded yet.", null, null]);
    assert.deepEqual(of({ folded: 3 }), ["empty", "No agent is running right now.", null, "Retired accounts (3)"]);
  });

  it("adds all of them up in one line, practice never among the real trades", () => {
    assert.equal(ranking([real("Wren", 5), real("Tuck", 4, { liveFills: 22, paperFills: 3 }), practising("Ash", 880, 409)]).foot, "Agents: 3. Trades with real money: 31. Practice trades: 412.");
    assert.equal(ranking([practising("Ash", 0, 0)]).foot, "Agents: 1. Trades with real money: 0. Practice trades: 0.");
  });
});
