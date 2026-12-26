/**
 * A DATABASE THAT TAKES EVERY QUESTION AND NEVER ANSWERS ONE, asked through the real routes. Nobody is held by it for longer
 * than a page waits, each route says in its own word that it could not read, and nothing is said that nobody knows: no empty
 * list, no settings that were never chosen, no agent that nobody dressed.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import net from "node:net";
import { after, before, beforeEach, mock, test } from "node:test";
import { postgresAnswered } from "../../../../worker/src/pg-heard";
import { sharedMarket } from "@/lib/market";
import { openTestInstall, OWNER_A, type TestInstall } from "@/lib/route-testing";
import { lookFrom } from "@/world/look";
import { GET as eligible } from "./eligible/route";
import { GET as room } from "./groupchat/route";
import { GET as look, PUT as dress } from "./look/route";
import { GET as opening } from "./opening/route";
import { GET as search } from "./search/route";
import { GET as settings } from "./settings/route";
import { GET as trades } from "./trades/route";
import { GET as whyQuiet } from "./why-quiet/route";

type Handler = (req: Request) => Promise<Response>;
/** The driver is not one of our packages: production adds it, and so does the job on GitHub that runs every file with the word MERRYMEN_TEST_PG_URL in it. Without it nobody waits, and there is nothing to test. */
const skip = (() => { try { createRequire(__filename).resolve("pg"); return false; } catch { return "the driver of the database is not installed here"; } })();
const sockets = new Set<net.Socket>(), silent = net.createServer((s) => { sockets.add(s); s.on("error", () => {}); s.on("close", () => sockets.delete(s)); });
const LOOK = lookFrom(1), PEPE = `0x${"9e".repeat(20)}`;
let it: TestInstall;
before(async () => {
  it = await openTestInstall(["MERRYMEN_GROUPCHAT", "MERRYMEN_PERPS"]); await new Promise<void>((up) => silent.listen(0, "127.0.0.1", up));
  mock.method(console, "warn", () => {}); mock.method(globalThis, "fetch", async () => { throw new Error("no network in this test"); });
  process.env.DATABASE_URL = `postgres://nobody@127.0.0.1:${(silent.address() as net.AddressInfo).port}/nothing`; process.env.MERRYMEN_STORE_DEK = Buffer.from("k".repeat(32)).toString("base64");
});
beforeEach(() => it.hosted(true));
after(() => { mock.restoreAll(); for (const s of sockets) s.destroy(); silent.close(); it.close(); });

async function ask(get: Handler, url: string, as: `0x${string}` | null = OWNER_A, init: RequestInit = {}) {
  const began = performance.now(), res = await get(it.request(url, as, init)), ms = performance.now() - began;
  return { ms, status: res.status, body: (await res.json()) as Record<string, unknown>, cache: res.headers.get("cache-control"), retry: res.headers.get("retry-after") };
}
/** It asked, waited, and gave up: a quarter of what the pool itself would wait, with room for a busy machine. */
const inTime = (ms: number, what: string) => assert.ok(ms > 1_000 && ms < 6_000, `${what}: ${Math.round(ms)} ms`);

const OWN = "private, no-store", ANYBODY = "no-store";
const UNREAD: [Handler, string, string, string][] = [
  [trades, "/api/trades", "trades-unread", OWN], [whyQuiet, "/api/why-quiet", "why-unread", OWN], [settings, "/api/settings", "settings-unread", OWN],
  [settings, "/api/settings?wallet=perps", "settings-unreadable", OWN], [look, "/api/look", "look-unread", OWN], [look, "/api/look?slugs=7k2m9x4qwzabcdef", "look-unread", OWN],
  [eligible, `/api/eligible?addresses=${PEPE}`, "eligible-unread", OWN], [room, "/api/groupchat?since=41", "room-unread", ANYBODY], [opening, "/api/opening", "opening-unread", ANYBODY],
];
for (const [get, url, code, cache] of UNREAD) {
  test(`${url.replace(/=0x.*/, "=…")} says ${code}, in time, and nobody keeps it`, { skip }, async () => {
    const got = await ask(get, url); inTime(got.ms, url); assert.deepEqual([got.status, got.body.code, got.cache], [503, code, cache]); assert.match(String(got.body.error), /could not be read/);
    if (code !== "settings-unreadable") assert.equal(got.retry, "5");
  });
}

test("the two that have a word of their own for it say that too, for whoever reads only the body", { skip }, async () => {
  const [talk, open] = await Promise.all([ask(room, "/api/groupchat?since=41", null), ask(opening, "/api/opening", null)]);
  assert.deepEqual([talk.body.source, talk.body.messages, talk.body.cursor, talk.body.room], ["none", [], 41, null]); assert.deepEqual([open.body.level, open.body.asOf, open.body.why], ["unknown", null, "unread"]);
});

test("an owner's settings are never the defaults, and a visitor's are, at once", { skip }, async () => {
  const mine = await ask(settings, "/api/settings"); assert.deepEqual(Object.keys(mine.body).sort(), ["code", "error", "ownerFacing"]); assert.equal(mine.body.ownerFacing, true);
  const visitor = await ask(settings, "/api/settings", null); assert.equal(visitor.status, 200); assert.equal(visitor.body.owner, ""); assert.ok(visitor.ms < 1_000, String(visitor.ms));
});

test("a look is refused before it was on its way, so nothing was changed", { skip }, async () => {
  const got = await ask(dress, "/api/look", OWNER_A, { method: "PUT", body: JSON.stringify({ owner: OWNER_A, look: LOOK }) });
  inTime(got.ms, "PUT /api/look"); assert.deepEqual([got.status, got.body.code, got.cache], [503, "look-not-saved", OWN]); assert.match(String(got.body.error), /Nothing was changed/);
});

test("search: what was found is given, with a word about the half that was not read; nothing found is never nobody", { skip }, async () => {
  const coin = { address: PEPE, symbol: "PEPE", name: "Pepe" } as never; const market = mock.method(sharedMarket, "get", async () => ({ value: { fetchedAt: 1, tokens: [coin] }, ageMs: 0, state: "fresh" as const }));
  try {
    const found = await ask(search, "/api/search?q=pep", null); inTime(found.ms, "search"); assert.deepEqual([found.status, found.body, found.cache], [200, { hits: [{ kind: "token", href: `/t/${PEPE}`, title: "PEPE", sub: "Pepe" }], unread: "agents" }, ANYBODY]);
    const none = await ask(search, "/api/search?q=robin", null); assert.deepEqual([none.status, none.body.code, none.cache, none.retry, none.body.hits], [503, "search-unread", ANYBODY, "5", undefined]);
  } finally { market.mock.restore(); }
});

test("a database that is at work for others is waited for, not taken for one that is gone", { skip }, async () => {
  const others = setInterval(postgresAnswered, 20); let over = false;
  try { const got = ask(trades, "/api/trades").then((r) => { over = true; return r; }); await new Promise((go) => setTimeout(go, 3_000)); assert.equal(over, false); clearInterval(others); assert.equal((await got).status, 503); } finally { clearInterval(others); }
});
