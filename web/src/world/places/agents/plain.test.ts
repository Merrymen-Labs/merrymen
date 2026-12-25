import assert from "node:assert/strict";
import test from "node:test";
import { performanceOf } from "@/terminal/agent-performance";
import type { ProfileAgent } from "@/terminal/profile-view";
import { CHART_WINDOWS, statsParts, thesisOfHow } from "@/terminal/profile-view";
import { HISTORY_WORDS, returnNotes } from "../../logic/useAgentProfile";
import { bookWords } from "../../logic/useBookSwitch";
import { sayOf } from "../../words";
import * as profile from "./plain";
import { AGENTS } from "./words";

const say = sayOf(AGENTS), plain = (s: string) => profile.plain(s, say), plainAll = (s: string) => profile.plainAll(s, say);

const OLD = /\b(paper|gas|gasless|equity|capital|contributed|accounting|epoch|P&L|portfolio|reconcil\w*|Chart:)\b|—/i;
const agent = (o: Record<string, unknown>, p: Record<string, unknown> | null = {}) => ({ slug: "a", name: "A", mode: "live", landed: 1, ...o, ...(p ? { performance: { book: "live", equityUsdg: 10, equityAt: 1_700_000_000, pnlUsdg: 1, pnlBps: 100, pnlAt: 1_700_000_000, publicBook: true, gasComplete: true, held: false, fills: 3, fillsAtMark: 3, lastFillAt: null, funded: true, valuation: "current", ...p } } : {}) }) as unknown as ProfileAgent;
const SOME = [agent({}), agent({ mode: "paper" }, { book: "paper" }), agent({ mode: "paper" }, { book: "paper", pnlBps: null }), agent({}, { gasComplete: false, pnlEstimated: true }), agent({}, { gasComplete: false }), agent({ gasless: true, gas: { usdg: 0, unpricedTrades: 0 } }), agent({ publicBook: true, gas: { usdg: 0.21, unpricedTrades: 2 } }), agent({}, { held: true, valuation: "awaiting" }), agent({}, { book: null, equityAt: null, pnlAt: null }), ...["paper", "inactive", "no-deposit", "never-filled", "contributions-unevidenced", "quality-unknown", "gas-pending", "review-pending"].map((unrankedWhy) => agent({ unrankedWhy }, null))];

test("nothing on a profile is said in the old words", () => {
  for (const a of SOME) { const r = performanceOf(a, 1_700_000_100); for (const n of returnNotes(a, r)) { assert.doesNotMatch(plain(n), OLD); assert.match(plain(n), /^[A-Z].*[.]$/); } assert.doesNotMatch(plainAll(r.title), OLD); assert.match(plainAll(r.title), /^[A-Z][^]*[^.]\.$/); if (r.note) assert.doesNotMatch(plain(r.note), OLD); }
  for (const w of Object.values(HISTORY_WORDS)) assert.doesNotMatch(plain(w), OLD);
  for (const w of statsParts({ tradeCount: 9, tradeCountFloor: true, avgHoldSec: 7000, joinedAt: 1_700_000_000, paper: true, gasless: false }).concat(statsParts({ tradeCount: 1, tradeCountFloor: false, avgHoldSec: null, joinedAt: null, paper: false, gasless: true }))) assert.doesNotMatch(plain(w), OLD);
});
test("network fees that could not be read are said to be so, never as nothing paid", () => {
  const open = agent({ publicBook: true, gas: { usdg: null, unpricedTrades: 0 } }), notes = returnNotes(open, performanceOf(open, 1_700_000_100)).map(plain);
  assert.deepEqual(notes, ["Its network fees could not be read just now."]);
  // A book that keeps its dollars to itself has no such figure to begin with, and says nothing of it.
  const closed = agent({ publicBook: false, gas: { usdg: null, unpricedTrades: 0 } }); assert.deepEqual(returnNotes(closed, performanceOf(closed, 1_700_000_100)), []);
});
test("figures and times come through untouched", () => {
  assert.equal(plain("Recorded gas cost this accounting period: $0.21. 2 trades had gas we could not price; this is not the full cost."), "Network fees on record: $0.21. 2 trades had fees we could not price, so this is not all of it.");
  assert.equal(plain("Chart: time-weighted return over the last 7 days, adjusted for deposits and withdrawals."), "The land is its return over the last 7 days, with money put in and taken out left aside.");
  assert.equal(plain("1,204+ paper trades"), "1,204+ practice trades"); assert.equal(plain("avg hold 7h 12m"), "holds for about 7h\u00a012m");
});
test("how it goes about it, over which time and what it keeps to itself are said in the words of this place, and read in English as before", () => {
  const all = [...(["steady-basket", "weekend-gap", "even-keel", "dip-hunter", "trencher"] as const).map((id) => thesisOfHow({ kind: "strategy", name: id })), thesisOfHow({ kind: "model", model: null, provider: null }), thesisOfHow({ kind: "model", model: "glm-5", provider: "Groq" })].filter(Boolean);
  assert.ok(all.length >= 6, String(all.length)); const known = Object.values(AGENTS) as string[]; const marked = sayOf(Object.fromEntries(Object.keys(AGENTS).map((k) => [k, `<${k}>`])) as unknown as typeof AGENTS);
  for (const s of all) { assert.match(profile.plain(s, marked), /^<how\w+>$/, s); if (!/ via /.test(s)) /* Whether a sale goes through is for the market to say: here it is tried. */ if (!s.startsWith("Trades newly launched")) assert.equal(plain(s), s.replace("it follows", "it watches")); }
  // The hunt is the one that is told anew: what it buys today, how often, and that it sells by rules and not by a promise.
  const hunt = plain(thesisOfHow({ kind: "strategy", name: "trencher" })!); assert.equal(hunt, AGENTS.howNew); for (const what of [/many people trade/, /cost little to trade/, /at most two a day/, /rules of its own/]) assert.match(hunt, what); assert.doesNotMatch(hunt, /new|risk|the moment/);
  assert.equal(plain("Reads the market and decides each trade with glm-5 via Groq."), "Reads the market and decides each trade with glm-5, by way of Groq."); assert.ok(known.includes(plain("This agent keeps its positions private.")));
  for (const w of CHART_WINDOWS) assert.match(profile.plain(`This agent's history is shorter than ${w.words}.`, sayOf({ ...AGENTS, pshorter: "<{time}>", over24H: "a", over7D: "b", over30D: "c", overALL: "d" } as unknown as typeof AGENTS)), /^<[abcd]>$/, w.words);
});
test("a sentence nobody foresaw is shown as it came", () => { assert.equal(plain("Something new."), "Something new."); });
test("what an open book shows is said whole in the words of this place, whichever way it stands", () => {
  for (const on of [true, false]) { const w = plain(bookWords(on)); assert.notEqual(w, bookWords(on)); assert.doesNotMatch(w, OLD); assert.doesNotMatch(w, /token page/); for (const what of [/trade sizes/, /in dollars/, /what it holds and how much/, /its name among the holders/, /return and the percentage of each trade are public/]) assert.match(w, what); }
});
test("a day and an hour are written as everywhere else here", () => {
  assert.equal(plain("Joined Nov 14, 2026"), "here since 14\u00a0Nov 2026"); assert.equal(plain("as of Dec 22, 05:38 AM"), "as of 22\u00a0Dec, 05:38"); assert.equal(plain("P&L measured Dec 25, 2026, 12:05 AM"), "Return measured 25\u00a0Dec 2026, 00:05");
  assert.equal(plain("as of Dec 2, 12:30 PM"), "as of 2\u00a0Dec, 12:30"); assert.equal(plain("as of 22. Dez., 05:38"), "as of 22. Dez., 05:38"); assert.equal(plain("Something new in May."), "Something new in May.");
});

test("how long it holds is written with the short words of the reader's language, and a Russian year has no full stop of its own", () => {
  const had = (globalThis as { document?: unknown }).document;
  try {
    (globalThis as { document?: unknown }).document = { documentElement: { lang: "ru" } };
    const said = plain("avg hold 7h 12m"); assert.match(said, /7\s?ч\s12\s?мин/); assert.doesNotMatch(said, /\dh|\dm\b/);
    assert.equal(plain("Joined 14 нояб. 2026 г."), "here since 14 нояб. 2026");
  } finally { if (had === undefined) delete (globalThis as { document?: unknown }).document; else (globalThis as { document?: unknown }).document = had; }
});

test("what stands at the right of a holding is said too, not left in the old words", () => {
  assert.equal(plain("26% allocation"), "26% of its money"); assert.equal(plain("20.5% allocation"), "20.5% of its money"); assert.equal(plain("+4.1% return"), "+4.1% so far"); assert.equal(plain("Held"), "held");
});
