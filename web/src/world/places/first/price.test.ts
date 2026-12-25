/**
 * WHAT ONE COSTS, said to whoever has none yet: when they ask, and once more before they say yes. Only while the answer
 * about new agents names a price. While it names none, every word stands as it always did, and nobody is asked for more.
 */
import "./stand-in-wallet";
import { json, open, settle } from "./stand-in";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement as h } from "react";
import type { PlanOffer } from "../../logic/plan";
import First from "./index";
import "./ask/index";
import { ASK } from "./ask/words";
import { FIRST_KEY, NOTHING } from "./kept";
import type { Opening } from "./others";
import { FIRST } from "./words";
import { Yes } from "./yes";

type Page = Awaited<ReturnType<typeof open>>;
const OFFER: PlanOffer = { price: 15, days: 30, freeDays: 7 }, asked: string[] = [];
const answers = (plan: unknown) => (url: string): Response | null => {
  asked.push(url); if (url === "/api/auth/session") return json({ hosted: true, address: null }); if (url.startsWith("/api/grants")) return json({ exists: false, grant: null, tenant: null, balances: null }); if (url === "/api/settings") return json({ values: {} });
  if (url.startsWith("/api/opening")) return json({ level: "trade", ...(plan === undefined ? {} : { plan }) }); if (url.startsWith("/api/tier")) return json({ why: "unconfigured", agentTokens: null }); return url.startsWith("/api/look") ? json({ slug: null, look: null, looks: [] }) : null;
};
async function ask(id: "cost" | "earns", plan: unknown, look: (text: string) => void) {
  asked.length = 0; const p = await open(`/create#ask-${id}`, First, {}, { answer: answers(plan), before: () => { localStorage.setItem(FIRST_KEY, JSON.stringify({ ...NOTHING, name: "Moss" })); localStorage.setItem("merryman.look.v1:draft", '{"body":"wren","seed":7}'); } });
  try { await settle(20); assert.doesNotMatch(p.text(), /\{\w+\}|undefined|NaN/); look(p.text()); assert.equal(asked.filter((u) => u.startsWith("/api/opening")).length, 1, "one question, whether there is a price or not"); assert.equal(asked.filter((u) => u.includes("/api/plan")).length, 0); } finally { await p.done(); }
}
async function yes(offer: PlanOffer | null | undefined, look: (p: Page) => void) {
  const c = { goLive: () => {}, busy: false, error: null, status: "", tier: null, energyShort: false, tokensStayBehind: false } as unknown as Parameters<typeof Yes>[0]["c"];
  const p = await open("/create", () => h(Yes, { c, name: "Moss", number: 10, day: 50, dayIsTheirs: false, list: null, ready: true, opening: "trade" as Opening, offer, nowMs: Date.UTC(2026, 11, 25, 12), onDay: () => {}, onNot: () => {} }), {}, { answer: answers(undefined) });
  try { assert.doesNotMatch(p.text(), /\{\w+\}|undefined|NaN/); look(p); } finally { await p.done(); }
}
const BOOKED = { cost: [ASK.aCost, ASK.bCost], earns: [ASK.aEarns, ASK.bEarns] } as const, says = (text: string, ...words: string[]) => { for (const x of words) assert.ok(text.includes(x), `"${x}" is not in: ${text}`); }, never = (text: string, ...words: string[]) => { for (const x of words) assert.ok(!text.includes(x), `"${x}" is in: ${text}`); };

describe("what does it cost, how does Merrymen earn", () => {
  it("without a price, or with something that is none: word for word as before", async () => {
    for (const plan of [undefined, null, {}, { price: 0, days: 30, freeDays: 7 }]) for (const id of ["cost", "earns"] as const) await ask(id, plan, (text) => { says(text, ...BOOKED[id]); never(text, "$15", "for 30 days", ASK.priceFor, ASK.priceEarnsWhy); });
  });
  it("with one: the free week, the price whether it trades or not, that nothing renews by itself, and what it is for", () => ask("cost", OFFER, (text) => {
    says(text, "My first week costs nothing. After that I cost $15 for 30 days, whether I trade or not, and nothing renews by itself.", "It doesn't make my trades better"); never(text, ASK.aCost);
  }));
  it("and that the house takes nothing from a trade or a gain", () => ask("earns", OFFER, (text) => { says(text, "From one price: $15 for 30 days. It takes nothing from a trade and nothing from a gain.", ASK.priceEarnsWhy); never(text, ASK.aEarns); }));
  it("and what is still written down is said, as long as the worker writes it down", () => ask("earns", OFFER, (text) => says(text, "0.5% of each trade", "10% of new profit", "new signature")));
  it("other days, another price: they come from the settings, and where nothing is free nobody says so", async () => {
    await ask("cost", { price: 12.5, days: 28, freeDays: 14 }, (text) => says(text, "My first 14 days cost nothing. After that I cost $12.50 for 28 days")); await ask("cost", { ...OFFER, freeDays: 0 }, (text) => { says(text, "I cost $15 for 30 days, whether I trade or not"); never(text, "nothing. After"); });
  });
});

describe("before the yes", () => {
  it("without a price the card is as it was", async () => { for (const none of [undefined, null]) await yes(none, (p) => { says(p.text(), FIRST.yHead); never(p.text(), "First week: nothing", "for 30 days", "go on."); assert.equal(p.container.querySelector(".fi-price"), null); }); });
  it("with one it stands above the bow", () => yes(OFFER, (p) => { const line = "First week: nothing. Then $15 for 30 days, if you want me to go on."; says(p.text(), line); assert.ok(p.text().indexOf(line) < p.text().indexOf("Let Moss trade real money")); }));
  it("other days, or none that are free", async () => { await yes({ ...OFFER, freeDays: 14 }, (p) => says(p.text(), "First 14 days: nothing. Then $15 for 30 days")); await yes({ ...OFFER, freeDays: 0 }, (p) => { says(p.text(), "$15 for 30 days, if you want me to go on."); never(p.text(), "nothing."); }); });
});
