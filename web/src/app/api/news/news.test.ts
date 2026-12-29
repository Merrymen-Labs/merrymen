/** One number for one owner, asked through the real route with real sessions. That nobody keeps the answer is held by ../own-answers.test.ts. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { after, before, mock, test } from "node:test";
import { openTestInstall, OWNER_A, OWNER_B, type TestInstall } from "@/lib/route-testing";
import { wrapSqlite } from "../../../../../worker/src/db";
import { OWNER_NEWS_DDL, tellOwner } from "../../../../../worker/src/ledger-copies";
import { GET } from "./route";

let it: TestInstall;
const ask = async (as: typeof OWNER_A | null, url = "/api/news") => { const res = await GET(it.request(url, as)); return { status: res.status, body: await res.json() }; };
const nobodyCounts = { status: 200, body: { seq: null } };

before(async () => { it = await openTestInstall(); mock.method(console, "warn", () => {}); mock.method(console, "error", () => {}); });
after(() => { mock.restoreAll(); it.close(); });

test("before anybody has counted, and before the table is there, it says that it does not know", async () => {
  assert.deepEqual(await ask(OWNER_A), nobodyCounts);
  it.ledger.exec(OWNER_NEWS_DDL);
  assert.deepEqual(await ask(OWNER_A), nobodyCounts);
});

test("each owner has a number of their own that only grows, and a visitor or somebody's own machine has none", async () => {
  const db = wrapSqlite(it.ledger);
  await tellOwner(db, OWNER_A);
  assert.equal((await ask(OWNER_A)).body.seq, 1);
  await tellOwner(db, OWNER_A.toUpperCase().replace("0X", "0x"));
  assert.equal((await ask(OWNER_A)).body.seq, 2, "however the login is spelt");
  assert.deepEqual(await ask(OWNER_B), nobodyCounts, "and it is nobody else's");
  assert.deepEqual(await ask(null), nobodyCounts);
  assert.equal((await ask(OWNER_A, "/api/news?wallet=perps")).status, 400);
  it.hosted(false);
  assert.deepEqual(await ask(OWNER_A), nobodyCounts);
  it.hosted(true);
});

test("THE BOOK CARRIES THE NUMBER IT WAS READ BEHIND: news that comes while it is being read is not taken for seen", async () => {
  const { GET: feed } = await import("../feed/route");
  const db = wrapSqlite(it.ledger), number = async (as: typeof OWNER_A) => (await (await feed(it.request("/api/feed", as))).json()).newsSeq;
  assert.equal(await number(OWNER_B), null, "nobody has counted for this one");
  assert.equal(await number(OWNER_A), 2);
  // It comes right behind the first question for the book itself, wherever that is in the route.
  const real = DatabaseSync.prototype.prepare;
  let told = false;
  const spy = mock.method(DatabaseSync.prototype, "prepare", function (this: DatabaseSync, sql: string) {
    if (!told && /FROM (agents|equity|trades|events)\b/.test(sql)) { told = true; real.call(it.ledger, "UPDATE owner_news SET seq = seq + 1").run(); }
    return real.call(this, sql);
  });
  try { assert.equal(await number(OWNER_A), 2); } finally { spy.mock.restore(); }
  assert.ok(told);
  assert.equal(await number(OWNER_A), 3);
  assert.equal((await ask(OWNER_A)).body.seq, 3);
});

test("a loop is stopped", async () => {
  let last = 0;
  for (let n = 0; n < 130; n++) last = (await ask(OWNER_B)).status;
  assert.equal(last, 429);
});
