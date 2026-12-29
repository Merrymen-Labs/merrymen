/** The connection with the lock on it is gone: the finder has to say so and begin again, whoever still waits for whom. */
import assert from "node:assert/strict";
import { it } from "node:test";
import type { Db } from "../db";
import { runFinder } from "./main";
import type { FinderPart } from "./parts";
import { Line } from "./rpc";

it("a question that waits for the next bundle does not keep a finder without its connection", async () => {
  const gone = async () => { throw new Error("Connection terminated unexpectedly"); };
  const db = { exec: async () => {}, prepare: () => ({ run: gone, get: gone, all: gone }), tx: gone } as unknown as Db;
  const writes: FinderPart = { name: "writes", everyMs: 10, pass: async (ctx) => { await ctx.write(async () => {}); } };
  const rides: FinderPart = { name: "rides", everyMs: 10, pass: async (ctx) => { await ctx.line.ride([["eth_blockNumber", []]]); } };
  const line = new Line([], 0, async () => { throw new Error("nobody is asked here"); });
  const ended = runFinder(db, [rides, writes], line, new AbortController().signal, { busyMs: 10, sayMs: 60_000 }).then(() => "stopped", (e: Error) => e.message);
  let late: ReturnType<typeof setTimeout> | undefined;
  const said = await Promise.race([ended, new Promise((r) => { late = setTimeout(r, 2_000, "still waiting"); })]);
  clearTimeout(late);
  for (const r of (line as unknown as { riders: { fail(e: Error): void }[] }).riders.splice(0)) r.fail(new Error("the test is over"));
  assert.equal(said, "Connection terminated unexpectedly");
  await assert.rejects(line.ride([["eth_blockNumber", []]]), /nothing is asked/);
});

it("one that is left alone for a minute is not waited for either", async () => {
  const line = new Line([{ url: "http://nobody.test", bundle: 60, span: 3000, far: true }], 0, async () => { throw new Error("no answer"); });
  await assert.rejects(line.bundle(line.pick(), [["eth_blockNumber", []]]));
  const from = Date.now(), now = line.now([["eth_blockNumber", []]]);
  setTimeout(() => line.close(), 20);
  await assert.rejects(now, /nothing is asked/);
  assert.ok(Date.now() - from < 2_000);
});
