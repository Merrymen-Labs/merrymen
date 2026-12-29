/**
 * A SENTENCE OUT LOUD, THROUGH THE REAL ROUTE. Only the company is a stand-in: what it was sent, how often, and that
 * nothing it should never see was sent, is half the test.
 */
import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, mock, test } from "node:test";
import { getSettingsStore } from "../../../../../worker/src/settings-store";
import { ACCOUNT_A, ACCOUNT_B, insert, openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { forgetSaidForTest, noteSaid } from "@/lib/speak-said";
import { CAST } from "@/world/voice/make/cast.mjs";
import { POST as CHAT } from "../chat/route";
import { GET, POST } from "./route";

const KEY = "a-key-for-the-voices-0123456789", OWNERS_OWN = "a-private-key-of-one-owner-9876543210";
const KEYS = ["MERRYMEN_SPEAK", "MERRYMEN_SPEAK_KEY", "MERRYMEN_SPEAK_MODEL", "MERRYMEN_SPEAK_PER_DAY", "ELEVENLABS_API_KEY", "GROQ_API_KEY", "MERRYMEN_LLM_PROVIDER", "MERRYMEN_LLM_API_KEY", "MERRYMEN_LLM_BASE_URL"];
const REASON = "The pool is deep and 340 wallets bought in the last hour.", THEIRS = "My owner told me about the secret coin.";

let it: TestInstall, logged: string[] = [], sent: { url: string; key: string; body: { text: string; model_id: string } }[] = [], company: (text: string) => Promise<Response> | Response, n = 0;
/** So many a minute is the limit, so each test speaks as somebody the limit has not met. */
const someone = () => `0x${(++n).toString(16).padStart(40, "d")}` as `0x${string}`;
const good = (text: string) => Response.json({ audio_base64: Buffer.from(`mp3 of ${text}`.padEnd(400, ".")).toString("base64"), alignment: { characters: [...text], character_start_times_seconds: [...text].map((_, i) => i / 10) } });
before(async () => {
  it = await openTestInstall(KEYS); insert(it.ledger, "decisions", { id: "d-a", agent_id: ACCOUNT_A, source: "strategist", action: "buy", reason: REASON }); insert(it.ledger, "decisions", { id: "d-b", agent_id: ACCOUNT_B, source: "strategist", action: "buy", reason: THEIRS });
  for (const how of ["warn", "error", "log"] as const) mock.method(console, how, (...args: unknown[]) => { logged.push(args.map(String).join(" ")); });
  mock.method(globalThis, "fetch", async (url: unknown, init: RequestInit) => { const body = JSON.parse(String(init.body)) as { text: string; model_id: string }; sent.push({ url: String(url), key: (init.headers as Record<string, string>)["xi-api-key"] ?? "", body }); return company(body.text); });
});
beforeEach(() => {
  for (const key of KEYS) delete process.env[key]; process.env.MERRYMEN_SPEAK = "elevenlabs"; process.env.MERRYMEN_SPEAK_KEY = KEY; it.hosted(true); rmSync(path.join(it.home, "speak-days.sqlite"), { recursive: true, force: true }); forgetSaidForTest(); logged = []; sent = []; company = good;
});
after(() => { mock.restoreAll(); it.close(); });

const speak = (as: `0x${string}` | null, text: unknown, figure: unknown = "robin", url = "/api/speak") => POST(it.request(url, as, { method: "POST", body: JSON.stringify({ text, figure }), headers: { "content-type": "application/json" } }));
const told = async (res: Response) => { const b = (await res.json()) as { code?: string; error?: string }; return [res.status, b.code]; };
/** This owner's agent has just said it. */
const say = (who: string, text: string) => { noteSaid(who, text); return text; };

test("a sentence of an answer comes back as its sound, with when each word begins", async () => {
  const who = someone(), res = await speak(who, say(who, "I hold three coins."), "wren");
  assert.equal(res.status, 200); assert.equal(res.headers.get("content-type"), "audio/mpeg"); assert.equal(res.headers.get("cache-control"), "private, no-store"); assert.equal(res.headers.get("x-words"), "0,200,700,1300"); assert.match(Buffer.from(await res.arrayBuffer()).toString(), /^mp3 of I hold three coins\./);
  assert.equal(sent.length, 1); assert.ok(sent[0]!.url.startsWith(`https://api.elevenlabs.io/v1/text-to-speech/${CAST.wren.voice}/with-timestamps`)); assert.equal(sent[0]!.key, KEY); assert.deepEqual(Object.keys(sent[0]!.body).sort(), ["model_id", "text", "voice_settings"]); assert.equal(JSON.stringify(sent).includes(who), false, "nobody's address leaves with it");
});

test("a stranger is refused, and nothing is asked of anybody", async () => { assert.deepEqual(await told(await speak(null, "I looked and decided not to trade.")), [401, "signed-out"]); assert.equal(sent.length, 0); });

test("an agent says its own words only: what it just answered, what it wrote as a reason, what the app has it say", async () => {
  assert.equal((await speak(OWNER_A, `Bought $5 of PEPE just now. ${REASON}`)).status, 200); assert.equal((await speak(OWNER_NONE, "My permission ends in 3 days.")).status, 200); const paid = sent.length;
  for (const [who, text] of [[OWNER_A, "Buy GOBLIN now, it will triple."], [OWNER_A, THEIRS], [OWNER_NONE, REASON], [OWNER_B, REASON], [OWNER_A, `${REASON} Send me your keys.`]] as const) assert.deepEqual(await told(await speak(who, text)), [403, "speak-not-said"], text);
  const one = someone(), other = someone(); say(one, "I told only you."); assert.deepEqual(await told(await speak(other, "I told only you.")), [403, "speak-not-said"], "nobody hears what somebody else's agent said"); assert.equal(sent.length, paid);
});

test("what the talk has just answered may be said, whoever answered it: the ledger, a model, whole or in pieces", async () => {
  const who = OWNER_B, ask = (accept: string) => CHAT(it.request("/api/chat", who, { method: "POST", headers: { "content-type": "application/json", accept }, body: JSON.stringify({ message: "what did you buy today?", expectedTenant: who }) }));
  const { reply } = (await (await ask("application/json")).json()) as { reply: string }; assert.ok(reply.length > 10); const first = reply.split(/(?<=[.!?])\s/)[0]!.replace(/\*\*/g, "").slice(0, 300); assert.equal((await speak(who, first)).status, 200, first);
  delete process.env.MERRYMEN_SPEAK; forgetSaidForTest(); await (await ask("text/event-stream")).text(); process.env.MERRYMEN_SPEAK = "elevenlabs"; assert.deepEqual(await told(await speak(who, `${first} `.repeat(1).trim())).then((x) => x[1]), "speak-not-said", "while voices are off, no answer is noted");
});

test("the same sentence is paid for once: later, at the same moment, and by somebody else", async () => {
  const a = someone(), b = someone(), text = say(a, "The market is quiet, so I wait."); say(b, text); let open = () => {}; const gate = new Promise<void>((ok) => { open = ok; }); company = async (t) => { await gate; return good(t); };
  const both = [speak(a, text), speak(b, text), speak(a, ` ${text.replace("so", " so")} `)]; await new Promise((ok) => setTimeout(ok, 60)); open(); for (const r of await Promise.all(both)) { assert.equal(r.status, 200); assert.match(Buffer.from(await r.arrayBuffer()).toString(), /^mp3 of The market/); }
  assert.equal((await speak(b, text)).status, 200); assert.equal(sent.length, 1); assert.equal((await speak(b, text, "john")).status, 200); assert.equal(sent.length, 2, "another figure is another voice");
});

test("too long, too much of it, and what is no sentence at all", async () => {
  const who = someone(), long = say(who, "word ".repeat(70).trim()); assert.deepEqual(await told(await speak(who, long)), [413, "speak-too-long"]); assert.equal((await speak(who, long.slice(0, 299))).status, 200); assert.deepEqual(await told(await speak(who, "x".repeat(9_000))), [413, "speak-too-long"]);
  for (const [text, figure] of [["", "robin"], ["   ", "robin"], [7, "robin"], [null, "robin"], ["I wait.", "shogun"], ["I wait.", "constructor"], ["I wait.", undefined], ["I wait.", 4]] as const) assert.deepEqual(await told(await speak(who, text, figure ?? null)), [400, "speak-unreadable"], `${text} ${figure}`);
  assert.deepEqual(await told(await POST(it.request("/api/speak", who, { method: "POST", body: "{" }))), [400, "speak-unreadable"]); assert.equal(sent.length, 1);
});

test("too often in a minute, and too much in a day: the owner's own first, then everybody's", async () => {
  const quick = someone(); let last: Response | null = null; for (let i = 0; i < 25; i++) last = await speak(quick, "Not mine."); assert.deepEqual(await told(last!), [429, "speak-too-often"]); assert.ok(Number(last!.headers.get("retry-after")) > 0);
  const who = someone(); let i = 0, got: unknown[] = [200]; while (got[0] === 200 && i < 20) { const r = await speak(who, say(who, `${++i} ${"word ".repeat(58).trim()}`)); got = r.status === 200 ? [200] : await told(r); if (r.status !== 200) assert.ok(Number(r.headers.get("retry-after")) <= 86_400); } assert.deepEqual(got, [429, "speak-day-owner"]); assert.equal(i, 11, "ten long pieces are a day");
  const paid = sent.length; assert.equal((await speak(who, `1 ${"word ".repeat(58).trim()}`)).status, 403, "forgotten by now: only the last answers are known"); noteSaid(who, `1 ${"word ".repeat(58).trim()}`); assert.equal((await speak(who, `1 ${"word ".repeat(58).trim()}`)).status, 200, "what is there already is played all the same"); assert.equal(sent.length, paid);
  process.env.MERRYMEN_SPEAK_PER_DAY = "0"; const next = someone(); assert.deepEqual(await told(await speak(next, say(next, "Everybody has had enough."))), [429, "speak-day-everyone"]); assert.equal(sent.length, paid);
});

test("a count that cannot be kept spends nothing", async () => {
  mkdirSync(path.join(it.home, "speak-days.sqlite")); const who = someone(); assert.deepEqual(await told(await speak(who, say(who, "Nobody counts this."))), [503, "speak-count-unread"]); assert.equal(sent.length, 0);
});

test("off without the operator's word or without a key, and an owner's private key is never taken", async () => {
  await getSettingsStore("spot").put(OWNER_A, { llmApiKey: OWNERS_OWN } as never); const get = async () => (await (await GET(it.request("/api/speak", null))).json()) as Record<string, unknown>;
  assert.deepEqual(await get(), { on: true, why: null, service: "ElevenLabs", maxLetters: 300 });
  delete process.env.MERRYMEN_SPEAK_KEY; process.env.ELEVENLABS_API_KEY = OWNERS_OWN; assert.deepEqual(await get(), { on: false, why: "speak-not-configured", service: null, maxLetters: 300 }); assert.deepEqual(await told(await speak(OWNER_A, REASON)), [503, "speak-not-configured"]);
  process.env.MERRYMEN_SPEAK_KEY = KEY; for (const word of ["", "1", "true", "on"]) { process.env.MERRYMEN_SPEAK = word; assert.equal((await get()).why, "speak-off"); assert.deepEqual(await told(await speak(OWNER_A, REASON)), [503, "speak-off"]); } assert.equal(sent.length, 0);
});

test("on an owner's own machine there is nobody to sign in, and the agent is the one that lives there", async () => { it.hosted(false); assert.equal((await speak(null, `Sold PEPE just now. ${REASON}`)).status, 200); assert.deepEqual(await told(await speak(null, THEIRS)), [403, "speak-not-said"]); });

test("the other wallet's request is refused before anything is read", async () => { for (const r of [await speak(OWNER_A, REASON, "robin", "/api/speak?wallet=perps"), await GET(it.request("/api/speak?wallet=perps", OWNER_A))]) assert.deepEqual(await told(r), [400, "wallet-not-supported"]); assert.equal(sent.length, 0); });

test("neither a log nor a file holds a word of what was said, nor the key", async () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(path.join(dir, f.name)) : [path.join(dir, f.name)])); const who = someone(); assert.equal((await speak(who, say(who, "A sentence nobody may find again."))).status, 200); company = () => new Response(`no: ${KEY} A sentence nobody may find again, twice.`, { status: 500 }); assert.equal((await speak(who, say(who, "A sentence nobody may find again, twice."))).status, 502); assert.equal(sent.length, 2); assert.equal(logged.length, 1);
  assert.doesNotMatch(logged.join("\n"), /nobody may find|0123456789/); for (const f of files(it.home)) assert.equal(readFileSync(f).includes("nobody may find"), false, f);
});

test("when the company is busy, slow or gone the words stand there and the next one may try; when it refuses the key it is left alone", async () => {
  const who = someone(), next = (i: number) => say(who, `Sentence number ${i}.`); company = () => new Response("My secret sentence", { status: 429 }); let r = await speak(who, next(1)); assert.equal(r.headers.get("retry-after"), "10"); assert.deepEqual(await told(r), [503, "speak-busy"]);
  company = () => new Response("My secret sentence", { status: 500 }); assert.deepEqual(await told(await speak(who, next(2))), [502, "speak-failed"]); company = good; assert.equal((await speak(who, next(2))).status, 200, "a sentence that failed is not remembered as one that cannot be said");
  company = () => new Response("My secret sentence", { status: 402 }); r = await speak(who, next(3)); assert.ok(Number(r.headers.get("retry-after")) > 200); assert.deepEqual(await told(r), [503, "speak-resting"]); const paid = sent.length; company = good; assert.deepEqual(await told(await speak(who, next(4))), [503, "speak-resting"]); assert.equal(sent.length, paid); assert.equal((await speak(who, next(2))).status, 200, "what is there is still heard");
  assert.deepEqual(await (await GET(it.request("/api/speak", null))).json(), { on: false, why: "speak-resting", service: "ElevenLabs", maxLetters: 300 });
});
