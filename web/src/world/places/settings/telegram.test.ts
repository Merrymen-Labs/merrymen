/**
 * TELEGRAM, PRESSED IN THE TENT: making a bot, giving one, moving one, and what a saved bot says while nobody runs. The
 * settings are the real ones, read back from the store; Telegram and its maker answer as their routes do.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { BOT_CLAIMED_TEXT } from "@/lib/telegram-claims";
import { json, openHouse, OWNER_A, OWNER_B, pass, settle, startClock, stopClock, type House, type Standing, type Stored, type Tentative } from "./stand-in";

const BOT = "merrymen_testbot", ID = "settings-create-1234", KEY = `merrymen.telegram.create.v1:${OWNER_A}`, MADE = "1234567:made-at-telegram", CODE = `https://t.me/${BOT}?start=link-proof`;
let house: House, p: Tentative, /** Where the setup stands at the server. */ stage: string, /** The server knows this setup no more. */ missing: boolean, available: boolean, /** The yes arrives, and its answer is lost. */ lost: boolean, /** When the setup runs out, if not a minute from every look, and whether Telegram's maker answers at all. */ ends: number | null, mute: boolean;
/** What `/api/telegram` says, how often the page asked with its owner's name, and whether such a look gets no answer. */
let says: () => Stored, asked: string[], lookFails = false;
const status = (over: Stored = {}): Stored => ({ enabled: true, hasToken: true, connected: true, botUsername: BOT, ownerId: null, allowlist: [], linkCode: null, linkPending: false, botElsewhere: false, listening: null, tradingHeld: null, ...over });
const setup = () => ({ id: ID, status: stage, expiresAt: ends ?? Date.now() + 60_000, ...(stage === "confirm" || stage === "connected" ? { botUsername: BOT, botId: "1234567" } : { botUsername: null, botId: null }) });

before(async () => { house = await openHouse(); });
after(() => house.close());
beforeEach(async () => { stopClock(); stage = "waiting_telegram"; missing = lost = lookFails = mute = false; ends = null; available = true; asked = []; says = () => ({}); await house.store(OWNER_A, { strategy: "even-keel", telegramEnabled: false }); await house.store(OWNER_B, { strategy: "even-keel", telegramBotToken: "7654321:of-somebody-else", telegramEnabled: true }); });
afterEach(async () => { await p.done(); startClock(); });

const answer = async (url: string, init?: RequestInit): Promise<Response | null> => {
  if (url === "/api/telegram" && init?.method !== "POST") return json(says());
  if (url.startsWith("/api/telegram?")) { asked.push(url); if (lookFails) throw new TypeError("Load failed"); return json(says()); }
  if (url.startsWith("/api/telegram/create?")) { const q = new URL(url, "https://app.example.test").searchParams; assert.equal(q.get("owner"), OWNER_A); if (mute) return json({ error: "down" }, 502); if (q.has("intent") && missing) return json({ error: "setup_not_found" }, 404); return json({ available, ...(q.has("intent") ? { intent: setup() } : {}) }); }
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

describe("making one, step by step", () => {
  it("each step says what comes next and has the one thing to press; nothing is saved before the yes", async () => {
    await open(); assert.match(p.text(), /say yes to its name here\. There is no token to copy\./); await p.press("Make my bot");
    assert.match(p.text(), /Allow the new bot in Telegram, then come back here\./); const a = p.find("Open Telegram")!; assert.equal(a.getAttribute("href"), "https://t.me/MerrymenManagerBot?start=nonce"); assert.equal(a.getAttribute("target"), "_blank"); assert.match(a.getAttribute("rel") ?? "", /noreferrer/);
    stage = "waiting_bot"; await pass(3000); assert.match(p.text(), /Give your bot a name in Telegram\. This page goes on by itself\./);
    stage = "confirm"; await pass(3000); assert.match(p.text(), /Telegram made @merrymen_testbot\. Is that the bot you just named\?/); assert.ok(p.find("Yes, that's mine")); assert.deepEqual(p.puts(), []); assert.doesNotMatch(p.text(), /is listening|connected/i);
    stage = "cancelled"; await p.press("Give this one up"); assert.ok(p.find("Make my bot")); assert.equal(kept(), null);
  });
  it("one that waits from an earlier visit has no link any more: the way on, and the way out", async () => { stage = "waiting_telegram"; p = await house.open("/settings#telegram", { remember: { [KEY]: ID } }, answer); assert.match(p.text(), /Go on in the Telegram chat that you opened, or give this one up and start again\./); assert.equal(p.find("Open Telegram"), null); assert.ok(p.find("Give this one up")); });
  for (const [how, words] of [["expired", /The last try ran out of time\. Start again when you like\./], ["cancelled", /The last try didn't finish\. You can start again\./]] as const)
    it(`one that ended meanwhile (${how}) says so, and another can be made`, async () => { stage = how; p = await house.open("/settings#telegram", { remember: { [KEY]: ID } }, answer); assert.match(p.text(), words); assert.ok(p.find("Make my bot")); });
  it("when this tab's clock runs out it can't tell, says that, and offers a look and a way out", async () => {
    ends = Date.now() + 60_000; await open(); await p.press("Make my bot"); stage = "waiting_bot"; await pass(3000); await pass(57_000); assert.match(p.text(), /I can't tell yet whether your bot was saved\. Look again, or give this one up, before you keep anything else\./); assert.ok(p.find("Look again")); assert.ok(p.find("Give this one up")); assert.equal(p.find("Make my bot"), null);
  });
  it("a look that failed is said, with a way to look again", async () => { mute = true; await open(); assert.match(p.text(), /Couldn't check Telegram setup/); assert.equal(p.find("Make my bot"), null); mute = false; await p.press("Try again"); assert.ok(p.find("Make my bot")); });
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
    says = () => status({ linkCode: "new-link-proof" }); await pass(3000); assert.equal(p.find("Open the bot")!.getAttribute("href"), `https://t.me/${BOT}?start=new-link-proof`); 
    says = () => status({ ownerId: 42 }); await pass(4000); assert.ok(p.find(`Open @${BOT}`), "then for its owner's Start"); const looks = asked.length; await pass(60_000); assert.equal(asked.length, looks, "and then nobody asks any more");
  });
  it("after a minute the page says itself what is missing, never that the bot is heard, and looks on", async () => {
    await joined(); await pass(60_000); assert.doesNotMatch(p.text(), /Waiting for your agent|is listening/i); assert.match(p.text(), /I haven't picked up this bot yet\. The code appears here once I have\./); assert.equal(p.find("Open the bot"), null);
    says = () => status({ linkCode: "late-link-proof" }); await pass(4000); assert.equal(p.find("Open the bot")!.getAttribute("href"), `https://t.me/${BOT}?start=late-link-proof`);
  });
  // A phone drops the look that is under way when its owner goes over to Telegram, which is just what this step asks for.
  it("a look that failed ends nothing: the next one brings it", async () => {
    await joined(); lookFails = true; await pass(3000); assert.match(p.text(), /Waiting for your agent to pick it up/); lookFails = false; says = () => status({ linkCode: "new-link-proof" }); await pass(3000); assert.ok(p.find("Open the bot"));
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

/** Every way to a chat on the page, apart from the one to where a token is had. */
const chats = () => [...p.container.querySelectorAll("a")].map((a) => a.getAttribute("href")!).filter((h) => /t\.me/i.test(h) && h !== "https://t.me/BotFather");
/** What was sent to change something. How a posted proof stands is only a question. */
const wrote = () => p.asked().filter((s) => s.url !== "/api/x-proof");
const all = () => p.sent.filter((s) => s.url.startsWith("/api/telegram") && !s.url.includes("/create")).length, back = async () => { p.dom.window.document.dispatchEvent(new p.dom.window.Event("visibilitychange")); await settle(); };
const saved = () => house.store(OWNER_A, { strategy: "even-keel", telegramBotToken: MADE, telegramEnabled: true }), HELD = { state: "held", lastOkAt: null, reason: "recovery-replies" }, seen = (how: "visible" | "hidden") => Object.defineProperty(p.dom.window.document, "visibilityState", { configurable: true, value: how });

/**
 * THE PAGE GOES ON BY ITSELF. Once a bot is saved the next step is somebody else's: the agent picks it up and makes its
 * code, then the owner presses Start in Telegram. A page that is read once leaves an owner who comes back from Telegram
 * before a sentence that says the code appears here, and it never does.
 */
describe("a saved bot, and the next step is somebody else's", () => {
  beforeEach(saved);
  it("the code comes, the owner presses Start, and there stands the way into the chat: nothing is written for it, and then nobody asks any more", async () => {
    says = () => status({ linkPending: true }); await open(); assert.match(p.text(), /I haven't picked up this bot yet/); assert.deepEqual(chats(), []);
    says = () => status({ linkCode: "code_123" }); await pass(4000); assert.deepEqual(chats(), [`https://t.me/${BOT}?start=code_123`]); assert.match(p.text(), /\/link code_123/); assert.match(p.text(), /Anyone who has this code can control me/);
    says = () => status({ ownerId: 42, linkCode: "code_123" }); await pass(4000); assert.deepEqual(chats(), [`https://t.me/${BOT}`]); const n = all(); for (let i = 0; i < 5; i++) await pass(4000); await back(); assert.equal(all(), n);
    assert.deepEqual([...new Set(asked)], [`/api/telegram?owner=${OWNER_A.toLowerCase()}`], "each look names whose bot it is about"); assert.deepEqual(wrote(), []);
  });
  it("whoever comes back to this tab is not made to wait, and a tab that nobody sees asks nothing", async () => {
    says = () => status(); await open(); seen("hidden"); await back(); const n = all(); for (let i = 0; i < 5; i++) await pass(4000); assert.equal(all(), n);
    says = () => status({ linkCode: "code_123" }); seen("visible"); await back(); assert.ok(p.find("Open the bot")); assert.equal(all(), n + 1);
  });
  it("a look that fails leaves what stood there, and the next goes on", async () => {
    says = () => status({ linkCode: "code_123" }); await open(); lookFails = true; await pass(4000); assert.ok(p.find("Open the bot")); lookFails = false; says = () => status({ ownerId: 42 }); await pass(4000); assert.ok(p.find(`Open @${BOT}`));
  });
  // Each look is a question to Telegram with the owner's token.
  it("a quarter of an hour, and no longer; then only when somebody comes back", async () => {
    says = () => status(); await open(); let n = all(); await pass(4000); assert.equal(all(), n + 1); await pass(15 * 60_000); n = all(); for (let i = 0; i < 5; i++) await pass(4000); assert.equal(all(), n); await back(); assert.equal(all(), n + 1);
  });
  it("on a machine of one's own there is nobody to name", async () => { says = () => status(); await open({ hosted: false }); const n = all(); says = () => status({ linkCode: "code_123" }); if (n) { await pass(4000); assert.deepEqual(asked, []); } });
});

describe("what the page offers for a saved bot", () => {
  beforeEach(saved);
  it("linked: one way into the chat, without a code, in a window of its own, and what can be said there", async () => {
    says = () => status({ botUsername: "Merrymen_TestBot", ownerId: 42 }); await open(); const a = p.find("Open @Merrymen_TestBot")!; assert.equal(a.getAttribute("href"), "https://t.me/Merrymen_TestBot"); assert.equal(a.getAttribute("target"), "_blank"); assert.match(a.getAttribute("rel") ?? "", /noreferrer/);
    assert.match(p.text(), /\/pause stops me from buying and from selling, also when a coin falls, until you send \/resume/); assert.ok(p.find("My bot, and the code"), "and a way to change it"); assert.deepEqual(wrote(), []);
  });
  // The name comes from outside: what is no bot's name must not lead anybody anywhere.
  const NAMES = [null, "", "not_a_bot_name", "@merrymen_testbot", "https://t.me/otherbot", "otherbot?start=payload", "otherbot/path", `${"a".repeat(30)}bot`];
  it("a name that is no bot's name makes no link, linked or not; the code can still be typed, and stands in no address", async () => {
    for (const botUsername of NAMES) for (const linked of [true, false]) {
      says = () => status({ botUsername, ownerId: linked ? 42 : null, linkCode: linked ? null : "code_456" }); await open(); assert.deepEqual(chats(), [], JSON.stringify(botUsername)); if (!linked) assert.match(p.text(), /\/link code_456/); assert.equal([...p.container.querySelectorAll("a")].some((a) => a.href.includes("code_456")), false); await p.done();
    }
    await open();
  });
  for (const [what, over] of [["switched off", { enabled: false }], ["not confirmed", { connected: false }], ["its token refused", { connected: false, listening: { state: "revoked", lastOkAt: null, reason: "401 Unauthorized" } }], ["heard by nobody", { listening: { state: "not-listening", lastOkAt: null, reason: null } }],
    ["read by another program", { listening: { state: "conflict", lastOkAt: null, reason: null } }], ["trading held", { listening: { state: "held", lastOkAt: null, reason: "restore error" }, tradingHeld: "restore error" }], ["another agent's", { botElsewhere: true }]] as const)
    it(`${what}: no way into a chat where nobody would answer, and nobody asks again and again`, async () => { says = () => status({ ownerId: 42, ...over }); await open(); assert.deepEqual(chats(), []); const n = all(); for (let i = 0; i < 3; i++) await pass(4000); await back(); assert.equal(all(), n); });
  // Making a bot, or switching one on, is not trading: a hold keeps nobody from it.
  for (const standing of [{}, { down: "recovery" }] as const) it(`${standing.down ? "while the agent is held" : "running"}: a bot can be made, and one that is switched off is switched on by one Keep, for its owner alone`, async () => {
    says = () => status({ enabled: false }); await house.store(OWNER_A, { strategy: "even-keel", telegramBotToken: MADE, telegramEnabled: false }); await open(standing); assert.match(p.text(), /The bot is still yours\. Switch me on below/); await p.press("My bot, and the code"); await p.press("Let me use Telegram"); says = () => status({ linkCode: "code_123" }); await p.press("Keep"); assert.deepEqual(p.puts(), [{ telegramEnabled: true, owner: OWNER_A }]); assert.equal((await house.stored()).telegramBotToken, MADE, "the bot stays the bot it was"); assert.ok(p.find("Open the bot"), "and the page goes on to the next step"); await p.done();
    says = () => ({}); await house.store(OWNER_A, { strategy: "even-keel", telegramEnabled: false }); await open(standing); assert.ok(p.find("Make my bot"));
  });
});

/**
 * NOBODY ANSWERS THERE NOW. "/resume starts it again" is no way out of a hold, and a new bot saved during one gets no
 * code: the owner reads that, instead of a page that waits. The service's own word for the hold is no reason to give.
 */
describe("while the agent is held or doesn't run", () => {
  beforeEach(saved);
  const nothingSoon = async () => { const n = all(); for (let i = 0; i < 5; i++) await pass(4000); await back(); assert.equal(all(), n, "nothing will make a code, so nobody asks Telegram for one"); };
  for (const [what, over] of [["nothing measured", {}], ["held by the service", { listening: HELD, tradingHeld: "recovery-replies" }], ["only public questions are answered", { listening: { ...HELD, lastOkAt: 1_799_999_990 }, tradingHeld: "recovery-replies" }]] as const) {
    it(`recovery, linked (${what}): it may not answer, and nothing is said that would start trading`, async () => { says = () => status({ ownerId: 42, ...over }); await open({ down: "recovery" }); assert.match(p.text(), /My trading is paused for recovery, so @merrymen_testbot may not answer until I resume\./); assert.doesNotMatch(p.text(), /\/resume|recovery-replies|records couldn't be restored/); await nothingSoon(); });
    it(`recovery, a new bot (${what}): its answer and its code come once the agent resumes`, async () => { says = () => status({ linkPending: true, ...over }); await open({ down: "recovery" }); assert.match(p.text(), /My trading is paused for recovery, so @merrymen_testbot won't answer yet and has no code\. Both come once I resume\./); assert.doesNotMatch(p.text(), /recovery-replies|records couldn't be restored|picked up this bot yet/); assert.deepEqual(chats(), []); await nothingSoon(); });
  }
  it("the hold is known before the agent's own answer says so", async () => { says = () => status({ ownerId: 42, listening: HELD, tradingHeld: "recovery-replies" }); await open(); assert.match(p.text(), /paused for recovery/); assert.doesNotMatch(p.text(), /recovery-replies/); });
  for (const down of ["stopped", "not-started", "expired"] as const) it(`${down}: a linked bot won't answer, a new one gets no code, and nobody asks for it`, async () => {
    says = () => status({ ownerId: 42 }); await open({ down }); assert.match(p.text(), /I'm not running right now, so @merrymen_testbot won't answer until I am\./); assert.doesNotMatch(p.text(), /\/resume|You reach me on Telegram/); assert.match(p.text(), /I can't hear Telegram just now\./); assert.equal(p.container.querySelector(".s-step a[href='/grant#resign']") !== null, down === "expired"); await p.done();
    says = () => status(); await open({ down }); await nothingSoon();
  });
  it("a bot that is measurably heard is not said to be silent", async () => { says = () => status({ ownerId: 42, listening: { state: "live", lastOkAt: 1_799_999_990, reason: null } }); await open({ down: "stopped" }); assert.doesNotMatch(p.text(), /won't answer|\/resume|can't hear/); assert.match(p.text(), /You reach me on Telegram\./); assert.ok(p.find(`Open @${BOT}`)); });
  it("Telegram not read: that is said once, no bot is offered over the one there is, and another look reads it", async () => {
    says = () => { throw new TypeError("Load failed"); }; await open(); assert.equal(p.text().split("I can't tell how Telegram stands just now.").length, 2, p.text()); assert.match(p.text(), /I couldn't look it up\. What you saved stays as it is\./); assert.equal(p.find("Make my bot"), null); assert.equal(p.field("The bot's token"), null);
    says = () => status({ ownerId: 42 }); await p.press("Look again"); assert.match(p.text(), /You reach me on Telegram\./); assert.doesNotMatch(p.text(), /couldn't look it up/);
  });
  it("a code that was made before stays, and it is said when it works", async () => { says = () => status({ linkCode: "code_789" }); await open({ down: "stopped" }); assert.ok(p.find("Open the bot")); assert.match(p.text(), /The code works once the bot is heard again\./); });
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
