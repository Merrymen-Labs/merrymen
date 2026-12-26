/**
 * Likes and the tour on a Postgres that restarts (worker/src/pg-kept.ts): one
 * failed call at most, not a store that is gone until somebody restarts the
 * server. The other small stores are held to the same in
 * worker/src/pg-kept.test.ts.
 */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { silentPostgres, type SilentPostgres } from "../../../worker/src/silent-postgres-fixture";
import { PgLikeStore } from "./like-store";
import { PgTourStore } from "./tour-store";

const noDriver = (() => { try { require.resolve("pg"); return false; } catch { return "pg is not installed here"; } })();
const T = "0x00000000000000000000000000000000000000a1" as const;

let pg: SilentPostgres;
afterEach(() => pg.close());

const stores: [string, (url: string) => () => Promise<unknown>][] = [
  ["likes", (url) => { const s = new PgLikeStore(url); return () => s.liked(T); }],
  ["the tour", (url) => { const s = new PgTourStore(url); return () => s.done(T); }],
];
describe("a restart of Postgres does not end these stores", { skip: noDriver }, () => {
  for (const [name, open] of stores) {
    it(name, async () => {
      pg = await silentPostgres();
      const read = open(pg.url);
      const first = await read();
      pg.drop();
      const deadline = Date.now() + 10_000;
      while (pg.open() > 0) { if (Date.now() > deadline) assert.fail("the connection is still open"); await sleep(5); }
      await sleep(50);
      assert.deepEqual(await read(), first);
      assert.equal(pg.greeted(), 2);
    });
  }
  it("a connection refused at the first call is not the answer for every later one", async () => {
    pg = await silentPostgres();
    let calls = 0;
    const s = new PgLikeStore(pg.url, async (url) => {
      if (++calls === 1) throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
      const { connectPgClient } = await import("../../../worker/src/pg-kept");
      return connectPgClient(url);
    });
    await assert.rejects(s.liked(T), /ECONNREFUSED/);
    assert.deepEqual(await s.liked(T), []);
  });
});
