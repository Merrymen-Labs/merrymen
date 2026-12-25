/**
 * THE DAY THE HOUSE'S MODEL HOST REFUSES: it is left alone, somebody else
 * answers if there is somebody, and an owner's own key is never part of it.
 */
import assert from "node:assert/strict";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";
import { outside } from "./fleet-wrong";
import { llmAgentTurn, llmText, llmTextStream, llmToolCall, resolveLlm, type LlmCreds } from "./llm";
import { describeLlmFailure } from "./llm-failure";
import { FIRST_WAITS_MS, ModelHosts, onTheHouse, REFUSED_REST_MS, secondHost, SILENT_REST_MS } from "./model-hosts";
import type { ResolvedConfig } from "./settings";

const said = () => { const r = outside.report(); return [r.wrong.find((w) => w.what === "model")?.why ?? "well", r.uses.model]; };
const HOLD = "groq 400 — organization_delinquent: Organization has been restricted because of overdue payment(s).";
const creds = (over: Partial<LlmCreds> = {}): LlmCreds => ({ provider: "groq", transport: "openai", baseUrl: "https://first.invalid/v1", apiKey: "house", model: "m", vision: false, ...over });
const second = creds({ provider: "second", baseUrl: "https://second.invalid/v1", apiKey: "other" });
const housed = creds({ house: { second } }), alone = creds({ house: { second: null } });

/** The hosts with a clock of their own; `does` says what a host does when it is asked. */
function hosts() {
  let now = 1_000_000;
  const asked: string[] = [], waits: number[] = [], lines: string[] = [];
  const does: Record<string, () => Promise<string>> = { groq: async () => "from the first", second: async () => "from the second" };
  const h = new ModelHosts(() => now, (l) => lines.push(l));
  return {
    asked, waits, lines, does,
    later: (ms: number) => { now += ms; },
    ask: (c: LlmCreds, own?: AbortSignal, begun?: () => boolean) => h.ask(c, async (host, ms) => { asked.push(host.provider); waits.push(ms); return does[host.provider]!(); }, own, begun),
  };
}
const says = (message: string) => async () => { throw new Error(message); };

describe("a host that refused is left alone, and another one answers meanwhile", () => {
  beforeEach(() => { outside.well("model"); });

  it("an unpaid bill: the second host answers this question and the next ones, the first is asked again after ten minutes and is the first again", async () => {
    const h = hosts();
    h.does.groq = says(HOLD);
    for (let i = 0; i < 5; i++) assert.equal(await h.ask(housed), "from the second");
    assert.deepEqual(h.asked, ["groq", "second", "second", "second", "second", "second"], "one refusal is asked for, not five");
    assert.deepEqual(said(), ["on-reserve", "second"]);
    assert.ok(h.waits[0]! <= FIRST_WAITS_MS, "with somebody standing by, the first is not waited for a whole minute");
    h.later(REFUSED_REST_MS + 1);
    h.does.groq = async () => "paid";
    assert.equal(await h.ask(housed), "paid");
    assert.deepEqual(said(), ["well", "first"]);
    assert.ok(h.lines.every((l) => !l.includes("overdue") && !l.includes("house")), "neither the message nor a key is in the log");
  });

  it("without a second host the owner hears the same reason, at once and without asking again", async () => {
    const h = hosts();
    h.does.groq = says(HOLD);
    for (let i = 0; i < 4; i++) await assert.rejects(h.ask(alone), (e: Error) => describeLlmFailure(e.message).kind === "billing" && e.message === HOLD);
    assert.equal(h.asked.length, 1);
    assert.deepEqual(said(), ["billing", "none"]);
  });

  it("a host that answers nothing is tried twice, then left alone for a minute, then for two", async () => {
    const h = hosts();
    h.does.groq = says("groq timed out: no answer within 60 seconds");
    const tries = async () => { h.asked.length = 0; await assert.rejects(h.ask(alone)); await assert.rejects(h.ask(alone)); return h.asked.length; };
    assert.equal(await tries(), 2);
    assert.equal(await tries(), 0);
    h.later(SILENT_REST_MS + 1);
    assert.equal(await tries(), 1);
    h.later(SILENT_REST_MS + 1);
    assert.equal(await tries(), 0, "two minutes now");
    h.later(SILENT_REST_MS);
    h.does.groq = async () => "back";
    assert.equal(await h.ask(alone), "back");
    h.does.groq = says("groq 503 — upstream");
    assert.equal(await tries(), 2, "and one failure after an answer is one failure");
    assert.deepEqual(said(), ["unreachable", "none"]);
  });

  it("a rate limit passes by itself: alone, the host is asked as before; with another one, that one answers for half a minute", async () => {
    const h = hosts();
    h.does.groq = says("groq 429 — rate_limit_exceeded: try again in 4s");
    await assert.rejects(h.ask(alone)); await assert.rejects(h.ask(alone));
    assert.equal(h.asked.length, 2);
    assert.deepEqual(said(), ["limit", "none"]);
    h.asked.length = 0;
    await h.ask(housed); await h.ask(housed);
    assert.deepEqual(h.asked, ["groq", "second", "second"]);
  });

  it("a refusal of the question, not of us, goes to nobody else and rests nobody", async () => {
    const h = hosts();
    h.does.groq = says("groq 400 — context_length_exceeded: too long");
    await assert.rejects(h.ask(housed)); await assert.rejects(h.ask(housed));
    assert.deepEqual(h.asked, ["groq", "groq"]);
    assert.equal(said()[0], "well");
  });

  it("when both refuse, the first one's reason is said: it is the one that somebody can mend", async () => {
    const h = hosts();
    h.does.groq = says(HOLD); h.does.second = says("second 401 — invalid_api_key: no");
    await assert.rejects(h.ask(housed), { message: HOLD });
    assert.deepEqual(said(), ["billing", "none"]);
  });

  it("a caller whose own patience has ended says nothing of the host, and nobody else is asked", async () => {
    const h = hosts();
    h.does.groq = says("groq timed out: no answer within 60 seconds");
    for (let i = 0; i < 3; i++) await assert.rejects(h.ask(housed, AbortSignal.abort()));
    assert.deepEqual(h.asked, ["groq", "groq", "groq"]);
    assert.equal(said()[0], "well");
  });

  it("an owner's own key is asked every time and never told to another host", async () => {
    const h = hosts();
    h.does.groq = says(HOLD);
    for (let i = 0; i < 3; i++) await assert.rejects(h.ask(creds()), { message: HOLD });
    assert.deepEqual(h.asked, ["groq", "groq", "groq"]);
    assert.equal(said()[0], "well", "and the house has nothing to mend");
  });
});

describe("whose key it is", () => {
  const cfg = (o: Partial<ResolvedConfig>) => ({ llmModel: "claude-opus-5", groqModel: "qwen/qwen3.8-27b", ...o }) as ResolvedConfig;
  const SECOND = { MERRYMEN_LLM_SECOND_URL: "https://second.invalid/v1", MERRYMEN_LLM_SECOND_MODEL: "big", MERRYMEN_LLM_SECOND_KEY: "k2" };
  const keep = process.env.GROQ_API_KEY;
  after(() => { if (keep === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = keep; });

  it("the house's key is known by its value, and an owner's own is left as it is", () => {
    process.env.GROQ_API_KEY = "gsk_house";
    assert.deepEqual(resolveLlm(cfg({ groqApiKey: "gsk_house" }))?.house, { second: null });
    assert.equal(resolveLlm(cfg({ groqApiKey: "gsk_mine" }))?.house, undefined);
    assert.equal(resolveLlm(cfg({ llmProvider: "merrymen", llmApiKey: "mmk_token" }))?.house, undefined);
    assert.equal(onTheHouse(creds({ apiKey: "" }), { GROQ_API_KEY: "" }).house, undefined, "no key is nobody's key");
    assert.deepEqual(onTheHouse(creds({ apiKey: "gsk_house" }), { GROQ_API_KEY: "gsk_house", ...SECOND }).house?.second?.model, "big");
  });

  it("half a second host is none, and a question is sent over https or to this machine only", () => {
    assert.equal(secondHost(SECOND)?.baseUrl, "https://second.invalid/v1");
    for (const bad of [{}, { ...SECOND, MERRYMEN_LLM_SECOND_MODEL: "" }, { ...SECOND, MERRYMEN_LLM_SECOND_URL: "http://second.invalid/v1" }, { ...SECOND, MERRYMEN_LLM_SECOND_URL: "https://user:pw@second.invalid" }, { ...SECOND, MERRYMEN_LLM_SECOND_URL: "second" }])
      assert.equal(secondHost(bad), null);
    assert.ok(secondHost({ ...SECOND, MERRYMEN_LLM_SECOND_URL: "http://127.0.0.1:1234/v1", MERRYMEN_LLM_SECOND_KEY: undefined }));
  });
});

describe("through the four calls themselves", () => {
  const seen: Array<{ host: string; key: string; model: string; tools: number }> = [];
  let first: (res: ServerResponse) => void;
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const j = JSON.parse(body) as { model: string; tools?: unknown[]; stream?: boolean }, host = req.url!.split("/")[1]!;
      seen.push({ host, key: String(req.headers.authorization), model: j.model, tools: j.tools?.length ?? 0 });
      if (host === "first") return first(res);
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: "second", tool_calls: j.tools ? [{ id: "c", function: { name: "t", arguments: '{"a":1}' } }] : undefined } }] }));
    });
  });
  let base = "";
  let n = 0;
  before(async () => { await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok)); base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; });
  after(() => { server.closeAllConnections(); server.close(); outside.well("model"); });
  // A key of its own for each case: a rest belongs to one key.
  const fresh = (): LlmCreds => creds({ baseUrl: `${base}/first/v1`, apiKey: `h${++n}`, house: { second: creds({ provider: "second", baseUrl: `${base}/second/v1`, apiKey: "k2", model: "big" }) } });
  const refuse = (res: ServerResponse) => { res.statusCode = 400; res.end(JSON.stringify({ error: { code: "organization_delinquent", message: "overdue payment(s)" } })); };
  const tool = { name: "t", description: "d", schema: { type: "object" } };

  it("each of them asks the second host the same question, with its own key and model", async () => {
    first = refuse;
    const c = [fresh(), fresh(), fresh(), fresh()];
    seen.length = 0;
    assert.deepEqual(await llmToolCall(c[0]!, { system: "s", messages: [{ role: "user", content: "q" }], tool }), { a: 1 });
    assert.equal((await llmAgentTurn(c[1]!, { system: "s", messages: [{ role: "user", text: "q" }], tools: [tool] })).toolUses[0]?.name, "t");
    assert.equal(await llmText(c[2]!, { system: "s", prompt: "q" }), "second");
    const pieces: string[] = [];
    assert.equal(await llmTextStream(c[3]!, { system: "s", prompt: "q" }, (p) => pieces.push(p)), "second");
    assert.deepEqual(pieces, ["second"]);
    const other = seen.filter((s) => s.host === "second");
    assert.equal(other.length, 4);
    assert.ok(other.every((s) => s.key === "Bearer k2" && s.model === "big"));
    assert.deepEqual(other.map((s) => s.tools), [1, 1, 0, 0]);
  });

  it("an answer that has begun is not begun a second time by somebody else", async () => {
    first = (res) => {
      res.setHeader("content-type", "text/event-stream");
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "half" } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ error: { code: "x", message: "network trouble" } })}\n\n`);
      res.end();
    };
    seen.length = 0;
    const pieces: string[] = [];
    await assert.rejects(llmTextStream(fresh(), { system: "s", prompt: "q" }, (p) => pieces.push(p)));
    assert.deepEqual(pieces, ["half"]);
    assert.deepEqual(seen.map((s) => s.host), ["first"]);
  });
});
