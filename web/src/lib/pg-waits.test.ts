/** The web server's limits on Postgres are said when it starts, and never while it is built. */
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { setPgWaits, type PgWaits } from "../../../worker/src/db";
import { register } from "@/instrumentation";
import { WEB_PG_WAITS } from "./pg-waits";

const said = () => ({ ...((globalThis as Record<symbol, unknown>)[Symbol.for("merrymen.postgres-waits")] as PgWaits) });
const none: PgWaits = { connectMs: 15_000, statementMs: null, quietMs: null, max: null };
const saved = ["NEXT_RUNTIME", "NEXT_PHASE", "MERRYMEN_SOLANA"].map((name) => [name, process.env[name]] as const);
after(() => {
  setPgWaits(none);
  for (const [name, value] of saved) if (value === undefined) delete process.env[name]; else process.env[name] = value;
});

test("a server that starts sets them before it serves anybody; a build does not", async () => {
  delete process.env.MERRYMEN_SOLANA;
  setPgWaits(none);
  process.env.NEXT_RUNTIME = "nodejs";
  process.env.NEXT_PHASE = "phase-production-build";
  await register();
  assert.deepEqual(said(), none);
  process.env.NEXT_PHASE = "phase-production-server";
  await register();
  assert.deepEqual(said(), WEB_PG_WAITS);
});

test("a page's own limit ends first, and the server is asked to stop before the client gives up", () => {
  // within.ts lets a page wait a second and a half for a part. What is behind it may take longer, but not for ever.
  assert.ok(WEB_PG_WAITS.connectMs <= 5_000);
  assert.ok(WEB_PG_WAITS.statementMs !== null && WEB_PG_WAITS.statementMs <= 15_000);
  assert.ok(WEB_PG_WAITS.max !== null && WEB_PG_WAITS.max >= 15 && WEB_PG_WAITS.max <= 30, "the agents' service needs connections too");
});
