/** Handing in a payment, through the real handler: the route is not there without a price in force, and it asks for a sign-in and a transaction before it asks the chain. What is counted, and for whom, is worker/src/plan/ledger.test.ts. */
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { mintSession, SESSION_COOKIE } from "@/lib/auth";

const NAMES = ["MERRYMEN_HOSTED", "DATABASE_URL", "MERRYMEN_PLAN", "MERRYMEN_PLAN_ADDRESS", "MERRYMEN_PLAN_SINCE", "MERRYMEN_SESSION_SECRET", "MERRYMEN_RPC_MAINNET"];
const saved = Object.fromEntries(NAMES.map((k) => [k, process.env[k]]));
const asked: string[] = [], real = globalThis.fetch;
process.env.MERRYMEN_RPC_MAINNET = "http://127.0.0.1:9/none";
process.env.MERRYMEN_SESSION_SECRET = "a".repeat(64);
let POST: (req: Request) => Promise<Response>;
const TX = "0x" + "1".repeat(64), WHO = ("0x" + "aa".repeat(20)) as `0x${string}`;
const post = (body: unknown, cookie?: string) => POST(new Request("https://app.merrymen.dev/api/plan", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: cookie ? { cookie } : {} }));
const on = () => Object.assign(process.env, { MERRYMEN_HOSTED: "1", DATABASE_URL: "postgres://nobody@127.0.0.1:1/none", MERRYMEN_PLAN: "on", MERRYMEN_PLAN_ADDRESS: "0x1111111111111111111111111111111111111111", MERRYMEN_PLAN_SINCE: "2027-02-01" });
const signedIn = () => `${SESSION_COOKIE}=${encodeURIComponent(mintSession(WHO))}`;

describe("POST /api/plan", () => {
  before(async () => { ({ POST } = await import("./route")); });
  beforeEach(() => {
    for (const k of NAMES.slice(0, 5)) delete process.env[k]; asked.length = 0;
    globalThis.fetch = (async (_u: unknown, init?: { body?: string }) => {
      const one = (r: { id: number; method: string }) => { asked.push(r.method); return { jsonrpc: "2.0", id: r.id, result: null }; }, b = JSON.parse(init?.body ?? "null");
      return new Response(JSON.stringify(Array.isArray(b) ? b.map(one) : one(b)), { headers: { "content-type": "application/json" } });
    }) as typeof fetch;
  });
  after(() => { globalThis.fetch = real; for (const k of NAMES) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });

  it("is not there while no price is in force, and asks nobody", async () => {
    for (const env of [{}, { MERRYMEN_PLAN: "watch" }, { MERRYMEN_PLAN: "off" }, { MERRYMEN_HOSTED: undefined }]) {
      if (Object.keys(env).length) on();
      for (const [k, v] of Object.entries(env)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
      const r = await post({ tx: TX }, signedIn());
      assert.deepEqual([r.status, await r.text()], [404, ""], JSON.stringify(env));
    }
    assert.deepEqual(asked, []);
  });
  it("asks for a sign-in, and for a transaction, before it asks the chain", async () => {
    on();
    assert.equal((await post({ tx: TX })).status, 401);
    for (const body of ["{", {}, { tx: 5 }, { tx: "0x12" }, { tx: TX, more: "x".repeat(900) }]) assert.equal((await post(body, signedIn())).status, 400);
    assert.deepEqual(asked, []);
  });
  it("one the chain does not know yet is not counted, and is said as that", async () => {
    on();
    const r = await post({ tx: TX }, signedIn());
    assert.deepEqual([r.status, await r.json()], [200, { counted: false, seen: "unseen" }]);
    assert.deepEqual(asked, ["eth_getTransactionReceipt"]);
  });
});
