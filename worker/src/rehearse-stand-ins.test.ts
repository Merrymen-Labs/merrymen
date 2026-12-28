/** What stands in for the world in a rehearsal of buys (worker/rehearse). No internet here: the chain is a function. */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { numberToHex, type Hex } from "viem";
import { generatePrivateKey } from "viem/accounts";
import { Bundler } from "../rehearse/bundler";
import { openDoor } from "../rehearse/door";
import { listen, readBody, Source } from "../rehearse/source";

type Ask = { id: number; method: string; params: unknown[] };
const folder = mkdtempSync(path.join(tmpdir(), "merrymen-rehearsal-test-")), COIN = `0x${"c0".repeat(20)}`;
const answering = (one: (a: Ask) => object) => (async (_: unknown, init: RequestInit) =>
  new Response(JSON.stringify((JSON.parse(String(init.body)) as Ask[]).map((a) => ({ id: a.id, ...one(a) }))))) as typeof fetch;
const words = (n: number) => `0x${"1".padStart(64, "0").repeat(n)}`;
const ending: (() => void)[] = [() => rmSync(folder, { recursive: true, force: true })];
after(() => { for (const f of ending) f(); });

/** A chain on this computer that answers by method. */
async function chain(answers: Record<string, unknown>): Promise<string> {
  const server = createServer(async (req, res) => {
    const q = JSON.parse(await readBody(req)) as Ask;
    res.end(JSON.stringify({ jsonrpc: "2.0", id: q.id, result: answers[q.method] ?? null }));
  });
  ending.push(() => { server.closeAllConnections(); server.close(); });
  return listen(server);
}
const say = async (url: string, method: string, params: unknown[] = []) =>
  fetch(url, { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then(async (r) => ({ status: r.status, ...((await r.json().catch(() => ({}))) as { result?: unknown; error?: { message: string } }) }));

test("one answer for many slots is taken apart once, not once for every slot", async () => {
  const source = new Source(path.join(folder, "slots"), answering((a) => ({ result: a.method === "eth_call" ? words(((a.params[0] as { data: string }).data.length - 2) / 64) : "0x1237" })));
  let looks = 0;
  const watched = Object.defineProperty([COIN, "0x1", "0x10"], 0, { get: () => { looks++; return COIN; } });
  void source.ask("eth_chainId"); // the line is busy, so the rest goes as one trip
  const all = await Promise.all([watched, ...Array.from({ length: 400 }, (_, i) => [COIN, numberToHex(i + 100_000), "0x10"])].map((p) => source.ask("eth_getStorageAt", p, true)));
  assert.equal(all.length, 401);
  assert.ok(all.every((a) => BigInt(a.result as Hex) === 1n));
  assert.ok(looks < 50, `looked at one question ${looks} times`);
});

test("a block the source has forgotten is asked for once, and from then on the newest one", async () => {
  const tags: unknown[] = [];
  const source = new Source(path.join(folder, "blocks"), answering((a) => {
    tags.push(a.params[1]);
    return a.params[1] === "latest" ? { result: "0x6001" } : { error: { code: -32000, message: "missing trie node" } };
  }));
  for (const c of ["a", "b", "c"]) assert.equal((await source.ask("eth_getCode", [c, "0x10"])).result, "0x6001");
  assert.deepEqual(tags, ["0x10", "latest", "latest", "latest"]);
  assert.equal(source.count.later, 3);
});

test("a source that stays silent is said before anybody gets an answer, and its silence is counted", async () => {
  const source = new Source(path.join(folder, "silence"), (async () => new Response("", { status: 429 })) as typeof fetch, 500), order: string[] = [];
  source.onSilent = () => order.push("silent");
  const { error } = await source.ask("eth_chainId").finally(() => order.push("answered"));
  assert.match(error!.message, /does not answer/);
  assert.deepEqual(order, ["silent", "answered"]);
  assert.ok(source.quiet() >= 500);
});

test("the worker hears the network's fee and not the gwei the copy adds to it", async () => {
  const door = await openDoor(await chain({ eth_gasPrice: "0x3ca5cd40", eth_maxPriorityFeePerGas: "0x3b9aca00", eth_getBlockByNumber: { number: "0x1", baseFeePerGas: "0x132b5a0", timestamp: "0x1", transactions: [] } }));
  ending.push(() => { door.server.closeAllConnections(); door.server.close(); });
  assert.equal((await say(door.url, "eth_gasPrice")).result, "0x132b5a0");
  assert.equal((await say(door.url, "eth_maxPriorityFeePerGas")).result, "0x0");
});

test("an operation handed over again after it was taken is counted, whether it is answered with 429 or refused", async () => {
  const bundler = new Bundler(await chain({}), generatePrivateKey()), op = { nonce: "0x7" };
  await bundler.start();
  ending.push(() => bundler.stop());
  assert.ok((await say(bundler.url, "eth_sendUserOperation", [op])).error, "this chain lets nothing through");
  assert.equal(bundler.again(), 0, "the first was refused, so a second one is no repetition");
  bundler.handed[0]!.taken = true;
  assert.ok((await say(bundler.url, "eth_sendUserOperation", [op])).error);
  bundler.mood = "too-many";
  assert.equal((await say(bundler.url, "eth_sendUserOperation", [op])).status, 429);
  assert.equal((await say(bundler.url, "eth_sendUserOperation", [{ nonce: "0x8" }])).status, 429);
  assert.equal(bundler.again(), 2);
});

test("no way to connect leads out of a rehearsal", async () => {
  // 192.0.2.1 is kept for examples and is nobody's: were the fence open, nothing would answer there.
  const tried = `import net from "node:net"; import { Worker } from "node:worker_threads";
    const go = (...to) => new Promise((r) => { const s = new net.Socket(); s.once("connect", () => r("out")).once("error", (e) => r(e.message)); setTimeout(() => r("out"), 1500); s.connect(...to); });
    const said = [await go(443, "192.0.2.1"), await go("443", "192.0.2.1"), await go({ port: 443, host: "192.0.2.1" }), await fetch("https://192.0.2.1").then(() => "out", (e) => e.message)];
    try { new Worker("", { eval: true }); said.push("out"); } catch (e) { said.push(e.message); }
    const here = net.createServer().listen(0, "127.0.0.1", async () => { said.push(await new Promise((r) => { const s = new net.Socket(); s.once("connect", () => r("here")).once("error", (e) => r(e.message)); s.connect(here.address().port, "127.0.0.1"); })); console.log(JSON.stringify(said)); process.exit(); });`;
  const out = await new Promise<string>((done, no) => execFile(process.execPath, ["--import", path.join(import.meta.dirname, "../rehearse/fence.mjs"), "--input-type=module", "-e", tried], { env: { PATH: process.env.PATH } }, (e, text) => (e ? no(e) : done(text))));
  const said = JSON.parse(out.trim().split("\n").at(-1)!) as string[];
  assert.equal(said.length, 6);
  for (const s of said.slice(0, 5)) assert.match(s, /outside the rehearsal/);
  assert.equal(said[5], "here");
});
