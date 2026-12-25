/**
 * THE WEB SERVER HAS THIS FILE TWICE: once for its pages, once for the code
 * that runs at its start. Limits said by the one hold for the other.
 */
import assert from "node:assert/strict";
import { after, it } from "node:test";

type Seam = typeof import("./db");
const here: Seam = await import("./db.ts" as string);
const again: Seam = await import("./db.ts?the-other-layer" as string);
const driver = "pg";
const noDriver = await import(driver).then(() => false as const, () => "pg is not installed here");
const optionsOf = (db: unknown) => (db as { q: { options: { max: number; connectionTimeoutMillis: number; statement_timeout?: number } } }).q.options;

after(() => {
  here.setPgWaits({ connectMs: 15_000, statementMs: null, quietMs: null, max: null });
  here.resetPgPoolsForTest();
  again.resetPgPoolsForTest();
});

it("limits said to one copy hold for a pool the other copy opens", { skip: noDriver }, async () => {
  assert.notEqual(here.setPgWaits, again.setPgWaits, "two copies, or this test proves nothing");
  here.setPgWaits({ connectMs: 3_000, statementMs: 10_000, max: 7 });
  // Nothing is connected to: a pool opens its first connection with its first question.
  const { max, connectionTimeoutMillis, statement_timeout } = optionsOf(await again.makePgDb("postgres://nobody@127.0.0.1:1/none"));
  assert.deepEqual({ max, connectionTimeoutMillis, statement_timeout }, { max: 7, connectionTimeoutMillis: 3_000, statement_timeout: 10_000 });
});
