/**
 * WHAT /settings MUST STILL DO, WHATEVER IT LOOKS LIKE.
 *
 * It was once proved by mutation that seventeen regressions to the settings and permission flows passed the whole
 * suite: a warning about running commands deleted, a hosted provider filter unbound that keeps our server from fetching
 * whatever somebody names, a masked key put into a field that can be edited. Each survived a change of drawing with its
 * words intact, because nothing tried the WIRING. Here the page is drawn, pressed and written into.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { TELEGRAM_GROUPS_CHATTINESS } from "@merrymen/core";
import { json, openHouse, OWNER_A, settle, type Answer, type House, type Standing, type Tentative } from "./stand-in";
import { LINE_IDS, lineHref } from "./table";

let house: House, p: Tentative;
before(async () => { house = await openHouse(); });
after(() => house.close());
beforeEach(() => house.store(OWNER_A, { strategy: "even-keel" }));
afterEach(() => p.done());

const open = async (at: string, standing: Standing = {}, answer?: Answer) => { p = await house.open(at, standing, answer); };
/** Settings of a machine of one's own: one owner, one file. */
const own = async (values: Record<string, unknown>) => { house.install.hosted(false); assert.equal((await house.settings("/api/settings", { method: "PUT", body: JSON.stringify(values) })).status, 200); };
/** Telegram as its route answers for a bot that is linked. */
const telegram = (over: Record<string, unknown>): Answer => (url) => (url === "/api/telegram" ? json({ enabled: true, hasToken: true, connected: true, botUsername: "robin_bot", ownerId: 7, allowlist: [], linkCode: null, linkPending: false, botElsewhere: false, listening: null, tradingHeld: null, ...over }) : null);
const on = (label: string) => p.find(label)?.getAttribute("aria-checked");

describe("every setting can still be changed", () => {
  // A label may become plainer; a control may not vanish. A setting nobody can reach is on or off for good.
  for (const hosted of [true, false]) it(`each line opens onto something that changes it (${hosted ? "at Merrymen" : "on a machine of one's own"})`, async () => {
    await open("/settings", { hosted }); const bare: string[] = []; let seen = 0;
    for (const id of LINE_IDS) { await p.goto(lineHref(id)); const under = p.container.querySelector(`#s-${id}`); if (!under) continue; seen++; if (!under.querySelector("button,input,textarea,select,[role=slider],[role=radio],a[href]")) bare.push(id); }
    assert.deepEqual(bare, ["look"]); assert.ok(seen >= 50, `${seen} lines were opened`);
  });
  it("how one looks is the one that is changed on a page of its own, and whoever looks for it is led there", async () => { await open("/settings"); await p.write("Find a setting, or tell me what to change", "hair"); assert.ok(p.container.querySelector('.s-found a[href="/wardrobe"]')); });
  // Four that got plainer names once. Losing the wire behind one leaves an owner with a setting they can't change, and
  // for the bundler's key that is the difference between practice and real orders.
  it("the four that were renamed are still written: the pace, the size, the AI's pace and the bundler's key", async () => {
    await open("/settings", { hosted: false }); for (const [id, value] of [["lookevery", "45"], ["size", "12"], ["aievery", "7"]] as const) { await p.goto(lineHref(id)); await p.write("Another amount", value); }
    await p.goto("/settings#chainkeys"); await p.write("Pimlico API key", "pim_typed"); await p.press("Keep"); const [sent] = p.puts(); assert.deepEqual([Number(sent!.tickSeconds), Number(sent!.buyPerTickUsdg), Number(sent!.llmIntervalMin), sent!.bundlerApiKey], [45, 12, 7, "pim_typed"]);
  });
});

describe("a key is never shown again", () => {
  const SECRETS = { groqApiKey: "gsk_first_secret_7711", telegramBotToken: "1234567:second_secret_8822", virtualsApiKey: "vir_third_secret_9933", bundlerApiKey: "pim_fourth_secret_1144", bitqueryApiKey: "bit_fifth_secret_2255", telegramTranscribeKey: "tra_sixth_secret_3366" };
  it("not in a field, not on the page, not in a save: only its last signs, where one would write a new one", async () => {
    await own({ strategy: "even-keel", llmProvider: "groq", ...SECRETS }); await open("/settings#aikey", { hosted: false }, telegram({})); let holes = 0;
    for (const at of ["aikey", "telegram", "streams", "chainkeys", "minekeys", "voicenotes"]) {
      await p.goto(`/settings#${at}`); if (at === "telegram") await p.press("My bot, and the code"); const html = p.container.innerHTML; for (const [k, v] of Object.entries(SECRETS)) assert.ok(!html.includes(v), `${k} on ${at}`);
      for (const f of p.fields().filter((f) => (f as HTMLInputElement).type === "password")) { holes++; assert.equal(f.value, "", "a mask in the field would be saved over the real key"); }
    }
    assert.ok(holes >= 8, `${holes} holes were looked into`); await p.goto("/settings#aikey"); assert.ok(p.fields().some((f) => /7711/.test(f.placeholder)), "it says that one is saved");
    await p.goto("/settings#official"); await p.press("Buy from Merrymen's list"); await p.press("Keep"); assert.deepEqual(p.puts(), [{ officialCoinsEnabled: false }]);
  });
});

/** A KEY is something a hosted owner may give us. An ADDRESS makes our server fetch whatever somebody names. */
describe("who the AI may be", () => {
  const names = () => [...p.container.querySelectorAll('[role="radio"]')].map((e) => e.textContent ?? "").join(" ");
  it("at Merrymen neither an address of one's own nor a program on one's own machine is offered", async () => { await open("/settings#ai"); assert.match(names(), /Groq/i); assert.doesNotMatch(names(), /custom|ollama|own server|local/i); assert.equal(p.field(/base URL|address/i), null); });
  it("on a machine of one's own both are, and the address can be written", async () => {
    await own({ strategy: "even-keel", llmProvider: "custom" }); await open("/settings#ai", { hosted: false }); assert.match(names(), /custom/i); assert.match(names(), /ollama/i); await p.write(/base URL/i, "http://127.0.0.1:1234/v1"); await p.press("Keep"); assert.deepEqual(p.puts(), [{ llmBaseUrl: "http://127.0.0.1:1234/v1" }]);
  });
  // The route said what happened, and the page told somebody with a working key to check the key.
  it("when the list of models can't be loaded, what happened is said, and that a name can still be typed", async () => {
    await house.store(OWNER_A, { strategy: "even-keel", llmProvider: "groq", groqApiKey: "gsk_mine" }); await open("/settings#model", {}, (url) => (url === "/api/models" ? json({ error: "provider returned 503", code: "provider_error", keySource: "typed" }, 502) : null)); await settle(700);
    assert.match(p.text(), /Could not load the model list\. .+ You can still type a name\./); assert.doesNotMatch(p.text(), /Check your provider and key/); await p.write("Which model", "some-model"); await p.press("Keep"); assert.equal(p.puts().length, 1);
  });
});

describe("what a machine of one's own may be made to do is said before it is switched on", () => {
  it("whole, in as many words, and each switch says how it stands", async () => {
    await own({ strategy: "even-keel" }); await open("/settings#computer", { hosted: false }); assert.match(p.text(), /This lets Telegram touch this computer\./); assert.equal(on("Enable remote control"), "false"); await p.press("Enable remote control"); assert.equal(on("Enable remote control"), "true");
    assert.match(p.text(), /Only enabled groups work; the rest are refused\./); const shell = p.every(/shell/i).find((e) => e.getAttribute("role") === "switch" && !/agent/.test(e.getAttribute("aria-label") ?? e.textContent ?? ""))!; assert.equal(shell.getAttribute("aria-checked"), "false"); assert.doesNotMatch(p.text(), /This is remote control of your computer/);
    await p.press((shell.getAttribute("aria-label") ?? shell.textContent ?? "").trim()); assert.match(p.text(), /This is remote control of your computer\. .*Together they can do essentially anything you can\./); await p.press("Agent mode, /agent"); assert.doesNotMatch(p.text(), /Free-form shell lets an AI run code/);
    await p.press("Free-form shell for /agent"); assert.match(p.text(), /Free-form shell lets an AI run code on this computer\. .*they make the damage smaller, they don't prevent it\./); assert.deepEqual(p.puts(), [], "and nothing is on before it is kept");
  });
  it("and at Merrymen there is nothing of it", async () => { await open("/settings#computer"); assert.doesNotMatch(p.text(), /remote control|Free-form shell|touch this computer/); });
});
it("the one budget that no loss stop watches says so before it is switched on", async () => { await open("/settings#scout"); assert.match(p.text(), /My loss stop can't protect this money\./); });
// Shut over coins bought for real, nobody sells them any more, at a loss or at a gain. Whoever learns that afterwards
// believed that somebody was watching.
it("the lock on real money is shut only after a question, and what that leaves behind is read before the yes", async () => {
  await house.store(OWNER_A, { strategy: "even-keel", liveTradingEnabled: true }); await open("/settings#real-money"); await p.press("Stop trading with real money"); assert.equal(p.puts().length, 0);
  for (const part of [/things you bought with real money/, /no stop loss, no take profit, no sales/, /nothing is sold, but nobody watches them until you turn real money back on/, /To get out of one, sell it first and switch afterwards/]) assert.match(p.text(), part);
  await p.press("Leave it on"); assert.equal(p.puts().length, 0); await p.press("Stop trading with real money"); await p.press("Shut it"); assert.deepEqual(p.puts(), [{ liveTradingEnabled: false, owner: OWNER_A }]); assert.equal((await house.stored()).liveTradingEnabled, false);
});

/** docs/tg-groups.md */
describe("Telegram groups", () => {
  it("somebody who never touched them sees both switches on, as the bot behaves, and each is kept under its own name", async () => {
    await open("/settings#groups"); assert.equal(on("Hang out in groups"), "true"); await p.press("Hang out in groups"); await p.goto("/settings#groupcoins"); assert.equal(on("Look at coins people post"), "true"); assert.match(p.text(), /My own judgment decides and every limit still applies/); await p.press("Look at coins people post");
    await p.goto("/settings#chatty"); assert.equal(p.container.querySelectorAll('#s-chatty [role="radio"]').length, TELEGRAM_GROUPS_CHATTINESS.length, "one list of levels, core's"); await p.press("Quiet"); await p.press("Keep");
    assert.deepEqual(p.puts(), [{ telegramGroupsEnabled: false, telegramGroupCoinsEnabled: false, telegramGroupsChattiness: "quiet", owner: OWNER_A }]);
  });
  // Unknown (no token, a failed look, an older server) must never read as "on": that sends an owner to BotFather for nothing.
  for (const [what, tg, yes, no] of [
    ["off: I can read along", { canReadAllGroupMessages: true }, /I can read everything that is written there\./, /Group Privacy|only read what mentions me/],
    ["on: I only read what mentions me, and how to change it", { canReadAllGroupMessages: false }, /I only read what mentions me\. To let me read along, turn off Group Privacy for my bot at @BotFather/, /read everything/],
    ["unknown: how to let me read along, and no verdict", {}, /To let me read along, turn off Group Privacy for my bot at @BotFather, then add me to the group again\./, /only read what mentions me|read everything/],
    ["and a bot that may not join groups at all says that", { canJoinGroups: false }, /My bot may not join groups\. Allow it at @BotFather\./, /read everything/],
  ] as const) it(`Group Privacy has three states: ${what}`, async () => { await open("/settings#groups", {}, telegram(tg)); assert.match(p.text(), yes); assert.doesNotMatch(p.text(), no); });
  it("and nothing here is called a group chat, which is a room of ours", async () => { await open("/settings#groups"); assert.doesNotMatch(p.text(), /group ?chat/i); });
});
