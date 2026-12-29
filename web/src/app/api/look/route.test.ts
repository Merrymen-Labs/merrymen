import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, beforeEach, test } from "node:test";
import { openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { lookFrom, STOP_RED, type Look } from "@/world/look";
import { GET, PUT } from "./route";

type Answer = { status: number; cache: string | null; retry: string | null; body: { looks?: Record<string, Look>; slug?: string | null; look?: Look | null; code?: string; field?: string } };
const NOBODY = "0123456789abcdef";

let it: TestInstall;
const table = () => path.join(it.home, "agent-looks.sqlite");
const forgetLooks = () => { for (const end of ["", "-journal", "-wal", "-shm"]) rmSync(table() + end, { force: true }); };
before(async () => { it = await openTestInstall(); });
after(() => it.close());
beforeEach(() => { it.hosted(true); forgetLooks(); });

const said = async (res: Response): Promise<Answer> => ({ status: res.status, cache: res.headers.get("cache-control"), retry: res.headers.get("retry-after"), body: await res.json() });
type As = Parameters<TestInstall["request"]>[1];
const ask = async (query: string, as: As = null) => said(await GET(it.request(`/api/look${query}`, as)));
const send = async (as: As, body: unknown, query = "") => said(await PUT(it.request(`/api/look${query}`, as, { method: "PUT", body: typeof body === "string" ? body : JSON.stringify(body) })));
const [ONE, TWO] = [lookFrom(1), lookFrom(2)];

test("an owner dresses their agent, and a stranger sees it", async () => {
  const put = await send(OWNER_A, { owner: OWNER_A.toUpperCase().replace("0X", "0x"), look: { ...ONE, note: "mine" } });
  assert.deepEqual([put.status, put.body, put.cache], [200, { slug: it.slugA, look: ONE }, "private, no-store"]);
  const seen = await ask(`?slugs=${it.slugA},${it.slugB},${NOBODY}`);
  // Only the one that was dressed. Who is missing wears what their address grows, and nothing says whose agent is whose.
  assert.deepEqual([seen.status, seen.body], [200, { looks: { [it.slugA]: ONE } }]);
  assert.match(seen.cache!, /^public, max-age=60/);
  assert.equal((await send(OWNER_A, { owner: OWNER_A, look: TWO })).status, 200);
  assert.deepEqual((await ask(`?slugs=${it.slugA}`)).body.looks, { [it.slugA]: TWO });
});

test("nobody can dress somebody else's agent", async () => {
  await send(OWNER_A, { owner: OWNER_A, look: ONE });
  // Naming the address, or the owner, of another: the session decides, and a page that shows another owner is refused.
  assert.deepEqual((await send(OWNER_B, { owner: OWNER_B, slug: it.slugA, look: TWO }, `?slugs=${it.slugA}`)).body, { slug: it.slugB, look: TWO });
  for (const owner of [OWNER_A, "", null, undefined, 7, [OWNER_B], "robin"]) {
    const { status, body } = await send(OWNER_B, { owner, look: ONE });
    assert.deepEqual([status, body.code], [409, "owner-changed"], String(owner));
  }
  assert.deepEqual((await ask(`?slugs=${it.slugA},${it.slugB}`)).body.looks, { [it.slugA]: ONE, [it.slugB]: TWO });
});

test("signed out nobody dresses anybody, and whoever has no address yet is told so", async () => {
  const out = await send(null, { owner: OWNER_A, look: ONE });
  assert.deepEqual([out.status, out.body.code], [401, "signed-out"]);
  assert.deepEqual([(await ask("")).status, (await ask("")).body.code], [401, "signed-out"]);
  const none = await send(OWNER_NONE, { owner: OWNER_NONE, look: ONE });
  assert.deepEqual([none.status, none.body.code], [404, "no-agent"]);
  assert.deepEqual((await ask("", OWNER_NONE)).body, { slug: null, look: null });
  assert.deepEqual((await ask(`?slugs=${it.slugA},${it.slugB}`)).body.looks, {});
});

test("an owner's own look is read afresh, not from a browser's memory", async () => {
  assert.deepEqual((await ask("", OWNER_A)).body, { slug: it.slugA, look: null });
  await send(OWNER_A, { owner: OWNER_A, look: ONE });
  const { body, cache } = await ask("", OWNER_A);
  assert.deepEqual([body, cache], [{ slug: it.slugA, look: ONE }, "private, no-store"]);
  assert.deepEqual((await ask("", OWNER_B)).body, { slug: it.slugB, look: null });
});

test("on an owner's own machine the one agent there is dressed, without signing in", async () => {
  it.hosted(false);
  assert.deepEqual((await ask("")).body, { slug: null, look: null });
  assert.deepEqual((await send(null, { look: ONE })).body, { slug: null, look: ONE });
  assert.deepEqual((await ask("")).body, { slug: null, look: ONE });
  // Its row can not be asked for by name.
  assert.equal((await ask("?slugs=local")).status, 400);
});

test("a table that cannot be read or written is said so, never answered as nobody dressed", async () => {
  await send(OWNER_A, { owner: OWNER_A, look: ONE });
  forgetLooks();
  writeFileSync(table(), "this is not a database, and it is longer than one page header ".repeat(20));
  for (const answer of [await ask(`?slugs=${it.slugA}`), await ask("", OWNER_A)]) {
    assert.deepEqual([answer.status, answer.body.code, answer.body.looks, answer.cache], [503, "look-unread", undefined, "private, no-store"]);
  }
  const put = await send(OWNER_A, { owner: OWNER_A, look: TWO });
  assert.deepEqual([put.status, put.body.code], [503, "look-not-saved"]);
});

test("an identity that cannot be read is not an owner without an agent", async () => {
  // Nothing listens here: every hosted store fails to connect.
  process.env.DATABASE_URL = "postgres://nobody@127.0.0.1:1/nothing";
  it.hosted(true);
  try {
    for (const answer of [await send(OWNER_A, { owner: OWNER_A, look: ONE }), await ask("", OWNER_A), await ask(`?slugs=${it.slugA}`)]) assert.equal(answer.status, 503, answer.body.code);
  } finally {
    delete process.env.DATABASE_URL;
  }
});

test("a look is checked before it is kept", async () => {
  // On an own machine, so that what the owners above already sent this minute is not what refuses.
  it.hosted(false);
  const wrong: [unknown, number, string, string?][] = [
    [{}, 400, "look-not-right", "v"],
    [{ look: { ...ONE, body: "dragon" } }, 400, "look-not-right", "body"],
    [{ look: { ...ONE, dyes: { ...ONE.dyes, accent: STOP_RED } } }, 400, "look-not-right", "dyes.accent"],
    [{ look: { ...ONE, worn: ["crown"] } }, 400, "look-not-right", "worn"],
    ["{", 400, "look-not-json"], ["", 400, "look-not-json"], ["null", 400, "look-not-json"], ["7", 400, "look-not-json"],
    [{ look: { ...ONE, note: "x".repeat(4_000) } }, 413, "look-too-big"],
  ];
  for (const [body, status, code, field] of wrong) {
    const answer = await send(null, body);
    assert.deepEqual([answer.status, answer.body.code, answer.body.field], [status, code, field]);
  }
  assert.equal((await ask("")).body.look, null);
});

test("what is asked for has the shape of an address, sixty at most", async () => {
  const many = (n: number) => Array.from({ length: n }, (_, i) => `00000000000000${String(i).padStart(2, "0")}`).join(",");
  assert.deepEqual((await ask(`?slugs=${many(60)}`)).body, { looks: {} });
  assert.deepEqual((await ask(`?slugs=${it.slugA},${it.slugA}`)).body, { looks: {} });
  for (const slugs of ["", ",", many(61), "robin", `${it.slugA},`, `${it.slugA}%27%20OR%201=1`, it.slugA.toUpperCase() + "x", OWNER_A]) {
    const { status, body, cache } = await ask(`?slugs=${slugs}`);
    assert.deepEqual([status, body.code, cache], [400, "slugs-not-right", "private, no-store"], slugs);
  }
});

test("one owner's changing room is not a loop, and does not close another's", async () => {
  let last: Answer | null = null;
  for (let i = 0; i < 40 && last?.status !== 429; i++) last = await send(OWNER_NONE, { owner: OWNER_NONE, look: ONE });
  assert.deepEqual([last?.status, last?.body.code], [429, "look-too-often"]);
  assert.ok(Number(last!.retry) >= 1 && Number(last!.retry) <= 60);
  assert.equal((await send(OWNER_B, { owner: OWNER_B, look: ONE })).status, 200);
});

test("the other wallet has no look of its own", async () => {
  for (const answer of [await ask("?wallet=perps", OWNER_A), await ask(`?slugs=${it.slugA}&wallet=perps`), await send(OWNER_A, { owner: OWNER_A, look: ONE }, "?wallet=perps")]) {
    assert.deepEqual([answer.status, answer.body.code], [400, "wallet-not-supported"]);
  }
});

test("a look kept long ago, or spoiled, never takes a face away", async () => {
  await send(OWNER_A, { owner: OWNER_A, look: ONE });
  await send(OWNER_B, { owner: OWNER_B, look: TWO });
  const db = new DatabaseSync(table());
  db.prepare("UPDATE agent_looks SET look = ? WHERE slug = ?").run(JSON.stringify({ ...ONE, worn: ["crown"] }), it.slugA);
  assert.deepEqual((await ask(`?slugs=${it.slugA},${it.slugB}`)).body.looks, { [it.slugA]: { ...ONE, worn: [] }, [it.slugB]: TWO });
  db.prepare("UPDATE agent_looks SET look = '{' WHERE slug = ?").run(it.slugA);
  db.close();
  assert.deepEqual((await ask(`?slugs=${it.slugA},${it.slugB}`)).body.looks, { [it.slugB]: TWO });
});
