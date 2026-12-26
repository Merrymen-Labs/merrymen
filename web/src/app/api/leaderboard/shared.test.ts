/**
 * ONE BOARD FOR EVERYBODY, asked of the real GET over the real tables and the
 * real stores.
 *
 * It used to be worked out for every visitor by itself, ten questions for each
 * agent there is. Two hundred visitors at once were then all left without an
 * answer, and so was every owner who only wanted to see their balance.
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { after, afterEach, before, beforeEach, mock, test } from "node:test";
import { ACCOUNT_A, ACCOUNT_B, insert, insertAgent, openTestInstall, OWNER_A, type TestInstall } from "@/lib/route-testing";
import { publicBoard } from "@/lib/public-board";
import type { LeaderboardRead } from "@/lib/read-leaderboard";
import { FileSettingsStore, getSettingsStore } from "../../../../../worker/src/settings-store";

let it: TestInstall;
let GET: (req: Request) => Promise<Response>;
let PUT: (req: Request) => Promise<Response>;
const now = () => Math.floor(Date.now() / 1000);
type Read = LeaderboardRead & { readAgoS?: number };

before(async () => {
  it = await openTestInstall();
  ({ GET } = await import("./route"));
  ({ PUT } = await import("../settings/route"));
  for (const [account, worth] of [[ACCOUNT_A, 1_234.5], [ACCOUNT_B, 77.25]] as const) {
    insertAgent(it.ledger, account, { epoch: 1, mode: "paper", beat_at: now(), name: account === ACCOUNT_A ? "Robin" : "Wren" });
    for (const [at, usd] of [[now() - 600, worth - 10], [now() - 60, worth]] as const) {
      insert(it.ledger, "equity", { agent_id: account, eth_wei: "0", cash_usdg: usd, vault_usdg: 0, positions_usdg: 0, equity_usdg: usd, at, epoch: 1, mode: "paper" });
    }
  }
});
after(() => it.close());
beforeEach(async () => {
  await getSettingsStore("spot").put(OWNER_A, { publicBook: true });
  publicBoard.forget();
});
afterEach(() => { mock.restoreAll(); mock.timers.reset(); });

async function ask(): Promise<{ body: Read; cache: string | null; text: string }> {
  const res = await GET(it.request("/api/leaderboard", null));
  assert.equal(res.status, 200);
  const text = await res.text();
  return { body: JSON.parse(text) as Read, cache: res.headers.get("cache-control"), text };
}
const worthOf = (r: Read, name: string) => r.agents.find((a) => a.name === name)?.performance?.equityUsdg;

/** Counts readings of the board; `refuse` makes the disk refuse a part of one. */
function watching() {
  const real = DatabaseSync.prototype.prepare;
  const w = { boards: 0, refuse: null as RegExp | null };
  mock.method(DatabaseSync.prototype, "prepare", function (this: DatabaseSync, sql: string) {
    if (/WITH registrations AS/.test(sql)) w.boards += 1;
    if (w.refuse?.test(sql)) throw new Error("disk I/O error");
    return real.call(this, sql);
  });
  return w;
}

test("two hundred who ask at once are one reading, and the one half a minute later is handed the last board while the next is made", async () => {
  const w = watching();
  const all = await Promise.all(Array.from({ length: 200 }, ask));
  assert.equal(w.boards, 1);
  assert.ok(all.every((one) => one.body.agents.length === 2 && one.text === all[0]!.text));
  mock.timers.enable({ apis: ["Date"], now: Date.now() + 40_000 });
  assert.equal((await ask()).body.agents.length, 2);
  await new Promise((done) => setTimeout(done, 200));
  assert.equal(w.boards, 2, "the next one was started by whoever asked");
});

test("somebody who stops publishing their dollars is out of the next answer, and those of others never came in", async () => {
  const first = await ask();
  assert.equal(worthOf(first.body, "Robin"), 1_234.5);
  assert.equal(worthOf(first.body, "Wren"), null);
  assert.equal(first.cache, "no-store");
  assert.doesNotMatch(first.text, new RegExp(OWNER_A, "i"), "whose dollars they are is nobody's business");
  const saved = await PUT(it.request("/api/settings", OWNER_A, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ publicBook: false }) }));
  assert.equal(saved.status, 200);
  const next = await ask();
  assert.equal(worthOf(next.body, "Robin"), null);
  assert.equal(next.body.agents.find((a) => a.name === "Robin")?.performance?.publicBook, false);
  assert.doesNotMatch(next.text, /1234\.5/);
  assert.equal(next.cache, "public, s-maxage=60, stale-while-revalidate=120");
});

test("and so when another server beside this one was told, within two seconds", async () => {
  assert.equal(worthOf((await ask()).body, "Robin"), 1_234.5);
  await getSettingsStore("spot").put(OWNER_A, { publicBook: false });
  mock.timers.enable({ apis: ["Date"], now: Date.now() + 2_100 });
  const next = await ask();
  assert.doesNotMatch(next.text, /1234\.5/);
  assert.equal(next.cache, "no-store", "an answer that was cut short is kept by nobody");
  assert.equal((await ask()).cache, "public, s-maxage=60, stale-while-revalidate=120", "the next one is whole again");
});

test("when it cannot be looked up who still publishes, the board goes out without anybody's dollars", async () => {
  await ask();
  mock.timers.enable({ apis: ["Date"], now: Date.now() + 2_100 });
  mock.method(FileSettingsStore.prototype, "getMany", async () => { throw new Error("away"); });
  const { body, text } = await ask();
  assert.equal(body.agents.length, 2, "the rest of it stands");
  assert.doesNotMatch(text, /1234\.5/);
});

test("a board read while the disk refused a part of it is never kept as the board", async () => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const good = await ask();
  assert.equal(good.body.readAgoS, undefined);
  mock.timers.tick(200_000);
  const w = watching();
  for (const part of [/FROM trades/, /FROM equity/, /FROM agents/]) {
    w.refuse = part;
    const old = (await ask()).body;
    assert.deepEqual([old.agents.length, old.readAgoS], [2, 200], `${part}: the last good one stands, and says how old it is`);
    assert.deepEqual(old.agents.map((a) => a.paperPnlBps), good.body.agents.map((a) => a.paperPnlBps));
    mock.timers.tick(0);
  }
  w.refuse = null;
  mock.timers.tick(30_000);
  assert.equal((await ask()).body.readAgoS, undefined, "one good reading ends it");
});

test("with no good board at all it says that it could not be read, never that nobody is here", async () => {
  const w = watching();
  w.refuse = /FROM agents/;
  const { body, cache } = await ask();
  assert.deepEqual([body.source, body.retired, cache], ["none", null, "no-store"]);
});
