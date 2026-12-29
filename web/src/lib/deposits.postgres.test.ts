/** THE TWO TABLES OF DEPOSITS ON THE REAL POSTGRES, with MERRYMEN_TEST_PG_URL: one address for two tabs, one question for many, and a deposit that is here stays here. */
import assert from "node:assert/strict";
import { after, it, mock } from "node:test";
import { CASH } from "@merrymen/core";
import { NETWORKS } from "./deposit-networks";

const url = process.env.MERRYMEN_TEST_PG_URL, was = process.env.DATABASE_URL;
after(() => { mock.restoreAll(); if (was === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = was; });
it("deposits on Postgres", { skip: !url }, async () => {
  assert.ok(["127.0.0.1", "localhost"].includes(new URL(url!).hostname)); process.env.DATABASE_URL = url;
  const { addressOf, depositsOf, follow, makeAddress } = await import("./deposits"), whose = { tenant: `0x${"Aa".repeat(20)}`, account: `0x${"b1".repeat(20)}` }, tx = (n: number) => `0x${n.toString(16).padStart(64, "0")}`; let made = 0, status = "pending", lists = 0;
  mock.method(globalThis, "fetch", async (at: string) => {
    const address = (await addressOf(whose, "evm"))?.address;
    if (at.includes("/requests/")) { lists++; return Response.json({ requests: [2, 1].map((n) => ({ id: tx(n), status, recipient: whose.account, depositAddress: { address, depositTxHash: tx(10 + n) }, data: { outTxs: [{ txHash: tx(20 + n), chainId: 4663, status: "success" }], route: { quoted: { origin: { inputCurrency: { currency: { symbol: "USDC", chainId: 792703809 }, amountFormatted: "5", amountUsd: "5" } } } } } })) }); }
    return Response.json({ steps: [{ depositAddress: { address: `0x${String(++made).repeat(40)}`, type: "open" } }], details: { recipient: whose.account, currencyIn: { currency: { chainId: 8453, address: NETWORKS.base.like.address } }, currencyOut: { currency: { chainId: 4663, address: CASH.USDG, decimals: 6 } } } });
  });
  const four = await Promise.all([1, 2, 3, 4].map(() => makeAddress("k", whose, NETWORKS.base, whose.tenant))), one = await addressOf(whose, "evm"); assert.ok(one); assert.equal(one.refundTo, whose.tenant.toLowerCase()); for (const a of four) assert.deepEqual(a, one);
  assert.equal(await addressOf({ ...whose, account: `0x${"b2".repeat(20)}` }, "evm"), null);
  const now = Date.now(), seen = async (t: string) => (t === tx(21) ? 4_990_000n : null); await Promise.all([1, 2, 3, 4, 5].map(() => follow("k", whose, true, seen, now))); assert.equal(lists, 1);
  assert.deepEqual((await depositsOf(whose)).map((r) => [r.state, r.chainId, r.got, r.atMs]), [["way", 792703809, null, now], ["way", 792703809, null, now]]);
  status = "success"; await follow("k", whose, true, seen, now + 20_000); status = "refund"; await follow("k", whose, true, seen, now + 40_000); assert.deepEqual((await depositsOf(whose)).map((r) => [r.id, r.state, r.got]), [[tx(1), "here", 4.99], [tx(2), "back", null]]);
});
