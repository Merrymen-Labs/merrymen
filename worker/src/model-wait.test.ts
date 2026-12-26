/**
 * A MODEL THAT ANSWERS NOTHING HOLDS NOBODY UP.
 *
 * Real requests to a real server that accepts them and says nothing, or that
 * begins to answer and stops.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, afterEach, before, describe, it } from "node:test";
import { llmAgentTurn, llmText, llmTextStream, llmToolCall, type LlmCreds } from "./llm";
import { describeLlmFailure } from "./llm-failure";
import { Aside, MODEL_WAIT_MS, modelWaitMs, OWN_MODEL_WAIT_MS } from "./model-wait";

let answer: (res: ServerResponse) => void = () => {};
const server = createServer((req, res) => {
  req.resume();
  req.on("end", () => answer(res));
});
let creds: LlmCreds;
const wait = process.env.MERRYMEN_MODEL_WAIT_MS;
before(async () => {
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  creds = { provider: "groq", transport: "openai", baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, apiKey: "k", model: "m", vision: false };
  process.env.MERRYMEN_MODEL_WAIT_MS = "200";
});
afterEach(() => { answer = () => {}; });
after(() => {
  if (wait === undefined) delete process.env.MERRYMEN_MODEL_WAIT_MS;
  else process.env.MERRYMEN_MODEL_WAIT_MS = wait;
  server.closeAllConnections();
  server.close();
});

const tool = { name: "t", description: "d", schema: { type: "object" } };
const calls: Record<string, () => Promise<unknown>> = {
  llmToolCall: () => llmToolCall(creds, { system: "s", messages: [{ role: "user", content: "q" }], tool }),
  llmAgentTurn: () => llmAgentTurn(creds, { system: "s", messages: [{ role: "user", text: "q" }], tools: [tool] }),
  llmText: () => llmText(creds, { system: "s", prompt: "q" }),
  llmTextStream: () => llmTextStream(creds, { system: "s", prompt: "q" }, () => {}),
};

describe("a host that answers nothing", () => {
  for (const [name, call] of Object.entries(calls)) {
    it(`${name} ends, closes its connection, and says that the host was not reached`, async () => {
      const before = Date.now(), asked: ServerResponse[] = [];
      answer = (res) => { asked.push(res); };
      await assert.rejects(call(), (e: Error) => {
        assert.match(e.message, /^groq timed out: no answer within 0 seconds$/);
        assert.equal(describeLlmFailure(e.message).kind, "unreachable");
        return true;
      });
      assert.ok(Date.now() - before < 2_000, "within its time");
      await new Promise((r) => setTimeout(r, 50));
      assert.deepEqual(asked.map((res) => res.destroyed), [true], "asked once, and the connection is closed");
    });

    it(`${name} ends when the answer begins and stops in the middle`, async () => {
      answer = (res) => { res.writeHead(200, { "content-type": name === "llmTextStream" ? "text/event-stream" : "application/json" }); res.write(name === "llmTextStream" ? 'data: {"choices":[{"delta":{"content":"a"}}]}\n\n' : '{"choices":['); };
      await assert.rejects(call(), /timed out/);
    });
  }

  it("a reply that keeps arriving is not late, however long it is", async () => {
    answer = (res) => {
      res.writeHead(200, { "content-type": "text/event-stream" });
      let n = 0;
      const t = setInterval(() => {
        if (++n <= 5) return void res.write(`data: {"choices":[{"delta":{"content":"${n}"}}]}\n\n`);
        clearInterval(t);
        res.end('data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
      }, 100);
    };
    assert.equal(await llmTextStream(creds, { system: "s", prompt: "q" }, () => {}), "12345");
  });

  it("a caller who stops asking hears their own reason, not ours", async () => {
    const gone = new AbortController();
    setTimeout(() => gone.abort(new Error("the owner left")), 50);
    await assert.rejects(llmText(creds, { system: "s", prompt: "q", signal: gone.signal }), /the owner left/);
  });

  it("a model on the owner's own machine is given longer, and whoever runs the machine can say how long", () => {
    process.env.MERRYMEN_MODEL_WAIT_MS = "";
    assert.equal(modelWaitMs({ provider: "groq" }), MODEL_WAIT_MS);
    assert.equal(modelWaitMs({ provider: "ollama" }), OWN_MODEL_WAIT_MS);
    assert.equal(modelWaitMs({ provider: "custom" }), OWN_MODEL_WAIT_MS);
    process.env.MERRYMEN_MODEL_WAIT_MS = "200";
    assert.equal(modelWaitMs({ provider: "ollama" }), 200);
  });
});

describe("a question beside the loop", () => {
  it("gives the answer at once when it comes at once", async () => {
    const aside = new Aside<number>(1_000);
    assert.deepEqual(await aside.ask(async () => 7), { value: 7 });
    assert.equal(aside.open, false);
  });

  it("lets the loop go on, gives the late answer once, and asks nothing else meanwhile", async () => {
    const aside = new Aside<number>(30);
    let done = (_: number) => {};
    assert.equal(await aside.ask(() => new Promise<number>((r) => (done = r))), null);
    assert.equal(aside.open, true);
    assert.equal(aside.late(), null, "not yet");
    await assert.rejects(aside.ask(async () => 1), /open already/);
    done(7);
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(aside.late(), { value: 7 });
    assert.equal(aside.late(), null, "once");
    assert.equal(aside.open, false);
  });

  it("a failure is thrown to whoever takes the answer, early or late, and is nobody's unhandled one", async () => {
    const aside = new Aside<number>(20);
    await assert.rejects(aside.ask(async () => { throw new Error("soon"); }), /soon/);
    assert.equal(aside.open, false);
    let fail = (_: Error) => {};
    assert.equal(await aside.ask(() => new Promise<number>((_, no) => (fail = no))), null);
    fail(new Error("later"));
    await new Promise((r) => setImmediate(r));
    assert.throws(() => aside.late(), /later/);
    assert.equal(aside.open, false);
  });
});

describe("the worker's tick", () => {
  const code = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  const at = (needle: string, from = 0) => {
    const i = code.indexOf(needle, from);
    assert.ok(i > 0, `index.ts must hold: ${needle}`);
    return i;
  };

  it("asks for a review beside the loop, takes a late answer before it asks for another, and both before the strategy's exits", () => {
    const late = at("const came = review.late();");
    const asked = at("await review.ask(async () => runShadow(", late);
    assert.ok(at("await strategy.tick(snap)", asked) > asked);
    assert.equal(code.split("runShadow(").length - 1, 2, "the Trencher's, which never was in the tick, and this one");
    assert.match(code, /&& \(fastTrencher \|\| !reviewWasOpen\) && plan\.brain/, "one question at a time");
  });

  it("acts on a late answer only for the account it was asked for, on a whole book, while it is young", () => {
    assert.match(code, /if \(armed === active && !bookIncomplete && Date\.now\(\) - askedAt < 5 \* 60_000\) await act\(came\.value\);/);
    // What it may do is written once, for the answer that came in time and the one that did not.
    assert.equal(code.split("const act = async (outcome: ShadowOutcome)").length - 1, 1);
    assert.equal(code.split("const want = orderFromDecision(").length - 1, 1);
  });
});
