/**
 * WHICH HOST THE BRAIN THINKS ON is said beside every decision, and the worker
 * passes it on to the fleet's heartbeat. A Brain that says nothing of it, an
 * older one, is not reported as anything.
 */
import assert from "node:assert/strict";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import { decide } from "./brain-client";
import { buildShadowSnapshot } from "./brain-shadow";
import { outside } from "./fleet-wrong";

let answer: (res: ServerResponse) => void = () => {};
const server = createServer((_req, res) => answer(res));
before(async () => { await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok)); });
after(() => { server.closeAllConnections(); server.close(); });
beforeEach(() => { outside.well("brain"); });

const said = () => { const r = outside.report(); return [r.wrong.find((w) => w.what === "brain")?.why ?? "well", r.uses.brain]; };
const json = (status: number, body: unknown) => (res: ServerResponse) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
const now = Math.floor(Date.now() / 1000);
const snapshot = buildShadowSnapshot({
  agentId: "fixture", now, epoch: 2, cashUsdg: 100e6, vaultUsdg: 0, quarantinedUsdg: 0, positions: [],
  netContributionsUsdg: 100e6, grossContributionsUsdg: 100e6, grossWithdrawalsUsdg: 0, gasUsdg: 0,
  quality: { auditPassed: true, epoch: 2, currentAccountingHistoryAuditable: true, contributionsKnown: true, equityComplete: true, gasBasis: "net", positionHistoryAvailable: true, quarantinedAssetsPresent: false, assessedAt: now },
  market: { instrumentId: "merrymen:nvda", symbol: "NVDA", instrumentClass: "equity-token", priceUsd: "100", priceStale: false, signals: {} },
  expectedTradeGasUsdg: 0,
});
const ask = (url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`) =>
  decide({ url, token: "t", timeoutMs: 5_000 }, {
    runId: "r", agentId: "a", triggerId: "t", snapshot,
    market: { snapshot_id: snapshot.snapshotId, as_of: now, instrument_id: "merrymen:nvda", symbol: "NVDA", instrument_class: "equity-token", price_usd: "100", signals: {}, expected_trade_gas_usdg: 0 },
  });

const decision = { action: "hold", thesis: "nothing to do", risks: [], invalidation: [], evidence: [] };

test("the first host, the one that stands in, and none at all are told apart", async () => {
  answer = json(200, { ok: true, decision, seconds: 1, model_host: { in_use: "second", trouble: "billing" } });
  assert.equal((await ask()).ok, true);
  assert.deepEqual(said(), ["on-reserve", "second"]);

  answer = json(200, { ok: false, refusal: { reason: "provider-unavailable", detail: "d" }, model_host: { in_use: "none", trouble: "billing" } });
  const refused = await ask();
  assert.equal(refused.ok === false && refused.kind, "refused", "and the refusal itself is what it was");
  assert.deepEqual(said(), ["billing", "none"]);

  answer = json(200, { ok: true, decision, seconds: 1, model_host: { in_use: "first", trouble: null } });
  await ask();
  assert.deepEqual(said(), ["well", "first"]);
});

test("a word nobody knows is still trouble, and an older Brain says nothing", async () => {
  answer = json(200, { ok: false, refusal: { reason: "provider-unavailable", detail: "d" }, model_host: { in_use: "none", trouble: "moonlight" } });
  await ask();
  assert.deepEqual(said(), ["unreachable", "none"]);
  answer = json(200, { ok: true, decision, seconds: 1 });
  await ask();
  assert.deepEqual(said(), ["unreachable", "none"], "left as it was");
});

test("a Brain that is away is said, and one that is only busy is not", async () => {
  answer = json(429, { ok: false });
  await ask();
  answer = json(422, { detail: "no" });
  await ask();
  assert.equal(said()[0], "well", "one run at a time, and a request it does not like, are not trouble");
  answer = json(503, { ok: false });
  await ask();
  assert.deepEqual(said(), ["unreachable", "none"]);
  answer = json(401, {});
  await ask();
  assert.deepEqual(said(), ["key", "none"]);
  outside.well("brain");
  await ask("http://127.0.0.1:9");
  assert.deepEqual(said(), ["unreachable", "none"]);
});
