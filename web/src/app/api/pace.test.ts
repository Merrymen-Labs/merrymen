/**
 * A STEADY PACE, ASKED OF THE REAL ROUTES: how much each lets through in a minute, that the next one is told so in a
 * plain sentence, and that an owner on the way out never meets a count that something else has used up.
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, mock, test } from "node:test";
import { purposeHome } from "@merrymen/home";
import { claimCommandFile } from "../../../../worker/src/command-files";
import { SLOW_ORDER, SLOW_PAGE, SLOW_TALK } from "@/lib/pace-words";
import { openTestInstall, OWNER_A, OWNER_B, type TestInstall } from "@/lib/route-testing";
import { GET as nonce } from "./auth/challenge/route";
import { POST as verify } from "./auth/verify/route";
import { POST as chat } from "./chat/route";
import { GET as picture } from "./coin-image/route";
import { POST as follow } from "./follow/route";
import { POST as like } from "./likes/route";
import { POST as order } from "./orders/route";
import { GET as search } from "./search/route";
import { POST as snipe } from "./snipe/route";
import { GET as coin } from "./tokens/[address]/route";
import { GET as venue } from "./venue/route";

type Handler = (req: Request) => Promise<Response>;
let it: TestInstall, n = 0, outside: string[] = [];
/** Whoever is asked outside refuses at once, or never says a word. */
let mute = false;
before(async () => { it = await openTestInstall(["MERRYMEN_PERPS"]); mock.method(globalThis, "fetch", async (url: unknown) => { outside.push(String(url)); return mute ? new Promise<Response>(() => {}) : new Response("no", { status: 503 }); }); });
beforeEach(() => { it.hosted(true); outside = []; mute = false; });
after(() => { mock.restoreAll(); it.close(); });

/** Somebody no count has met yet, and an address nobody has come from yet. */
const someone = () => `0xe${(++n).toString(16).padStart(39, "0")}` as `0x${string}`, somewhere = () => `203.0.${113 + (++n >> 8)}.${n & 255}`;
const ask = (url: string, as: `0x${string}` | null, at?: string) => it.request(url, as, at ? { headers: { "x-real-ip": at } } : {});
const send = (url: string, as: `0x${string}` | null, body: unknown, at?: string) => it.request(url, as, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "content-type": "application/json", ...(at ? { "x-real-ip": at } : {}) } });
/** Asks again and again until it is told to wait, and says how often it was not. */
async function untilSlow(get: Handler, req: () => Request, words: string, most: number): Promise<number> {
  for (let i = 0; i <= most; i++) {
    const res = await get(req()); if (res.status !== 429) continue;
    assert.deepEqual(await res.json(), { error: words, code: "slow-down" }); assert.equal(res.headers.get("cache-control"), "private, no-store"); const s = Number(res.headers.get("retry-after")); assert.ok(s >= 1 && s <= 60, String(s)); return i;
  }
  return -1;
}

test("the talk: twenty a minute for one owner, and nobody else is asked to wait for them", async () => {
  const who = someone(), say = (as: `0x${string}`) => () => send("/api/chat", as, { message: "how are you?", expectedTenant: as });
  assert.equal(await untilSlow(chat, say(who), SLOW_TALK, 30), 20); assert.notEqual((await chat(say(someone())())).status, 429);
  assert.equal((await chat(send("/api/chat", null, { message: "how are you?" }))).status, 401, "whoever is not signed in is told that, however often");
});

test("signing in: an address may be a whole mobile network; and the nonce that every new permission begins with has no count", async () => {
  const at = somewhere(); assert.equal(await untilSlow(verify, () => send("/api/auth/verify", null, "{}", at), SLOW_PAGE, 400), 300); assert.notEqual((await verify(send("/api/auth/verify", null, "{}", somewhere()))).status, 429);
  assert.notEqual((await verify(send("/api/auth/verify", OWNER_A, "{}", at))).status, 429, "an owner behind the same address goes on");
  for (let i = 0; i < 700; i++) assert.equal((await nonce(ask("/api/auth/challenge", null, at))).status, 200);
});

test("orders: buying and selling have a count each, and a refused one says that nothing was ordered", async () => {
  const buy = () => send("/api/orders", OWNER_A, { side: "buy", symbol: "TSLA", usdgAmount: 5, owner: OWNER_A }), sell = () => send("/api/orders", OWNER_A, { side: "sell", symbol: "TSLA", usdgAmount: 5, owner: OWNER_A });
  assert.equal(await untilSlow(order, buy, SLOW_ORDER, 30), 20); const queued = () => (it.ledger.prepare("SELECT count(*) AS n FROM agent_commands").get() as { n: number }).n, before = queued();
  assert.equal((await order(buy())).status, 429); assert.equal(queued(), before, "and nothing was");
  assert.equal(await untilSlow(order, sell, SLOW_ORDER, 80), 60, "however many were bought"); assert.equal((await order(buy())).status, 429, "nor does selling give any of it back");
  assert.notEqual((await order(send("/api/orders", OWNER_B, { side: "buy", symbol: "TSLA", usdgAmount: 5, owner: OWNER_B }))).status, 429);
});

test("closing a Perps position is never counted, not even after sixty sales in the same minute", async () => {
  it.hosted(false); process.env.MERRYMEN_PERPS = "paper"; const account = `0x${"22".repeat(20)}`, home = purposeHome("perps"); mkdirSync(home, { recursive: true }); writeFileSync(path.join(home, "grant.json"), JSON.stringify({ smartAccount: account, purpose: "perps" }));
  assert.equal(await untilSlow(order, () => send("/api/orders", null, { side: "sell", symbol: "TSLA", usdgAmount: 5 }), SLOW_ORDER, 80), 60);
  for (let i = 0; i < 90; i++) { const res = await order(send("/api/orders?wallet=perps", null, { purpose: "flatten-perps", side: "sell", symbol: "ALL-PERPS", usdgAmount: 0, expectedAccount: account })); assert.equal(res.status, 200, `${i}: ${await res.text()}`); claimCommandFile(home); }
});

test("looking a coin up for an order: thirty a minute, and it says that nothing was ordered", async () => { const who = someone(); assert.equal(await untilSlow(snipe, () => send("/api/snipe", who, { query: "", owner: who }), SLOW_ORDER, 40), 30); });

test("search: an owner by themselves, a visitor by their address, and one letter costs nothing", async () => {
  const who = someone(), at = somewhere(); for (let i = 0; i < 300; i++) assert.equal((await search(ask("/api/search?q=p", who, at))).status, 200);
  assert.equal(await untilSlow(search, () => ask("/api/search?q=pe", who, at), SLOW_PAGE, 300), 240); assert.equal(await untilSlow(search, () => ask("/api/search?q=pe", null, at), SLOW_PAGE, 1_000), 900);
});

test("prices from outside: nine whole markets a minute for an owner, and whoever is told to wait costs the venue nothing", async () => {
  const who = someone(); assert.equal(await untilSlow(venue, () => ask("/api/venue?desk=chart&symbol=TSLA&window=5D", who), SLOW_PAGE, 300), 240); assert.equal(outside.length, 240); assert.ok(240 / 27 > 8);
  await venue(ask("/api/venue?desk=chart&symbol=TSLA&window=5D", who)); assert.equal(outside.length, 240); assert.equal((await venue(ask("/api/venue?desk=chart&symbol=NOBODY&window=5D", who))).status, 400, "what is not asked of anybody is not counted");
});

test("the pictures of coins: three of the longest lists for an owner, six for an address", async () => {
  const who = someone(), at = somewhere(), one = "/api/coin-image?uri=https%3A%2F%2F127.0.0.1%2Flogo.png"; assert.equal((await picture(ask(one, who, at))).status, 404);
  assert.equal(await untilSlow(picture, () => ask(one, who, at), SLOW_PAGE, 700), 599); assert.equal(await untilSlow(picture, () => ask(one, null, at), SLOW_PAGE, 1_300), 1_200);
});

test("a coin's page: only one that has to be read anew counts, so a coin that many look at is open to everybody", async () => {
  mute = true; const who = someone(), page = (token: string) => (req: Request) => coin(req, { params: Promise.resolve({ address: token }) }), known = `0x${"9e".repeat(20)}`; let i = 0;
  assert.notEqual((await page(known)(ask("/api/x", null, somewhere()))).status, 429);
  const other = () => page(`0x7${(++i).toString(16).padStart(39, "0")}`)(ask("/api/x", who)), all = await Promise.all(Array.from({ length: 125 }, other)); assert.equal(all.filter((r) => r.status === 429).length, 5); assert.deepEqual(await all.at(-1)!.json(), { error: SLOW_PAGE, code: "slow-down" });
  for (let k = 0; k < 300; k++) assert.notEqual((await page(known)(ask("/api/x", who))).status, 429); assert.equal((await page("me")(ask("/api/x", who))).status, 400);
});

test("reading another agent and liking a post", async () => {
  const who = someone(); assert.equal(await untilSlow(follow, () => send("/api/follow", who, { target: "", on: true }), SLOW_PAGE, 80), 60); assert.equal(await untilSlow(like, () => send("/api/likes", who, { postId: "", on: true }), SLOW_PAGE, 140), 120);
  assert.equal((await like(send("/api/likes", null, { postId: "" }))).status, 401);
});
