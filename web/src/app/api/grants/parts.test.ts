/**
 * THE PARTS OF AN OWNER'S STATUS ARE ASKED SIDE BY SIDE, EACH WITH ITS OWN
 * LIMIT, asked of the real GET: a real session, the file-backed stores, the
 * real tables, and a chain that does what a test tells it to.
 *
 * Home can say nothing before this answer is there. It used to ask for one
 * part after the other and to wait for each without a limit, so a chain that
 * did not answer kept an owner in front of an empty page although our own
 * ledger knew the rest.
 */
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { after, before, beforeEach, mock, test } from "node:test";
import { encodeAbiParameters, encodeFunctionResult, multicall3Abi } from "viem";
import { ACCOUNT_A, grantOf, insertAgent, openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { getGrantStore } from "../../../../../worker/src/grant-store";
import { postgresAnswered } from "../../../../../worker/src/pg-heard";

type Call = { id: number; method: string };
let it: TestInstall;
let GET: (req: Request) => Promise<Response>;
/** What the chain does with a request: answer, refuse, or never come back. */
let chain: "answers" | "refuses" | "hangs" | "half" = "answers";
let usdg = 5_000_000n;
let asked = 0;

const word = (n: bigint) => encodeAbiParameters([{ type: "uint256" }], [n]);
function answer(call: Call): unknown {
  if (call.method === "eth_getBalance") return { jsonrpc: "2.0", id: call.id, result: "0x2386f26fc10000" }; // 0.01
  return {
    jsonrpc: "2.0", id: call.id,
    result: encodeFunctionResult({
      abi: multicall3Abi, functionName: "aggregate3",
      result: [{ success: true, returnData: word(usdg) }, { success: chain !== "half", returnData: chain === "half" ? "0x" : word(0n) }],
    }),
  };
}

before(async () => {
  mock.method(globalThis, "fetch", async (_url: unknown, init?: RequestInit) => {
    asked += 1;
    if (chain === "hangs") return new Promise<Response>(() => {});
    if (chain === "refuses") return new Response("no", { status: 429 });
    const calls = JSON.parse(String(init?.body)) as Call | Call[];
    return Response.json(Array.isArray(calls) ? calls.map(answer) : answer(calls));
  });
  it = await openTestInstall();
  // Only now: this route settles where its files are when it is loaded.
  ({ GET } = await import("./route"));
  insertAgent(it.ledger, ACCOUNT_A, {
    beat_at: Math.floor(Date.now() / 1000), sponsor_gas: 1,
    energy: JSON.stringify({ v: 1, gated: true, mode: "enforce", level: "full", agentTokens: null, holderTokens: null, needTokens: 100_000,
      day: "2026-09-27", resetsAt: 1_790_553_600, reviews: null, entries: { used: 0, allowed: 2 }, spent: false, buy: "resign", estimateUsdg: null, at: 1 }),
  });
});
after(() => {
  it.close();
  mock.restoreAll();
});
beforeEach((t) => {
  it.hosted(true);
  chain = "answers";
  usdg = 5_000_000n;
  // The server's clock in this test's hand, so that how busy the machine is does not decide what is "a few seconds".
  clock = (t as { mock: typeof mock }).mock.timers;
  clock.enable({ apis: ["Date"], now: (start += 60_000) });
});
/** Every test begins a minute after the one before it, and on a whole second, since ages are told in whole ones. */
let start = Math.floor(Date.now() / 1_000) * 1_000, clock: typeof mock.timers;

type Body = Record<string, unknown> & { balances?: { ethWei: string | null; cashUsdg: string | null; vaultUsdg: string | null } };
async function ask(as: `0x${string}` | null = OWNER_A): Promise<{ status: number; ms: number; body: Body; headers: Headers }> {
  const began = performance.now();
  const res = await GET(it.request("/api/grants", as));
  return { status: res.status, ms: performance.now() - began, body: (await res.json()) as Body, headers: res.headers };
}
const at = () => Math.floor(Date.now() / 1000);
/** Past the couple of seconds in which one reading answers for the next question too. */
const later = () => clock.tick(2_100);
/** Two seconds, as `within` has it, with room for a busy machine. The chain client's own limit, which an owner used to wait for, is ten. */
const SOON = 7_000;

test("ten questions at once are one reading of the chain, and the answer says when it was made", async () => {
  asked = 0;
  const all = await Promise.all(Array.from({ length: 10 }, () => ask()));
  assert.equal(asked, 1, "one request, however many pages ask");
  for (const one of all) {
    assert.equal(one.status, 200);
    assert.deepEqual(one.body.balances, { ethWei: "10000000000000000", cashUsdg: "5000000", vaultUsdg: "0" });
    assert.equal(one.body.balancesAt, at(), "read now");
    assert.equal(one.headers.get("cache-control"), "private, no-store");
  }
});

test("a chain that refuses leaves the last good balances standing for a few seconds, with their time, and never a zero", async () => {
  const good = await ask();
  later();
  chain = "refuses";
  const held = await ask();
  assert.equal(held.status, 200);
  assert.equal(held.body.balances?.cashUsdg, "5000000");
  assert.equal(held.body.balancesAt, good.body.balancesAt, "it says how old it is");
  assert.equal(at() - Number(held.body.balancesAt), 2);
  assert.equal(held.body.gasSponsored, true, "and our own ledger's part is there");
});

test("one of three that did not come back is one unknown and two facts, and is not kept", async () => {
  usdg = 7_000_000n;
  chain = "half";
  // Another agent than above: nothing good is kept for it.
  const { body } = await ask(OWNER_B);
  assert.deepEqual(body.balances, { ethWei: "10000000000000000", cashUsdg: "7000000", vaultUsdg: null });
  assert.equal(body.balancesAt, null, "it is no whole reading, so it has no time");
  chain = "answers";
  assert.equal((await ask(OWNER_B)).body.balances?.vaultUsdg, "0", "the next question is asked of the chain again");
});

test("a chain that never answers holds nobody: the rest is there all the same, and its part is not a zero", async () => {
  // An owner nobody has asked for yet, so that no good reading is kept.
  await getGrantStore("spot").put(OWNER_NONE, grantOf("0x00000000000000000000000000000000000000c3"));
  chain = "hangs";
  const { status, ms, body } = await ask(OWNER_NONE);
  assert.equal(status, 200);
  assert.ok(ms < SOON, `an owner waited ${Math.round(ms)} ms`);
  assert.equal(body.exists, true);
  assert.deepEqual(body.balances, { ethWei: null, cashUsdg: null, vaultUsdg: null });
  assert.equal(body.balancesAt, null);
  assert.ok("spentUsdg" in body && "heartbeatUnread" in body === false, "what the ledger knows is there");
});

test("when nobody can say whether there is an agent, the answer is that, in time, and never that there is none", async () => {
  for (const fails of [async () => { throw new Error("connect ECONNREFUSED 10.0.0.1:5432"); }, () => new Promise<never>(() => {})]) {
    const store = mock.method(getGrantStore("spot"), "get", fails);
    try {
      const { status, ms, body, headers } = await ask();
      assert.equal(status, 503);
      assert.ok(ms < SOON, `an owner waited ${Math.round(ms)} ms`);
      assert.equal(body.code, "agent-unread");
      assert.equal(body.ownerFacing, true);
      assert.equal(body.exists, undefined);
      assert.doesNotMatch(JSON.stringify(body), /10\.0\.0\.1|ECONNREFUSED/, "nothing of our own machinery is said");
      assert.equal(headers.get("retry-after"), "5");
      assert.equal(headers.get("cache-control"), "private, no-store");
    } finally {
      store.mock.restore();
    }
  }
});

test("a database that is busy with others is waited for: nobody is told that their agent could not be read because many came at once", async () => {
  const store = getGrantStore("spot"), real = store.get.bind(store);
  const slow = mock.method(store, "get", async (who: `0x${string}`) => { await new Promise((done) => setTimeout(done, 2_600)); return real(who); });
  const others = setInterval(postgresAnswered, 20);
  try {
    const { status, body } = await ask();
    assert.equal(status, 200);
    assert.deepEqual([body.exists, body.balances], [true, { ethWei: "10000000000000000", cashUsdg: "5000000", vaultUsdg: "0" }], "and the chain still has its own two seconds");
  } finally {
    clearInterval(others);
    slow.mock.restore();
  }
});

test("the agent's own report on its energy reaches an owner on both kinds of server", async () => {
  // Self-hosted there is a heartbeat file, and the ledger is not asked for the
  // heartbeat then. The energy is on the ledger alone and is asked for all the same.
  writeFileSync(path.join(it.home, "heartbeat.json"), JSON.stringify({ at: at(), mode: "paper", sponsorGas: false }));
  const hosted = await ask();
  assert.equal(hosted.body.mode, "live");
  assert.equal((hosted.body.energy as { level?: string } | null)?.level, "full");
  it.hosted(false);
  const own = await ask(null);
  assert.equal(own.body.mode, "paper", "the file on this machine");
  assert.equal(own.body.gasSponsored, false);
  assert.equal((own.body.energy as { level?: string } | null)?.level, "full");
});

test("whether money home is paid for is this service's own to say, and only with a policy of its own", async () => {
  const set = (on: boolean) => { for (const [k, v] of [["MERRYMEN_BUNDLER_API_KEY", "k"], ["MERRYMEN_WITHDRAW_SPONSOR_POLICY_ID", "sp_test"]] as const) if (on) process.env[k] = v; else delete process.env[k]; };
  const had = process.env.MERRYMEN_BUNDLER_API_KEY;
  try {
    it.hosted(true); assert.equal("withdrawalPaid" in (await ask()).body, false);
    set(true); assert.equal((await ask()).body.withdrawalPaid, true);
    it.hosted(false); assert.equal("withdrawalPaid" in (await ask(null)).body, false);
  } finally { set(false); if (had !== undefined) process.env.MERRYMEN_BUNDLER_API_KEY = had; }
});
