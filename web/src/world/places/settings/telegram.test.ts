/**
 * TELEGRAM, PRESSED IN THE TENT: making a bot, giving one, moving one, and what a saved bot says while nobody runs. The
 * settings are the real ones, read back from the store; Telegram and its maker answer as their routes do.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { BOT_CLAIMED_TEXT } from "@/lib/telegram-claims";
import { json, openHouse, OWNER_A, OWNER_B, pass, startClock, stopClock, type House, type Standing, type Stored, type Tentative } from "./stand-in";

const BOT = "merrymen_testbot", ID = "settings-create-1234", KEY = `merrymen.telegram.create.v1:${OWNER_A}`, MADE = "1234567:made-at-telegram", CODE = `https://t.me/${BOT}?start=link-proof`;
let house: House, p: Tentative, /** Where the setup stands at the server. */ stage: string, /** The server knows this setup no more. */ missing: boolean, available: boolean, /** The yes arrives, and its answer is lost. */ lost: boolean;
/** What `/api/telegram` says, and how often the page asked with its owner's name. */
let says: () => Stored, asked: string[];
const status = (over: Stored = {}): Stored => ({ enabled: true, hasToken: true, connected: true, botUsername: BOT, ownerId: null, allowlist: [], linkCode: null, linkPending: false, botElsewhere: false, listening: null, tradingHeld: null, ...over });
const setup = () => ({ id: ID, status: stage, expiresAt: Date.now() + 60_000, ...(stage === "confirm" || stage === "connected" ? { botUsername: BOT, botId: "1234567" } : { botUsername: null, botId: null }) });

before(async () => { house = await openHouse(); });
after(() => house.close());
beforeEach(async () => { stopClock(); stage = "waiting_telegram"; missing = lost = false; available = true; asked = []; says = () => ({}); await house.store(OWNER_A, { strategy: "even-keel", telegramEnabled: false }); await house.store(OWNER_B, { strategy: "even-keel", telegramBotToken: "7654321:of-somebody-else", telegramEnabled: true }); });
afterEach(async () => { await p.done(); startClock(); });

const answer = async (url: string, init?: RequestInit): Promise<Response | null> => {
  if (url === "/api/telegram" && init?.method !== "POST") return json(says());
  if (url.startsWith("/api/telegram?")) { asked.push(url); return json(says()); }
  if (url.startsWith("/api/telegram/create?")) { const q = new URL(url, "https://app.example.test").searchParams; assert.equal(q.get("owner"), OWNER_A); if (q.has("intent") && missing) return json({ error: "setup_not_found" }, 404); return json({ available, ...(q.has("intent") ? { intent: setup() } : {}) }); }
  if (url === "/api/telegram/create") {
    const b = JSON.parse(String(init!.body)) as { action: string; owner: string }; assert.equal(b.owner, OWNER_A);
    if (b.action === "begin") { const first = setup(); stage = "confirm"; return json({ intent: { ...first, status: "waiting_telegram", botUsername: null, botId: null }, telegramUrl: "https://t.me/MerrymenManagerBot?start=nonce" }); }
    if (b.action === "confirm") { if (missing) return json({ error: "setup_not_found" }, 404); stage = "connected"; await house.store(OWNER_A, { ...(await house.stored()), telegramBotToken: MADE, telegramEnabled: true }); if (lost) throw new Error("lost after it was written"); }
    return json({ intent: setup() });
  }
  return null;
};
const open = async (standing: Standing = {}, at = "/settings#telegram") => { p = await house.open(at, standing, answer); };
const kept = (): string | null => p.dom.window.localStorage.getItem(KEY);
/** Two changes wait, and a bot is being made: Telegram has just made it. */
const making = async (standing: Standing = {}) => {
  await open(standing, "/settings#groups"); await p.press("Hang out in groups"); await p.goto("/settings#chats"); await p.write("A chat's number", "999"); await p.press("Let it in");
  await p.press("Make my bot"); await pass(3000); assert.ok(p.text().includes(`Telegram made @${BOT}`), p.text());
};
const WAITING = { telegramGroupsEnabled: false, telegramAllowlist: [999], owner: OWNER_A };

describe("which way to a bot is offered", () => {
  it("on a machine of one's own there is no maker: a bot is given by its token", async () => {
    await open({ hosted: false }); assert.equal(p.find("Make my bot"), null); assert.ok(p.field("The bot's token")); assert.equal(p.sent.filter((s) => s.url.startsWith("/api/telegram/create")).length, 0);
  });
  it("where no bot can be made now there is no button for it, and the token can be given at once", async () => {
    available = false; await open(); assert.equal(p.find("Make my bot"), null); assert.ok(p.field("The bot's token")); assert.match(p.text(), /Making a bot isn't possible right now/);
  });
  it("where one can be made that comes first, and the token only when somebody asks for it", async () => {
    await open(); assert.ok(p.find("Make my bot")); assert.equal(p.field("The bot's token"), null); await p.press("I have a bot already"); assert.ok(p.field("The bot's token"));
  });
  // Or a token that still waits in the form would be kept over the bot that was just made.
  it("never both at once: a token that was typed puts the maker away, and while a bot is made the token's hole is shut", async () => {
    await open(); await p.press("I have a bot already"); await p.write("The bot's token", "123456:typed-by-hand"); assert.equal(p.find("Make my bot"), null); await p.done();
    await open(); await p.press("I have a bot already"); await p.press("Make my bot"); assert.equal(p.field("The bot's token")!.readOnly, true);
  });
});

describe("while a bot is being made nothing else is saved", () => {
  it("Keep sends nothing then, and says why; when the bot is read back as saved, the changes that waited are kept without its token", async () => {
    await making(); await p.press("Keep"); assert.deepEqual(p.puts(), []); assert.match(p.text(), /Finish or cancel Telegram setup before saving other settings/);
    says = () => status({ linkCode: "link-proof" }); await p.press("Yes, that's mine"); assert.deepEqual(asked, [`/api/telegram?owner=${OWNER_A}`]); assert.equal(p.find("Open the bot")!.getAttribute("href"), CODE); assert.equal(p.refreshed.chat, 1);
    await p.press("Keep"); assert.deepEqual(p.puts(), [WAITING]); const now = await house.stored(); assert.equal(now.telegramBotToken, MADE, "the bot that was made stays"); assert.equal(now.telegramEnabled, true); assert.deepEqual(now.telegramAllowlist, [999]);
  });
  it("when the settings that were read back are another owner's, nothing is released, and looking again as the right one goes on", async () => {
    await making(); says = () => status({ linkCode: "link-proof" }); p.another(OWNER_B); await p.press("Yes, that's mine"); assert.match(p.text(), /Refresh Settings before saving other changes/); assert.equal(p.find("Open the bot"), null);
    await p.press("Keep"); assert.deepEqual(p.puts(), []); p.another(OWNER_A); await p.press(/again/i); assert.equal(p.find("Open the bot")!.getAttribute("href"), CODE); await p.press("Keep"); assert.deepEqual(p.puts(), [WAITING]);
  });
  it("the answer to the yes was lost: giving up is answered with the bot that was saved after all, and only then is anything kept", async () => {
    await making(); lost = true; says = () => status({ linkCode: "link-proof" }); await p.press("Yes, that's mine"); await p.press("Keep"); assert.deepEqual(p.puts(), []);
    await p.press(/again/i); assert.equal(p.find("Open the bot")!.getAttribute("href"), CODE); await p.press("Keep"); assert.deepEqual(p.puts(), [WAITING]);
  });
  it("the server knows the setup no more: what was saved is read first, and the setup is forgotten only then", async () => {
    await making(); lost = true; says = () => status({ linkCode: "link-proof" }); await p.press("Yes, that's mine"); missing = true; p.another(OWNER_B); await p.press(/again/i);
    await p.press("Keep"); assert.deepEqual(p.puts(), []); assert.equal(kept(), ID, "not forgotten while nobody could look"); p.another(OWNER_A); await p.press(/again/i);
    assert.equal(kept(), null); assert.equal(p.find("Open the bot")!.getAttribute("href"), CODE); await p.press("Keep"); assert.deepEqual(p.puts(), [WAITING]);
  });
  it("a setup that never became a bot can be started over, and the changes still wait", async () => {
    await making(); missing = true; await p.press("Yes, that's mine"); await p.press(/again/i); assert.equal(kept(), null); assert.ok(p.find("Make my bot")); await p.press("Keep"); assert.deepEqual(p.puts(), [WAITING]);
  });
});

describe("a setup from an earlier visit never locks the page", () => {
  const saved = (telegramEnabled = true) => house.store(OWNER_A, { strategy: "even-keel", telegramBotToken: MADE, telegramEnabled });
  /** One small change can be kept. */
  const keeps = async (what: string) => { await p.goto("/settings#notify"); await p.press("Write to me first"); await p.press("Keep"); assert.deepEqual(p.puts(), [{ telegramNotifyEnabled: false, owner: OWNER_A }], what); };
  it("gone at the server, with a bot saved meanwhile: its code is there, and the setup is forgotten", async () => {
    await saved(); missing = true; says = () => status({ linkCode: "link-proof" }); p = await house.open("/settings#telegram", { remember: { [KEY]: ID } }, answer); assert.equal(kept(), null); assert.equal(p.find("Open the bot")!.getAttribute("href"), CODE); assert.equal(p.find("Make my bot"), null); await keeps("gone");
  });
  for (const [what, before, tg] of [
    ["removed", () => house.store(OWNER_A, { strategy: "even-keel" }), () => status({ hasToken: false, enabled: false, connected: false, botUsername: null })],
    ["switched off", () => saved(false), () => status({ enabled: false })],
    ["replaced", () => saved(), () => status({ botUsername: "replacement_testbot", linkCode: "replacement-proof" })],
  ] as const) it(`joined in Telegram while this browser was away, and ${what} since from another device`, async () => {
    await before(); stage = "connected"; says = tg; p = await house.open("/settings#telegram", { remember: { [KEY]: ID } }, answer); assert.equal(kept(), null, "the setup is forgotten"); assert.doesNotMatch(p.text(), /Refresh Settings before saving|Finish or cancel Telegram setup/);
    if (what === "replaced") assert.equal(p.find("Open the bot")!.getAttribute("href"), "https://t.me/replacement_testbot?start=replacement-proof", "the bot that is saved now is the one shown"); await keeps(what);
  });
});

describe("the code of a bot that was just made", () => {
  const joined = async (standing: Standing = {}) => { await making(standing); says = () => status({ linkPending: true }); await p.press("Yes, that's mine"); };
  it("is waited for, a look every three seconds, while everything else can be kept", async () => {
    await joined(); assert.match(p.text(), /Waiting for your agent to pick it up and make its link/); assert.equal(p.find("Open the bot"), null); await p.press("Keep"); assert.equal(p.puts().length, 1);
    says = () => status({ linkCode: "new-link-proof" }); await pass(3000); assert.equal(p.find("Open the bot")!.getAttribute("href"), `https://t.me/${BOT}?start=new-link-proof`); const looks = asked.length; await pass(60_000); assert.equal(asked.length, looks, "then nobody asks any more");
  });
  it("after a minute the wait ends, and nobody says that the bot is heard", async () => {
    await joined(); await pass(60_000); assert.match(p.text(), /Its link appears here once your agent is running and has picked it up/); assert.doesNotMatch(p.text(), /is listening/i); assert.equal(p.find("Open the bot"), null); const looks = asked.length; await pass(60_000); assert.equal(asked.length, looks);
  });
  it("another bot's code is never shown for it", async () => {
    await joined(); says = () => status({ botUsername: "someone_else_bot", linkCode: "wrong-bot-code" }); await pass(3000); assert.match(p.text(), /Telegram connection changed/); assert.doesNotMatch(p.text(), /wrong-bot-code/); assert.equal(p.container.querySelector('a[href*="someone_else_bot"]'), null); const looks = asked.length; await pass(30_000); assert.equal(asked.length, looks);
  });
  it("nor the code of a bot that another agent holds", async () => {
    await joined(); says = () => status({ linkCode: "elsewhere-code", botElsewhere: true }); await pass(3000); assert.doesNotMatch(p.text(), /elsewhere-code/); assert.equal(p.container.querySelector('a[href*="?start="]'), null); const looks = asked.length; await pass(30_000); assert.equal(asked.length, looks);
  });
  it("whoever leaves the page ends the wait", async () => { await joined(); const looks = asked.length; await p.render(null); await pass(60_000); assert.equal(asked.length, looks); });
  for (const [down, sentence] of [["recovery", /My trading is paused for recovery/], ["stopped", /I'm not running right now/]] as const) it(`nobody waits for a code that nothing will make (${down})`, async () => {
    await joined({ down }); assert.doesNotMatch(p.text(), /Waiting for your agent to pick it up/); assert.match(p.text(), sentence); const looks = asked.length; await pass(60_000); assert.equal(asked.length, looks);
  });
});

/**
 * A SAVED BOT ON AN AGENT THAT DOESN'T RUN. A held agent, or one whose permission ended, has no worker, so nothing
 * makes its code: "check back shortly" was a promise of a pass that never comes.
 */
describe("a saved bot whose agent doesn't run", () => {
  beforeEach(() => house.store(OWNER_A, { strategy: "even-keel", telegramBotToken: MADE, telegramEnabled: true }));
  const SOON = /check back|shortly|next pass|picked up this bot yet/i;
  for (const linkPending of [false, true]) {
    it(`not running (${linkPending ? "an old row" : "no row"}): says so, and promises nothing soon`, async () => { says = () => status({ linkPending }); await open({ down: "stopped" }); assert.match(p.text(), /The bot is saved\. My code appears here once I run, and I'm not running right now\./); assert.doesNotMatch(p.text(), SOON); });
    it(`paused for recovery (${linkPending ? "an old row" : "no row"}): names the bot, and both its answer and its code wait`, async () => { says = () => status({ linkPending }); await open({ down: "recovery" }); assert.match(p.text(), /The bot is saved\. My trading is paused for recovery, so @merrymen_testbot won't answer yet and has no code\. Both come once I resume\./); assert.doesNotMatch(p.text(), SOON); assert.doesNotMatch(p.text(), /haven't started|not running right now/); });
  }
  it("the permission ended: says it, and the way to a new one stands beside it", async () => { says = () => status(); await open({ down: "expired" }); assert.match(p.text(), /I can't run until you renew my permission/); assert.doesNotMatch(p.text(), SOON); assert.equal(p.container.querySelector(".s-step a[href='/grant#resign']") !== null, true); });
  it("an agent that isn't known to be down has only not picked it up yet", async () => { says = () => status({ linkPending: true }); await open(); assert.match(p.text(), /I haven't picked up this bot yet/); });
});

/**
 * ONE BOT, ONE AGENT. What the route does with a bot that another account holds is tried in
 * app/api/settings/bot-claim.test.ts; here is what the owner reads and may answer.
 */
describe("the bot belongs to another agent", () => {
  const refused = async (url: string, init?: RequestInit) => (url === "/api/settings" && init?.method === "PUT" && !String(init.body).includes("moveBot") && String(init.body).includes("telegramBotToken") ? json({ error: "bot_claimed", errors: [BOT_CLAIMED_TEXT] }, 409) : answer(url, init));
  const asks = async () => { p = await house.open("/settings#notify", {}, refused); await p.press("Write to me first"); await p.press("I have a bot already"); await p.write("The bot's token", "222:AAA-typed"); await p.press("Keep"); assert.ok(p.text().includes(BOT_CLAIMED_TEXT), p.text()); };
  it("says so, and that nothing has been saved yet", async () => { await asks(); assert.match(p.text(), /Nothing has been saved yet\./); assert.deepEqual(p.nods, []); assert.equal((await house.stored()).telegramNotifyEnabled, undefined); });
  // Left in the form, the token rode along with every later save, each was refused the same way, and the owner's other
  // changes were never saved.
  it("KEEP IT THERE TAKES THE TOKEN OUT OF THE FORM, so the next Keep saves everything else", async () => {
    await asks(); await p.press("Keep it there"); assert.ok(!p.text().includes(BOT_CLAIMED_TEXT)); await p.press("Keep"); assert.deepEqual(p.puts().at(-1), { telegramNotifyEnabled: false, owner: OWNER_A }); assert.equal((await house.stored()).telegramNotifyEnabled, false);
  });
  it("Move it here sends the same save again, and says that it is to be moved", async () => { await asks(); await p.press("Move it here"); assert.deepEqual(p.puts().at(-1), { telegramBotToken: "222:AAA-typed", telegramNotifyEnabled: false, moveBot: true, owner: OWNER_A }); });
});
