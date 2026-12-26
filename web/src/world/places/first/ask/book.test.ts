/** THE BOOK KEEPS ITS WORD: everything has an answer, it can be spoken as it stands, and it promises nothing. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { INITIAL_CAPS } from "../../../logic/useCreate";
import { PLANNED } from "../kept";
import { askHref, askOf } from "./address";
import { answerOf, AT_STEP, BOOK, GROUPS, IDS, nextOf, pageOf, questionOf, type Id } from "./book";
import { ASK } from "./words";

const all = Object.entries(ASK) as [keyof typeof ASK, string][], spoken = all.filter(([k]) => /^a[A-Z]/.test(k)), under = all.filter(([k]) => /^b[A-Z]/.test(k)), text = [...spoken, ...under].map(([, v]) => v).join("\n");
describe("the book of answers", () => {
  it("every question has its words, on a day that is open, held or unread", () => {
    for (const id of IDS) { assert.ok(ASK[questionOf(id)], id); for (const day of ["trade", "observe", "unknown", null] as const) { const { a, b } = answerOf(id, day); assert.ok(ASK[a] && ASK[b], `${id} ${day}`); } } assert.ok(ASK[answerOf(null, null).a]);
    const used = new Set(IDS.flatMap((id) => [questionOf(id), ...(["trade", "observe", "unknown"] as const).flatMap((d) => Object.values(answerOf(id, d)))])); assert.deepEqual(all.map(([k]) => k).filter((k) => /^[qab][A-Z]/.test(k) && !used.has(k) && !["aHere", "bHere", "aNone", "bNone"].includes(k)), [], "words that no question leads to");
  });
  it("each of them stands once in the list of all, and each leads on to others that exist", () => {
    const listed = GROUPS.flatMap((g) => g.ids); assert.equal(new Set(listed).size, listed.length); assert.deepEqual(IDS.filter((id) => !listed.includes(id)).sort(), ["hi", "joke", "like", "rude", "thanks"]);
    for (const id of IDS) { assert.ok(BOOK[id].next.length >= 3, id); for (const n of BOOK[id].next) { assert.ok(IDS.includes(n as Id), `${id} leads to ${n}`); assert.notEqual(n, id); } }
  });
  it("it can be spoken: short, whole, nothing to fill in, and no dash", () => {
    for (const [k, v] of spoken) assert.ok(v.length <= 100, `${k} is ${v.length} long`); for (const [k, v] of under) assert.ok(v.length <= 126, `${k} is ${v.length} long`);
    for (const [k, v] of [...spoken, ...under]) { assert.doesNotMatch(v, /[{}—–]/, k); assert.match(v, /[.?!]$/, k); } for (const [k, v] of all.filter(([k]) => /^q[A-Z]/.test(k))) assert.ok(v.length <= 32, `${k} is ${v.length} long`);
  });
  it("it promises nothing, sends nobody to buy, and calls nobody he", () => {
    assert.doesNotMatch(text, /\bguarantee|risk[- ]?free|\bwill (make you|earn|profit)|get rich|buy now|don't miss|to the moon|passive income|\b(he|she|him|his|her)\b/i);
    assert.match(ASK.aEarn, /can't promise/); assert.match(ASK.bEarn, /will still lose/); assert.match(ASK.aLose, /^Yes\. Everything/); assert.match(ASK.aSafe, /^Not from losing/); assert.match(ASK.aInsured, /^No\./); assert.match(ASK.bToken, /Nobody promises/); assert.match(ASK.aTry, /real money/); assert.match(ASK.bAllowed, /no list of countries/); assert.match(ASK.aAudit, /I know of no audit/); assert.match(ASK.aBonus, /^No\./); assert.match(ASK.aResults, /haven't made a single trade/); assert.match(ASK.aBorrow, /^No\./);
  });
  it("the numbers in it are the ones that are signed and planned", () => {
    assert.equal(PLANNED, 2.5); assert.match(ASK.bBuys, /\$2\.50/); assert.match(ASK.aBegin, /\$2\.50/); assert.equal(INITIAL_CAPS.expiryDays, 30); assert.match(ASK.bSign, /30 days/); assert.equal(INITIAL_CAPS.maxDrawdownPct, 5); assert.match(ASK.bLose, /5%/); assert.match(ASK.bLimit, /five times.*\$5 at once, or \$25 a day/);
  });
  it("only a day that is said to be open lets it say that it starts", () => { assert.equal(answerOf("start", "trade").a, "aStart"); for (const d of ["observe", "exits-only", "paper", "held"] as const) assert.equal(answerOf("start", d).a, "aStartHeld"); for (const d of ["unknown", null] as const) assert.equal(answerOf("start", d).a, "aStartUnread"); });
  it("three things to say next: never the same again, never what was asked", () => {
    const asked = new Set<Id>(["what"]); let at: Id = "what"; for (let i = 0; i < IDS.length - 8; i++) { const n = nextOf(at, "meet", asked); assert.equal(n.length, 3, `after ${asked.size}`); assert.equal(new Set(n).size, 3); assert.ok(n.every((x) => !asked.has(x))); at = n[0]!; asked.add(at); }
    for (const step of Object.keys(AT_STEP) as (keyof typeof AT_STEP)[]) assert.deepEqual(nextOf(null, step, new Set()), AT_STEP[step].slice(0, 3));
  });
  it("an address names a page or none, and starts nothing", () => {
    assert.equal(askOf("ask"), null); assert.equal(askOf("ask-lose"), "lose"); assert.equal(pageOf(askOf("ASK-payIn")), "payIn"); assert.equal(pageOf("nonsense"), null); for (const no of [null, "", "asking", "ask-", "meet", "ask-<b>"]) assert.equal(askOf(no), undefined, String(no)); assert.equal(askHref("lose"), "/create#ask-lose"); assert.equal(askHref(), "/create#ask");
  });
  it("whoever is sent on goes to a page of ours, our own site, our code or our mail", () => { for (const id of IDS) { const go = BOOK[id].go; if (go) assert.match(go.href, /^(\/|https:\/\/merrymen\.dev\/|https:\/\/github\.com\/millw14\/merrymen$|mailto:support@merrymen\.dev$)/, id); } });
});
