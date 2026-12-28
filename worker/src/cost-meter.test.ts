/**
 * WHAT AN AGENT COSTS US, DAY BY DAY — on a real sqlite book, with real requests
 * to a real server that answers as the hosts do.
 *
 * MERRYMEN_HOME is set before any store import runs getDb(); node's --test runs
 * each file in its own process, so the override never leaks.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { decide } from "./brain-client";
import { addSpend, costLines, CostMeter, DAY_SEC, dayOf, FleetCosts, meterPosition, type Spend, spends } from "./cost-meter";
import { wrapSqlite } from "./db";
import { askBrainDesk } from "./desk/brain-desk";
import { forTrading, llmAgentTurn, llmText, llmTextStream, llmToolCall, resolveLlm, type LlmCreds } from "./llm";
import { answerCost, MODEL_PRICES } from "./model-prices";
import { resolveTgGroupsModel } from "./telegram/tg-groups/model";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-cost-meter-"));
process.env.MERRYMEN_HOME = HOME;
delete process.env.DATABASE_URL;
const store = await import("./store");
const { homePaths } = await import("./home");

const NOON = Date.parse("2026-12-24T12:00:00Z") / 1000, DAY = "2026-12-24";
let raw: DatabaseSync, base = "";
let answer: (res: ServerResponse, asked: string) => void = (res) => res.end();
const server = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => answer(res, body));
});
before(async () => {
  await store.initStore();
  raw = new DatabaseSync(homePaths.db());
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  raw.close();
  store.closeStoreForTest();
  server.closeAllConnections();
  server.close();
  rmSync(HOME, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

const json = (res: ServerResponse, body: unknown) => {
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};
const rows = (id: string) => raw.prepare("SELECT * FROM cost_days WHERE agent_id = ? ORDER BY day, place").all(id) as Record<string, number | string>[];
const sums = (id: string, day = DAY) => {
  const r = rows(id).find((x) => x.day === day && x.place === "worker");
  return r && Object.fromEntries(Object.entries(r).filter(([k, v]) => v !== 0 && !["agent_id", "day", "place", "updated_at"].includes(k)));
};

describe("the price of an answer", () => {
  it("is the same in the worker as in the Brain", () => {
    const py = readFileSync(fileURLToPath(new URL("../../services/brain/brain/budget.py", import.meta.url)), "utf8");
    const list = /^PRICES: [^=]*= \{\n([\s\S]*?)^\}/m.exec(py)![1]!;
    const theirs = Object.fromEntries([...list.matchAll(/^ {4}"([^"]+)": \(([\d.]+), ([\d.]+)\),$/gm)].map((m) => [m[1], [Number(m[2]), Number(m[3])]]));
    assert.ok(Object.keys(theirs).length >= 7);
    assert.deepEqual(MODEL_PRICES, theirs);
  });

  it("is what the operator has set, for a model or for one host's, and unknown is not nothing", () => {
    const first = { provider: "groq", model: "openai/gpt-oss-120b" }, second = { ...first, provider: "second" };
    const cost = (host: { provider: string; model: string }, set?: string) => answerCost(host, 1000, 100, { MERRYMEN_MODEL_PRICES: set });
    assert.ok(Math.abs(cost(first)! - 401) < 1e-9, "a thousand tokens in and a hundred out: 0.04 cents");
    assert.equal(cost(second, "second:openai/gpt-oss-120b=0.04/0.2"), 60);
    assert.ok(Math.abs(cost(first, "second:openai/gpt-oss-120b=0.04/0.2")! - 401) < 1e-9, "the other host's own price stays");
    assert.equal(cost(first, "some, openai/gpt-oss-120b=1/2"), 1200);
    assert.ok(Math.abs(cost(first, "openai/gpt-oss-120b=cheap")! - 401) < 1e-9, "what is no price is left out");
    assert.equal(cost({ provider: "groq", model: "new/model" }), null);
    assert.equal(answerCost(first, undefined, 100, {}), null, "a host that does not say what it used");
  });
});

describe("one agent's day", () => {
  let now = NOON, n = 0, id = "";
  const meter = (position: "off" | "watch" | "on" = "watch", log: string[] = [], agent: () => string | null = () => id) =>
    new CostMeter({ position, book: store.costBook, agent, log: (l) => log.push(l), nowSec: () => now });
  beforeEach(() => { now = NOON; id = `0xagent${++n}`; });

  it("watches unless it is switched off", () => {
    assert.deepEqual([undefined, "", "Off", "on", "yes"].map((v) => meterPosition({ MERRYMEN_COST_METER: v })), ["watch", "watch", "off", "on", "watch"]);
  });

  it("adds what each answer cost, and keeps those apart whose price nobody knows", async () => {
    const m = meter();
    for (const s of [{ what: "looks", usd6: 4010.4 }, { what: "looks", usd6: 3000 }, { what: "asks", usd6: 500 }, { what: "talks", usd6: null }, { what: "talks", usd6: 20 }] as Spend[]) m.add(s);
    await m.settled();
    assert.deepEqual(sums(id), { looks: 2, looks_usd6: 7010, asks: 1, asks_usd6: 500, talks: 2, talks_usd6: 20, unpriced: 1 });
    now += DAY_SEC;
    m.add({ what: "looks", usd6: 1 });
    await m.settled();
    assert.deepEqual([sums(id)!.looks, sums(id, "2026-12-25")], [2, { looks: 1, looks_usd6: 1 }], "each on its own day");
  });

  it("switched off, writes nothing", async () => {
    const m = meter("off");
    m.add({ what: "looks", usd6: 1 });
    await m.countFees(() => assert.fail("nobody asks the price"));
    await m.settled();
    assert.deepEqual(rows(id), []);
  });

  it("keeps what it could not write for the next time, says it once, and stops nobody", async () => {
    const log: string[] = [], m = meter("watch", log);
    raw.exec("CREATE TRIGGER no_cost BEFORE INSERT ON cost_days BEGIN SELECT RAISE(ABORT, 'full'); END");
    m.add({ what: "looks", usd6: 5 });
    m.add({ what: "asks", usd6: 7 });
    await m.settled();
    raw.exec("DROP TRIGGER no_cost");
    assert.deepEqual([rows(id), log], [[], ["[cost] not written down: full"]]);
    m.add({ what: "looks", usd6: 6 });
    await m.settled();
    assert.deepEqual(sums(id), { looks: 2, looks_usd6: 11, asks: 1, asks_usd6: 7 });
  });

  it("what is asked before an account is armed goes to the first that is", async () => {
    let armed = false;
    const m = meter("watch", [], () => (armed ? id : null));
    m.add({ what: "talks", usd6: 9 });
    await m.settled();
    armed = true;
    await m.countFees(async () => null);
    await m.settled();
    assert.deepEqual(sums(id), { talks: 1, talks_usd6: 9 });
  });

  const trade = (op: string | null, at: number, sponsored: string | null, own: string | null = null) =>
    raw.prepare("INSERT INTO trades (agent_id, kind, target, amount_usdg, user_op_hash, status, sponsored_gas_wei, gas_wei, created_at) VALUES (?, 'swap', 'X', 1, ?, 'landed', ?, ?, ?)").run(id, op, sponsored, own, at);
  const FOUR_THOUSAND = async () => 4000n * 10n ** 8n;

  it("counts the network fees we paid, each operation once, at what ETH is worth", async () => {
    trade("0xAA", NOON - 3600, "10000000000000"); // 0.00001 ETH: 4 cents
    trade("0xaa", NOON - 3500, "10000000000000"); // the same operation, written down by a second hand
    trade("0xbb", NOON - 60, "5000000000000");
    trade("0xcc", NOON - 50, null, "90000000000000"); // the wallet paid this one itself
    trade("0xdd", NOON - DAY_SEC, "10000000000000"); // yesterday's
    const m = meter();
    await m.countFees(FOUR_THOUSAND);
    assert.deepEqual(sums(id), { fees: 2, fees_usd6: 60_000 });
    assert.deepEqual(sums(id, "2026-12-23"), { fees: 1, fees_usd6: 40_000 }, "and at its first count the day before, whose last ones came late");
    trade("0xee", NOON - 40, "5000000000000");
    now += 300;
    await m.countFees(() => assert.fail("not yet"));
    now += 300;
    await m.countFees(FOUR_THOUSAND);
    assert.deepEqual(sums(id), { fees: 3, fees_usd6: 80_000 }, "counted anew, not added to");
    m.add({ what: "looks", usd6: 4000 });
    await m.settled();
    assert.deepEqual(sums(id), { looks: 1, looks_usd6: 4000, fees: 3, fees_usd6: 80_000 }, "beside the rest of the day");
  });

  it("writes no fee without a price for ETH, and asks for none when there is no fee", async () => {
    await meter().countFees(() => assert.fail("nothing to reckon"));
    trade("0xaa", NOON - 10, "10000000000000");
    await meter().countFees(async () => null);
    assert.deepEqual(rows(id), []);
  });
});

describe("only what we pay for", () => {
  let said: Spend[] = [];
  const env = { ...process.env };
  beforeEach(() => {
    said = [];
    spends.listener = (s) => { said.push(s); };
    process.env.GROQ_API_KEY = "house-key";
  });
  afterEach(() => {
    spends.listener = null;
    for (const k of ["GROQ_API_KEY", "MERRYMEN_LLM_SECOND_URL", "MERRYMEN_LLM_SECOND_MODEL"]) if (env[k] === undefined) delete process.env[k]; else process.env[k] = env[k];
  });
  const on = (apiKey: string): LlmCreds => ({ ...resolveLlm({ groqApiKey: apiKey, groqModel: "openai/gpt-oss-120b" } as never)!, baseUrl: `${base}/v1` });
  const tool = { name: "t", description: "d", schema: { type: "object" } };
  const used = { prompt_tokens: 1000, completion_tokens: 100 };
  const text = (res: ServerResponse, content = "hello") => json(res, { choices: [{ finish_reason: "stop", message: { content } }], usage: used });
  const cents = () => said.map((s) => [s.what, s.usd6 === null ? null : Math.round(s.usd6)]);

  it("every way of asking on the house's key says what it cost, and what for", async () => {
    answer = (res, asked) => {
      if (!asked.includes('"stream":true')) return text(res);
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.end(`data: {"choices":[{"delta":{"content":"hi"},"finish_reason":"stop"}]}\n\ndata: {"choices":[],"x_groq":{"usage":${JSON.stringify(used)}}}\n\ndata: [DONE]\n\n`);
    };
    const creds = on("house-key");
    await llmText(creds, { system: "s", prompt: "q" });
    await llmTextStream(creds, { system: "s", prompt: "q" }, () => {});
    await llmAgentTurn(creds, { system: "s", messages: [{ role: "user", text: "q" }], tools: [tool] });
    await llmToolCall(forTrading(creds)!, { system: "s", messages: [{ role: "user", content: "q" }], tool });
    assert.deepEqual(cents(), [["talks", 401], ["talks", 401], ["talks", 401], ["asks", 401]]);
  });

  it("an answer that is of no use was paid for too; a refusal was not", async () => {
    answer = (res) => text(res, "");
    await assert.rejects(llmText(on("house-key"), { system: "s", prompt: "q" }), /empty reply/);
    assert.deepEqual(cents(), [["talks", 401]]);
    answer = (res) => { res.writeHead(422); res.end("{}"); };
    await assert.rejects(llmText(on("house-key"), { system: "s", prompt: "q" }));
    assert.equal(said.length, 1);
  });

  it("the host that stands in is reckoned at its own price", async () => {
    process.env.MERRYMEN_LLM_SECOND_URL = `${base}/second/v1`;
    process.env.MERRYMEN_LLM_SECOND_MODEL = "own/model";
    answer = (res, asked) => { if (asked.includes("own/model")) text(res); else { res.writeHead(402); res.end("{}"); } };
    await llmText({ ...on("house-key"), baseUrl: `${base}/refuses/v1` }, { system: "s", prompt: "q" });
    assert.deepEqual(cents(), [["talks", null]], "whose price nobody has set");
  });

  it("an owner's own key is their own bill", async () => {
    answer = (res) => text(res);
    await llmText(on("their-key"), { system: "s", prompt: "q" });
    await llmToolCall(forTrading(on("their-key"))!, { system: "s", messages: [{ role: "user", content: "q" }], tool });
    assert.deepEqual(said, []);
    assert.equal(forTrading(null), null);
  });

  it("the key that group lines are written with is one of ours", () => {
    const model = resolveTgGroupsModel({} as never, { MERRYMEN_TG_GROUPS_LLM_KEY: "groups-key" }, true);
    assert.deepEqual(model?.creds.bill, { what: "talks" });
  });

  it("a process that serves many names its own listener, and one that fails costs nobody the answer", async () => {
    answer = (res) => text(res);
    const heard: Spend[] = [], creds = on("house-key");
    await llmText({ ...creds, bill: { what: "talks", tell: (s) => { heard.push(s); } } }, { system: "s", prompt: "q" });
    assert.deepEqual([heard.length, said.length], [1, 0]);
    assert.equal(await llmText({ ...creds, bill: { what: "talks", tell: () => { throw new Error("away"); } } }, { system: "s", prompt: "q" }), "hello");
  });

  it("a look of the Brain is counted with what the Brain says it cost, a refused one too, and none for which no model was asked", async () => {
    const cfg = () => ({ url: base, token: "t" });
    const ask = () => decide(cfg(), {
      runId: "r", agentId: "a", triggerId: null, market: {},
      snapshot: { positions: [], quality: {}, pnl: {} } as never,
    } as never, { capabilities: { advertises: () => false, invalidate: () => {} } as never });
    const cost = (model_calls: number, usd: number) => ({ model_calls, tokens_in: 9000, tokens_out: 1500, usd });
    answer = (res) => json(res, { ok: true, decision: { action: "hold", thesis: "t", evidence: [], risks: [], invalidation: [], escalation_reasons: [], cost: cost(4, 0.00401) } });
    assert.equal((await ask()).ok, true);
    answer = (res) => json(res, { ok: false, refusal: { reason: "budget", detail: "", cost: cost(3, 0.002) } });
    assert.equal((await ask()).ok, false);
    answer = (res) => json(res, { ok: false, refusal: { reason: "budget", detail: "", cost: cost(2, 0) } });
    await ask();
    answer = (res) => json(res, { ok: false, refusal: { reason: "provider-unavailable", detail: "", cost: cost(0, 0) } });
    await ask();
    assert.deepEqual(cents(), [["looks", 4010], ["looks", 2000], ["looks", null]]);
    said = [];
    answer = (res) => json(res, { ok: true, analysis: {}, cost: cost(1, 0.0005) });
    await askBrainDesk({ url: base, token: "t", agentId: "a" } as never, { kind: "coin", subject: "x", question: "q", brief: "b", voice: "v" } as never);
    assert.deepEqual(cents(), [["talks", 500]], "a read for a group");
  });
});

describe("the fleet", () => {
  const memory = async () => {
    const db = new DatabaseSync(":memory:");
    db.exec((raw.prepare("SELECT sql FROM sqlite_master WHERE name = 'cost_days'").get() as { sql: string }).sql);
    return wrapSqlite(db as never);
  };
  const look = (usd6: number): Spend => ({ what: "looks", usd6 });

  it("carries each day up once, and again when it has changed", async () => {
    let now = NOON, writes = 0;
    const child = await memory(), shared = await memory();
    const counted = { prepare: (sql: string) => { if (sql.startsWith("INSERT")) writes++; return shared.prepare(sql); } };
    const fleet = new FleetCosts("watch", () => {}, () => now);
    const all = () => shared.prepare("SELECT day, place, looks, looks_usd6 FROM cost_days ORDER BY day, place").all();
    await addSpend(child, "0xa", "worker", look(4000), now - DAY_SEC);
    await addSpend(child, "0xa", "worker", look(4000), now);
    await fleet.carry("t", child, counted);
    await fleet.carry("t", child, counted);
    assert.equal(writes, 2);
    await addSpend(child, "0xa", "worker", look(3000), now);
    await addSpend(shared, "0xa", "web", { what: "talks", usd6: 100 }, now);
    await fleet.carry("t", child, counted);
    assert.equal(writes, 3);
    assert.deepEqual((await all()).map((r) => Object.values(r as object)), [["2026-12-23", "worker", 1, 4000], [DAY, "web", 0, 0], [DAY, "worker", 2, 7000]]);
  });

  it("a book that was begun anew on the way does not make the day smaller", async () => {
    const child = await memory(), anew = await memory(), shared = await memory();
    for (const usd6 of [4000, 4000, 4000]) await addSpend(child, "0xa", "worker", look(usd6), NOON);
    await new FleetCosts("watch", () => {}, () => NOON).carry("t", child, shared);
    await addSpend(anew, "0xa", "worker", look(9000), NOON + 60);
    await addSpend(anew, "0xa", "worker", { what: "talks", usd6: 50 }, NOON + 60);
    await new FleetCosts("watch", () => {}, () => NOON + 60).carry("t", anew, shared);
    const r = (await shared.prepare("SELECT looks, looks_usd6, talks, talks_usd6 FROM cost_days").get()) as object;
    assert.deepEqual(Object.values(r), [3, 12_000, 1, 50]);
  });

  it("a worker from before the table, or one switched off, is passed over", async () => {
    const shared = await memory(), old = wrapSqlite(new DatabaseSync(":memory:") as never);
    await new FleetCosts("watch", () => {}, () => NOON).carry("t", old, shared);
    await new FleetCosts("off", () => assert.fail("says nothing"), () => NOON).carry("t", { prepare: () => assert.fail("reads nothing") }, shared);
    await new FleetCosts("off", () => assert.fail("says nothing"), () => NOON).sayYesterday({ prepare: () => assert.fail("reads nothing") });
  });

  it("says a day once, when it has ended and the last fees of it are counted: all agents, then each, the dearest first", async () => {
    const shared = await memory(), lines: string[] = [];
    let now = NOON;
    await addSpend(shared, "0xaaaaaaaaaaaa", "worker", look(4000), NOON - 10 * DAY_SEC);
    await addSpend(shared, "0xaaaaaaaaaaaa", "worker", look(4000), NOON);
    await addSpend(shared, "0xbbbbbbbbbbbb", "worker", look(8000), NOON);
    await addSpend(shared, "0xbbbbbbbbbbbb", "web", { what: "talks", usd6: null }, NOON);
    await shared.prepare("UPDATE cost_days SET fees = 2, fees_usd6 = 1500000 WHERE agent_id = '0xbbbbbbbbbbbb' AND place = 'worker'").run();
    const fleet = new FleetCosts("watch", (l) => lines.push(l), () => now);
    now = Date.parse("2026-12-25T00:10:00Z") / 1000;
    await fleet.sayYesterday(shared);
    assert.deepEqual(lines, []);
    now += 600;
    await fleet.sayYesterday(shared);
    await fleet.sayYesterday(shared);
    assert.deepEqual(lines, [
      "cost| 2026-12-24 2 agents: thinking $0.012 (2 looks, 0 questions), messages $0.000 (1), network fees $1.50 (2), together $1.51; 1 answers without a price are not in it; the last 30 days $1.52",
      "cost| 2026-12-24 0xbbbbbbbb…: thinking $0.008 (1 looks, 0 questions), messages $0.000 (1), network fees $1.50 (2), together $1.51; 1 answers without a price are not in it; its last 30 days $1.51",
      "cost| 2026-12-24 0xaaaaaaaa…: thinking $0.004 (1 looks, 0 questions), messages $0.000 (0), network fees $0.000 (0), together $0.004; its last 30 days $0.008",
    ]);
    assert.deepEqual(await costLines(shared, "2026-11-01"), [], "nothing to say of a day nobody cost anything");
    assert.equal(dayOf(NOON), DAY);
  });
});

describe("where it is wired", () => {
  const code = (file: string) => readFileSync(fileURLToPath(new URL(file, import.meta.url)), "utf8");
  it("the worker listens before anything is asked, and counts its fees behind the tick, which does not wait", () => {
    const src = code("./index.ts");
    assert.match(src, /spends\.listener = \(s\) => costs\.add\(s\);/);
    assert.match(src, /reportRpc\(\);\n {4}void costs\.countFees\(async \(\) => \(await ethPrice8\(\)\)\.price8\);/);
  });
  it("the supervisor carries the days up beside the ledger, and says them", () => {
    const src = code("./orchestrator.ts");
    assert.match(src, /await mirrorRunningLedger\(tenant, handle\.db, shared\);\n\s*confirmed = true;\n\s*const told = .*\n\s*await fleetCosts\.carry\(tenant, handle\.db, shared\);/);
    assert.match(src, /await fleetCosts\.sayYesterday\(shared\);/);
    assert.equal(src.split("await fleetCosts.carry(tenant, handle.db, shared);").length - 1, 2, "on the round, and with the last copy before a home goes");
  });
});
