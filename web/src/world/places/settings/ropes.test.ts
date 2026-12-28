/**
 * TWO ROPES. In front hangs what a person decides, behind "For experts" the rest. Nothing is lost by it: every line hangs
 * on one of the two, every address opens its own, and what waits or stops the agent is said where people are.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, it } from "node:test";
import { openHouse, OWNER_A, settle, type House, type Standing, type Tentative } from "./stand-in";
import { hasLine, type House as Where } from "./has";
import { hangs, isDoor, LINE_IDS, lineHref, lineOf, OLD, openOf, ropeOf, ROPES, THING_IDS, thingHref } from "./table";

let house: House, p: Tentative;
before(async () => { house = await openHouse(); });
after(() => house.close());
beforeEach(() => house.store(OWNER_A, { strategy: "steady-basket", buyPerTickUsdg: 25 }));
afterEach(() => p.done());

const SIGNED: Standing = { status: { grant: { caps: { perTradeUsdg: 10, dailyUsdg: 60 } } } };
const open = async (at = "/settings", standing: Standing = {}) => { p = await house.open(at, standing); };
const tools = () => [...p.container.querySelectorAll<HTMLElement>(".s-tool")].map((e) => e.dataset.id!), tool = (id: string) => p.container.querySelector<HTMLElement>(`.s-tool[data-id="${id}"] a`), now = () => p.container.querySelector<HTMLElement>('.s-tool a[aria-current="true"]')?.parentElement?.dataset.id;

it("every line hangs on one rope and one only, and every thing can be come to from the front", async () => {
  assert.equal(new Set(THING_IDS).size, ROPES.front.length + ROPES.experts.length); for (const id of LINE_IDS) assert.equal(Object.values(ROPES).filter((r) => (r as readonly string[]).includes(lineOf(id).thing)).length, 1, id);
  await open("/settings", { perps: true, solana: true }); assert.deepEqual(tools(), [...ROPES.front, "experts"]); await p.press("For experts"); assert.deepEqual(tools(), ["front", ...ROPES.experts]); assert.equal(now(), "real");
  for (const id of ROPES.experts) { tool(id)!.click(); await settle(); assert.equal(now(), id); }
});
it("the first tool leads back to what was left, and Back undoes the step", async () => {
  await open("/settings#birds"); assert.equal(now(), "birds"); await p.press("For experts"); assert.equal(now(), "real"); await p.press("Back"); assert.equal(now(), "birds"); assert.deepEqual(tools(), [...ROPES.front, "experts"]);
  await p.press("For experts"); window.history.back(); await settle(120); assert.equal(now(), "birds");
});
it("whoever goes by keyboard goes on at what hangs in front, and it is read out which rope that is", async () => {
  await open(); tool("experts")!.focus(); await p.press("For experts"); assert.equal(document.activeElement, tool("real")); assert.match(p.text(), /For experts\. Real money, 1 of /); assert.equal(p.container.querySelectorAll(".s-hang").length, 1, "calm: the old rope is gone at once");
});
it("every address opens its line on the rope it hangs on, the old ones too", async () => {
  const where: Where = { hosted: true, fomo: true, fleetOnly: false, perps: true, solana: true, phase: "ready" }; await open("/settings", { perps: true, solana: true });
  for (const hash of [...LINE_IDS.filter((id) => hasLine(id, where)).map((id) => lineHref(id)), ...THING_IDS.map(thingHref), ...Object.keys(OLD).map((o) => `/settings#${o}`), "/settings#experts"]) { await p.goto(hash); const { thing } = openOf(hash.split("#")[1]); assert.equal(now(), thing, hash); assert.deepEqual(tools(), [...hangs(ropeOf(thing), () => true)], hash); }
});
it("the search opens an expert's line from the front, and points at the door", async () => {
  await open(); await p.write("Find a setting, or tell me what to change", "slippage"); await settle(260); const hit = p.container.querySelector<HTMLElement>('a[href="/settings#slip"]'); assert.ok(hit, p.text()); assert.equal(tool("experts")!.parentElement!.style.opacity, "1"); assert.ok(Number(tool("bell")!.parentElement!.style.opacity) < 0.5); hit.click(); await settle(); assert.equal(now(), "box");
});
it("a change that waits behind the door is marked on the door, from either side", async () => {
  const marked = () => tools().filter((id) => tool(id)!.classList.contains("is-marked")); await open("/settings#slip"); await p.write("Another amount", "2"); assert.deepEqual(marked(), ["box"]); await p.press("Back"); assert.deepEqual(marked(), ["experts"]);
  await p.goto("/settings#size"); await p.write("Another amount", "7"); assert.deepEqual(marked(), ["much", "experts"]); await p.press("For experts"); assert.deepEqual(marked(), ["front", "box"]); assert.equal(p.puts().length, 0);
});
it("How much says the true figures, changes what can be changed here, and sends to Money for what was signed", async () => {
  await open("/settings#much", SIGNED); assert.match(p.text(), /I put up to \$10 into a buy, at most \$60 in a day\./); assert.match(p.text(), /It is set to \$25, but you signed for no more than \$10\./); assert.match(p.text(), /I buy from .+\./);
  assert.ok(p.find("$60")?.getAttribute("href") === "/limits"); await p.press("$10"); await p.write("Another amount", "6"); await p.press("Keep"); assert.deepEqual(p.puts().map((b) => Number(b.buyPerTickUsdg)), [6]); assert.match(p.text(), /I put up to \$6 into a buy, at most \$60 in a day\./);
  await p.done(); await open("/settings#much"); assert.match(p.text(), /I buy \$6 at a time\./); assert.match(p.text(), /was not read just now/);
});
it("the other numbers wait behind one word, and an address opens it", async () => {
  await open("/settings#much", SIGNED); const fold = () => p.find("every number")!; assert.equal(fold().getAttribute("aria-expanded"), "false"); await p.press("every number"); assert.equal(fold().getAttribute("aria-expanded"), "true"); await p.goto("/settings#bell"); await p.goto("/settings#profit"); assert.equal(fold().getAttribute("aria-expanded"), "true"); assert.ok(p.container.querySelector("#s-profit"));
});
it("what keeps the agent from trading is said in front with the way to it", async () => {
  await house.store(OWNER_A, { strategy: "steady-basket", basketSymbols: ["QQQ", "NVDA"] }); await open("/settings", { ...SIGNED, state: { kind: "ended", touch: "renew" } }); assert.match(p.text(), /Renew/i); await p.done();
  await open("/settings", { state: { kind: "switched-off", touch: "turn-on" } }); assert.ok(p.container.querySelector('.s-why a[href="/settings#real-money"]'), p.text()); await p.goto("/settings#real"); assert.equal(p.container.querySelector('.s-why a[href="/settings#real-money"]'), null, "said once where it is switched"); await p.done();
  house.install.hosted(false); assert.equal((await house.settings("/api/settings", { method: "PUT", body: JSON.stringify({ strategy: "llm-strategist", llmProvider: "groq" }) })).status, 200); await open("/settings", { hosted: false }); const key = p.container.querySelector<HTMLElement>('.s-why a[href="/settings#aikey"]'); assert.ok(key, p.text()); key.click(); await settle(); assert.equal(now(), "mind");
});
it("a visitor finds the door too, and the way back", async () => { await open("/settings", { owner: null }); assert.deepEqual(tools(), [...ROPES.front, "experts"]); assert.ok(!tools().some((id) => id === "real")); await p.press("For experts"); assert.match(p.text(), /Yours opens when you/); await p.press("Back"); assert.equal(now(), "me"); assert.ok(isDoor("front")); });
it("a hunt that is set to buy nothing says so in front, and what opens it", async () => {
  const hunt = (more: Record<string, unknown>) => house.store(OWNER_A, { strategy: "trencher", assetMode: "crypto", liveTradingEnabled: true, trencherLiveEnabled: true, trencherFastEnabled: true, ...more }), way = () => p.container.querySelector(".s-why a")?.getAttribute("href") ?? null;
  await hunt({}); await open("/settings"); assert.equal(way(), null, p.text());
  for (const [more, href, said] of [[{ trencherFastEnabled: false }, "/settings#fast", /I buy nothing at the moment/], [{ trencherLiveEnabled: false }, "/settings#huntlive", /switched off/], [{ assetMode: "stocks" }, "/settings#assets", /find nothing to buy/]] as const) { await p.done(); await hunt(more); await open("/settings"); assert.equal(way(), href); assert.match(p.text(), said); }
});
it("what keeps him from trading stands before his first sentence", async () => { await open("/settings", { state: { kind: "no-money", touch: "add-money" } }); const room = p.container.querySelector(".s-room")!; assert.ok(room.firstElementChild!.classList.contains("s-why"), room.innerHTML.slice(0, 200)); });
it("where nothing about trading is set, nobody hears that it waits", async () => { const stopped = { stopped: { name: "Robin", slug: "robin" } }; for (const [at, said] of [["me", true], ["much", true], ["bell", false], ["account", false]] as const) { await open(`/settings#${at}`, stopped); assert.equal(/counts once I trade again/.test(p.text()), said, at); if (at !== "account") await p.done(); } });
it("without a signature it can still be chosen how bold he is", async () => { await open("/settings#much"); assert.ok(p.container.querySelector("#s-level-l"), p.text()); assert.equal(p.find("every number")!.getAttribute("aria-expanded"), "false"); await p.goto("/settings#level"); assert.ok(p.find("Careful")); assert.equal(p.find("every number")!.getAttribute("aria-expanded"), "false"); });
it("no figure is said before it was asked what was signed", async () => {
  await open("/settings#much", { account: "reading" }); assert.doesNotMatch(p.text(), /\$25/); assert.match(p.text(), /Reading my settings/);
  await p.become({ ...SIGNED, account: undefined }); assert.match(p.text(), /up to \$10 into a buy/); await p.goto("/settings#size"); await p.write("Another amount", "7"); await p.become({ account: "reading" }); assert.match(p.text(), /\$7/, "read anew, nothing written is lost");
});
