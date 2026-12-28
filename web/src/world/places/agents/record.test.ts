/** THE RECORD OF THE FUTURES EXCHANGE AS IT IS DRAWN, in the whole app with an answer put together by hand. */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { json, NOW, open, type Server } from "../../stand-in";
import { forgetYard } from "./useYard";

type Page = Awaited<ReturnType<typeof open>>;
const DAY = 86_400_000, iso = (back: number) => new Date(NOW - back * DAY).toISOString(), HASH = "ab12".repeat(16);
const acc = (start: number, worth: number | null) => ({ start, worth, fall: 0.012, trades: 12, cost: 0.41, funding: -0.02 });
const rec = (key: string, worth: number | null, o: Record<string, unknown> = {}) => ({ key, number: 1, since: iso(5), at: iso(0), accounts: { big: acc(1000, worth), small: acc(300, 299), spy: acc(1000, 1001), btc: acc(1000, 990.4) }, rest: 0.0003, rounds: 40, missed: 1, jumps: 0, dead: null, holds: [{ name: "SPY", side: "long", usd: 120.5 }, { name: "BTC", side: "short", usd: 20 }], curve: worth === null ? [] : [4, 2, 0].map((d, i) => ({ at: iso(d), big: 1000 + ((worth - 1000) * (i + 1)) / 3, spy: 1001, btc: 990.4 })), rules: "0123456789abcdef", last: { n: 214, hash: HASH }, ...o });
const book = (records: unknown[], at = iso(0)) => ({ on: true, at, records });
const WAYS = { on: true, at: Math.floor(NOW / 1000), since: "2026-09-01", start: 100, flippers: 1000, coins: 73, gate: { days: 30, trades: 100, ahead: 990, sure: 99.9, every: 7 }, ways: [{ key: "learner", since: "2026-09-01", days: 1, trades: 1, open: 0, stake: 25, dollars: 174.21, middle: 0, ahead: 9, gate: null, curve: [] }, { key: "nothing", since: "2026-09-01", days: 1, trades: 0, open: 0, stake: 0, dollars: 100, middle: 0, ahead: null, gate: null, curve: [] }] };
const served = (record: unknown, ways: unknown = { on: false }): Server => ({ answer: (url) => { const say = (b: unknown) => (b === null ? json({ error: "unread" }, 503) : json(b)); return url.endsWith("/api/proving/record") ? say(record) : url.endsWith("/api/proving") ? say(ways) : null; } });
const roomy = { before: (win: unknown) => Object.defineProperty((win as { HTMLElement: { prototype: object } }).HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 346 }) };
const look = async (record: unknown, see: (p: Page) => void | Promise<void>, ways?: unknown) => { forgetYard(); const p = await open("/leaders#yard", served(record, ways), roomy as never); try { await see(p); } finally { await p.done(); } };
const flat = (e: Element | null | undefined) => (e?.textContent ?? "").replace(/\s+/g, " ").trim(), rows = (p: Page) => [...p.container.querySelectorAll<HTMLElement>(".ag-y-list>li")], row = (p: Page, id: string) => p.container.querySelector<HTMLElement>(`[data-way="${id}"]`)!;
const press = async (p: Page, id: string) => { row(p, id).querySelector<HTMLElement>("[aria-controls]")!.click(); await p.settle(); return flat(row(p, id).querySelector(".ag-y-in")); };
const words = (p: Page) => [...p.container.querySelectorAll(".fhill .mw-words [role=tab]")].map((e) => e.textContent);
beforeEach(forgetYard);

describe("when there is a word for the yard", () => {
  it("one of the two is enough, and without both there is none", async () => {
    await look(book([rec("patient", 1003.2)]), (p) => { assert.equal(words(p).at(-1), "The yard"); assert.equal(p.at(), "/leaders#yard"); assert.doesNotMatch(p.hill(), /coin-flip|could not be read/); });
    await look({ on: false }, (p) => { assert.equal(words(p).at(-1), "The yard"); assert.doesNotMatch(p.hill(), /pretend|futures|could not be read/); }, WAYS);
    for (const none of [{ on: false }, null]) await look(none, (p) => { assert.equal(p.at(), "/leaders"); assert.equal(words(p).length, 3); });
  });
  it("whichever of them could not be read says so beside the other", async () => {
    await look(null, (p) => { assert.match(p.hill(), /The record of the futures exchange could not be read just now\./); assert.match(p.hill(), /A program that learned/); }, WAYS);
    await look(book([rec("patient", 1003.2)]), (p) => { assert.match(p.hill(), /The ways of trading coins could not be read just now\./); assert.match(p.hill(), /The patient mix/); }, null);
  });
  it("an empty record and an old one have their own sentence", async () => {
    await look(book([]), (p) => { assert.match(p.hill(), /Nothing is written down yet\./); assert.equal(rows(p).length, 0); });
    await look(book([rec("patient", 1003.2)], iso(3)), (p) => assert.match(p.hill(), /These figures are old: nobody has written in the record since/)); await look(book([rec("patient", 1003.2)]), (p) => assert.doesNotMatch(p.hill(), /figures are old/));
  });
});

describe("the records", () => {
  it("stand above and below the line of buying nothing, with how early it is beside each number, and the money is pretend once", () => look(book([rec("patient", 990), rec("results", 1003.2), rec("day", null)]), (p) => {
    assert.deepEqual(rows(p).map((r) => flat(r.querySelector("b,.mw-row-t"))), ["After the results", "Buying nothing", "The patient mix", "Within one day"]); assert.match(flat(rows(p)[1]), /\$1,000$/);
    assert.match(flat(rows(p)[0]), /^After the resultstoo early to tell: day 6 of about 6 years\$1,003\.20$/); assert.match(flat(rows(p)[2]), /day 6 of about 4 years\$990\.00$/); assert.match(flat(rows(p)[3]), /^Within one daynot valued yet$/);
    assert.equal(p.hill().match(/pretend|\bpaper\b/gi)?.length, 1); assert.doesNotMatch(p.hill(), /\b(profitab|proven|guarantee|safe|smart)|—/i);
  }));
  it("an opened one says what it does, that it is too early, and what became of the money beside the same money elsewhere", () => look(book([rec("patient", 1003.2)]), async (p) => {
    const said = await press(p, "patient.1"); for (const part of ["averaged over 600 ways of writing the same idea", "Nobody can tell yet if this is more than luck. That takes 40 to 50 months", "40 to 50 months", "$1,000 here$1,003.20 +$3.20", "$300 here$299.00 −$1.00", "in SPY, the 500 largest US companies$1,001.00 +$1.00", "$1,000 in Bitcoin$990.40 −$9.60", "at rest, at 3.5% a year$1,000.30 +$0.30", "Its deepest fall was 1.2% from its highest point.", "12 trades so far.", "It looked at the markets 40 times. 1 look was missed.", "Together its orders were filled $0.41 worse than", "It was paid $0.02 for holding.", "Gains when they rise: SPY $120.50.", "Gains when they fall: BTC $20.00.", "How to see if anybody changed it"]) assert.ok(said.includes(part), `${part}\n${said}`);
    assert.equal(row(p, "patient.1").querySelectorAll("[role=slider]").length, 1);
  }));
  it("a loss is told exactly as a gain is", () => look(book([rec("patient", 1050), rec("results", 950, { jumps: null })]), async (p) => {
    const shape = (e: Element): string => `${e.tagName}.${e.getAttribute("class") ?? ""}(${[...e.children].filter((c) => c.namespaceURI?.endsWith("xhtml")).map(shape).join()})`, got: string[] = [];
    for (const id of ["patient.1", "results.1"]) { await press(p, id); got.push(shape(row(p, id))); } assert.equal(got[0], got[1]);
  }));
  it("what is missing is said to be missing", () => look(book([rec("patient", null, { accounts: { big: { start: 1000 }, spy: { start: 1000 } }, holds: null, rest: null, since: null, rules: null })]), async (p) => {
    const said = await press(p, "patient.1"); assert.equal(said.match(/not known/g)?.length, 3, said); for (const part of ["There is no day to draw yet.", "Nobody knows how deep it fell.", "What it holds could not be read."]) assert.ok(said.includes(part), part); assert.doesNotMatch(said, /\$0|NaN|How to see if anybody/);
  }));
  it("one that is dead says so and stays, and one that was taken over lies in a fold below", () => look(book([rec("patient", 1003.2, { number: 2 }), rec("patient", 890, { number: 1 }), rec("results", 700, { dead: { why: "fall", at: iso(1) } })]), async (p) => {
    assert.match(flat(row(p, "results.1")), /ended on/); assert.match(await press(p, "results.1"), /It ended on .*: it had fallen further from its highest point than its rules allow\. It stays here\./); assert.doesNotMatch(flat(row(p, "results.1")), /too early|more than luck/);
    assert.match(p.hill(), /Over, and still here: 1/); if (!row(p, "patient.1")) await p.tap("Over, and still here: 1"); assert.match(flat(row(p, "patient.1")), /^The patient mix, number 1stopped, number 2 took over\$890\.00/); assert.match(await press(p, "patient.1"), /number 2 took over\. It stays here\./);
  }));
  it("one that nobody writes in any more, while the others go on, says how old it is", () => look(book([rec("patient", 1003.2), rec("results", 1010, { at: iso(3) }), rec("day", 900, { at: iso(3), dead: { why: "fall", at: iso(3) } })]), async (p) => {
    assert.doesNotMatch(p.hill(), /figures are old/); assert.match(flat(row(p, "results.1")), /^After the resultslast written \d+ January, \d\d:\d\d\$1,010/); assert.match(await press(p, "results.1"), /These figures are old: nobody has written in the record since/);
    assert.doesNotMatch(await press(p, "patient.1"), /figures are old/); assert.doesNotMatch(await press(p, "day.1"), /figures are old/);
  }));
  it("every line can be read, and a second number is named", () => look(book([rec("results", 1003.2, { number: 2 })]), async (p) => {
    await press(p, "results.2"); assert.match(flat(row(p, "results.2")), /^After the results, number 2/); assert.equal(p.find("Read every line")!.getAttribute("href"), "/api/proving/record/lines?record=results&number=2");
  }));
  it("after years a day has its year", () => look(book([rec("day", 900, { since: iso(900), dead: { why: "too-little", at: iso(500) } })]), (p) => { const year = new Date(NOW - 500 * DAY).getFullYear(); assert.match(flat(row(p, "day.1")), new RegExp(`^Within one dayended on \\d+ \\w+ ${year}\\$900\\.00$`)); }));
  it("one touch takes both fingerprints whole, and it never says so when it did not", () => look(book([rec("patient", 1003.2)]), async (p) => {
    const taken: string[] = []; await press(p, "patient.1"); Object.defineProperty(p.dom.window.navigator, "clipboard", { configurable: true, value: { writeText: async (s: string) => { taken.push(s); if (taken.length > 1) throw new Error("no"); } } });
    const status = () => flat(row(p, "patient.1").querySelector("[role=status]")); await p.tap("Copy both fingerprints"); assert.equal(taken[0], `The patient mix, number 1. Rules 0123456789abcdef. Line 214: ${HASH}`); assert.equal(status(), "Copied"); await p.tap("Copy both fingerprints"); assert.match(status(), /^Not copied/);
  }));
});
