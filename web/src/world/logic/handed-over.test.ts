import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { retryGrantHandoff, type Grant } from "@/lib/session";
import { handedOver, NO_ANSWER } from "./handed-over";

const SIGNED = { owner: `0x${"11".repeat(20)}`, smartAccount: `0x${"22".repeat(20)}`, sessionKeyAddress: `0x${"33".repeat(20)}`, chainId: 4663, caps: { perTradeUsdg: 10, dailyUsdg: 50, expiryDays: 30, maxDrawdownPct: 5, maxOpsPerDay: 24 }, grantedAt: 1_800_000_000, expiresAt: 1_802_592_000, serialized: "sealed" } as unknown as Grant;
const { serialized: _sealed, ...SEEN } = SIGNED as unknown as Record<string, unknown>, LOST = { ok: false, error: `${NO_ANSWER} — it's saved in this browser, try re-arming.` };
const real = globalThis.fetch; let asked: string[] = [];
const server = (answer: () => Response) => { asked = []; globalThis.fetch = (async (u: unknown) => { asked.push(String(u)); return answer(); }) as typeof fetch; };
const holds = (grant: unknown, exists = true) => () => new Response(JSON.stringify({ exists, grant }), { headers: { "content-type": "application/json" } });
afterEach(() => { globalThis.fetch = real; });

describe("a signed permission is handed over", () => {
  it("nobody answered, and the server has this very one: then it was taken", async () => { server(holds(SEEN)); assert.deepEqual(await handedOver(SIGNED, LOST), { ok: true }); assert.deepEqual(asked, ["/api/grants"]); server(holds(SEEN)); await handedOver(SIGNED, LOST, "/api/grants?wallet=perps"); assert.deepEqual(asked, ["/api/grants?wallet=perps"]); });
  it("another one, none at all, or no answer again: it is not said to be taken", async () => {
    for (const answer of [holds({ ...SEEN, sessionKeyAddress: `0x${"44".repeat(20)}` }), holds({ ...SEEN, caps: { ...(SEEN.caps as object), perTradeUsdg: 25 } }), holds(undefined, false), holds(SEEN, false), holds(undefined), () => new Response("{}", { status: 503, headers: { "content-type": "application/json" } }), () => new Response("<html>"), () => { throw new TypeError("Failed to fetch"); }]) { server(answer); assert.deepEqual(await handedOver(SIGNED, LOST), LOST); }
  });
  it("a refusal in the server's own words, and a yes, are believed as they are", async () => { for (const said of [{ ok: true }, { ok: false, error: "This permission has ended." }, { ok: false }]) { server(holds(SEEN)); assert.deepEqual(await handedOver(SIGNED, said), said); assert.deepEqual(asked, []); } });
  it("what it says when nobody answers is still what the hand-over says", () => { assert.ok(readFileSync(path.join(import.meta.dirname, "../../lib/session.ts"), "utf8").includes(`error: "${NO_ANSWER}`)); });
  const handOver = async (post: () => Response) => {
    let gets = 0; globalThis.fetch = (async (_u: unknown, i?: RequestInit) => (i?.method === "POST" ? post() : (gets++, holds(SEEN)()))) as typeof fetch;
    return { said: await handedOver(SIGNED, await retryGrantHandoff(SIGNED)), gets };
  };
  it("a gateway's page, the host's own error or an empty one is nobody's answer: the server is asked what it holds", async () => {
    for (const post of [() => new Response("<html>bad gateway", { status: 502 }), () => Response.json({ status: "error", code: 502, message: "Application failed to respond" }, { status: 502 }), () => new Response("", { status: 504 })])
      assert.deepEqual(await handOver(post), { said: { ok: true }, gets: 1 });
  });
  it("what the route itself wrote is a refusal, also as a 503, and nobody is asked", async () => {
    for (const [status, body] of [[503, { error: "couldn't save", ownerFacing: true }], [403, { error: "no" }]] as const) { const { said, gets } = await handOver(() => Response.json(body, { status })); assert.deepEqual([said.ok, gets], [false, 0]); }
  });
});
