/** What is asked for ahead is asked for once, and nobody ever reads an old answer because of it. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ahead, answer } from "./ahead";

const body = (r: Response) => r.text(), was = globalThis.fetch;
async function counted(run: (sent: string[]) => Promise<void>, reply: (n: number) => Promise<Response>) { const sent: string[] = []; globalThis.fetch = ((u: string) => { sent.push(u); return reply(sent.length); }) as typeof fetch; try { await run(sent); } finally { globalThis.fetch = was; } }

test("whoever needs it takes what has come, and the next read asks anew", () => counted(async (sent) => {
  void ahead("/a"); void ahead("/a"); assert.equal(sent.length, 1); assert.equal(await body(await answer("/a")), "1"); assert.equal(sent.length, 1); assert.equal(await body(await answer("/a")), "2"); assert.equal(sent.length, 2);
}, async (n) => new Response(String(n))));

test("one that never came is asked for again", () => counted(async (sent) => { void ahead("/b"); await new Promise((ok) => setTimeout(ok, 5)); assert.equal(await body(await answer("/b")), "2"); assert.equal(sent.length, 2); }, async (n) => { if (n === 1) throw new Error("the line was gone"); return new Response(String(n)); }));

test("somebody may look into it before it is taken", () => counted(async () => { const early = await body((await ahead("/c")).clone()); assert.equal(early, "1"); assert.equal(await body(await answer("/c")), "1"); }, async (n) => new Response(String(n))));

test("one that nobody took for a while is no longer today's", () => counted(async (sent) => {
  const now = Date.now; void ahead("/d"); try { Date.now = () => now() + 60_000; assert.equal(await body(await answer("/d")), "2"); assert.equal(sent.length, 2); } finally { Date.now = now; }
}, async (n) => new Response(String(n))));
