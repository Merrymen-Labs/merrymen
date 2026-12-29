import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { OWNER_CHANGED_SETTING } from "@/lib/order-owner";
import { UNHEARD } from "../../logic/settings-save";
import { openOf } from "../settings/table";
import { answerIn, putOn, remedyOf } from "./can";

const A = `0x${"a".repeat(40)}`, B = `0x${"b".repeat(40)}`, ME = `0x${"1".repeat(40)}`, OTHER = `0x${"2".repeat(40)}`;

describe("what the server said about a coin", () => {
  const body = (c: unknown) => ({ asOf: 1, coins: { [A]: c } });
  it("is taken only when it can be read, and only for this very address", () => {
    assert.equal(answerIn(body({ can: "yes", code: "ready", say: "I can buy it.", fix: null }), A)?.can, "yes"); assert.equal(answerIn(body({ can: "yes", say: "I can buy it." }), B), null);
    assert.equal(answerIn(body({ can: "unknown", say: "I couldn't check." }), A)?.can, "unknown", "not known is an answer of its own, and never a no");
    for (const not of [null, undefined, {}, { can: "maybe", say: "Hm." }, { can: "yes", say: " " }, { can: "yes" }, { can: true, say: "Yes." }]) assert.equal(answerIn(body(not), A), null); for (const not of [null, undefined, "yes", {}, { coins: null }, []]) assert.equal(answerIn(not, A), null);
  });
  it("has one remedy, and it leads to a place that exists", () => {
    const of = (fix: string | null, o: object = {}) => remedyOf({ code: "x", fix, ...o } as unknown as Parameters<typeof remedyOf>[0], "/grant#resign");
    assert.deepEqual(of("sign"), { do: "go", href: "/grant#resign", word: "fixSign" }); assert.equal(of(null), null); assert.equal(of("something new"), null, "a remedy nobody knows is no button");
    assert.deepEqual([of("money"), of("money", { code: "no-gas" })].map((r) => r?.do === "go" && r.href), ["/deposit", "/deposit#ether"]); assert.deepEqual(of("basket"), { do: "basket" });
  });
  it("puts a coin on the list only by what its own contract says", () => {
    const of = (token?: unknown) => remedyOf({ code: "not-on-my-list", fix: "list", ...(token === undefined ? {} : { token }) } as unknown as Parameters<typeof remedyOf>[0], "/grant#resign");
    assert.deepEqual(of({ symbol: "PEPE", decimals: 9 }), { do: "list", coin: { symbol: "PEPE", decimals: 9 } }); assert.deepEqual(of(null), { do: "unread" }, "asked, and not readable: nothing is guessed"); assert.deepEqual(of(), { do: "go", href: "/settings#token", word: "fixOwnList" });
  });
  it("and so does every other word of this place that points into the settings", () => {
    const here = new URL(".", import.meta.url), seen = new Set<string>(); for (const f of readdirSync(here)) if (/(?<!\.test)\.tsx?$/.test(f)) for (const m of readFileSync(new URL(f, here), "utf8").matchAll(/\/settings#([a-z-]+)/g)) seen.add(m[1]!);
    assert.ok(seen.size > 5); for (const hash of seen) assert.notDeepEqual(openOf(hash), openOf("no-such-place"), hash);
  });
});

describe("putting it on the list, or in the basket", () => {
  const real = globalThis.fetch; afterEach(() => { globalThis.fetch = real; });
  /** The settings as the server has them, and everything that was sent back. */
  const server = (settings: object, put: { status?: number; body?: object } = {}) => {
    const sent: { [k: string]: unknown }[] = []; globalThis.fetch = (async (_: unknown, init?: RequestInit) => { if (init?.method !== "PUT") return new Response(JSON.stringify(settings)); sent.push(JSON.parse(String(init.body)) as { [k: string]: unknown }); return new Response(JSON.stringify(put.body ?? { ok: true }), { status: put.status ?? 200, headers: { "content-type": "application/json" } }); }) as typeof fetch; return sent;
  };
  const coin = { symbol: "PEPE", address: A, decimals: 9 }, old = { symbol: "OLD", address: B, decimals: 18 };
  it("keeps what is there, and says whose list it is", async () => { const sent = server({ owner: ME, values: { customTokens: [old] } }); await putOn(ME, { coin }); assert.equal(sent.length, 1); assert.deepEqual(sent[0]!.customTokens, [old, coin]); assert.equal(sent[0]!.owner, ME); assert.deepEqual(Object.keys(sent[0]!).sort(), ["customTokens", "owner"], "nothing else is touched"); });
  it("sends nothing for a coin that is on it, however its address is written", async () => { const sent = server({ owner: ME, values: { customTokens: [{ ...coin, address: A.toUpperCase().replace("0X", "0x") }] } }); await putOn(ME, { coin }); assert.equal(sent.length, 0); });
  it("never writes into somebody else's list", async () => { const sent = server({ owner: OTHER, values: { customTokens: [] } }); await assert.rejects(putOn(ME, { coin }), new RegExp(OWNER_CHANGED_SETTING.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))); assert.equal(sent.length, 0); });
  it("adds to the basket in use, not to an empty one", async () => { const sent = server({ owner: ME, values: {}, defaults: { basketSymbols: ["QQQ", "NVDA"] } }); await putOn(ME, { basket: "TSLA" }); assert.deepEqual(sent[0]!.basketSymbols, ["QQQ", "NVDA", "TSLA"]); });
  it("says why when it was not taken, and when only a part of it was", async () => {
    server({ owner: ME, values: {} }, { status: 400, body: { errors: ["basketSymbols: at most 10 legs"] } }); await assert.rejects(putOn(ME, { basket: "TSLA" }), /at most 10 legs/); server({ owner: ME, values: {} }, { body: { ok: true, ignored: ["customTokens"] } }); await assert.rejects(putOn(ME, { coin }), /left out/);
    globalThis.fetch = (async () => new Response("{}", { status: 503 })) as typeof fetch; await assert.rejects(putOn(ME, { coin })); globalThis.fetch = (async () => { throw new TypeError("offline"); }) as typeof fetch; await assert.rejects(putOn(ME, { coin }));
    // What is no answer of ours is no yes and no no.
    for (const nobody of [() => { throw new TypeError("Failed to fetch"); }, () => new Response("<html>", { status: 502 }), () => new Response("<html>")]) {
      globalThis.fetch = (async (_: unknown, init?: RequestInit) => (init?.method === "PUT" ? nobody() : new Response(JSON.stringify({ owner: ME, values: {} })))) as typeof fetch; await assert.rejects(putOn(ME, { coin }), { message: UNHEARD });
    }
  });
});
