/** WHAT IS ON THE LIST is read out of the permission that was signed, and what is out of the ordinary is never folded away. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GRANT_PONS_ADAPTER, GRANT_PONS_CLASS, GRANT_TRANSFER, GRANT_TRENCHER, GRANT_V4, GRANT_V4_ADAPTER, TRADEABLE_V2, WITHDRAWAL_ALLOWLIST_LANDED_AT, type CustomToken } from "@merrymen/core";
import { allowedBy } from "./allowed";

const A = "0x12ab00000000000000000000000000000089ef00", B = "0x34cd00000000000000000000000000000012aa00", C = `0x${"c0".repeat(20)}`, D = `0x${"d0".repeat(20)}`, coin = (address: string, symbol: string) => ({ address, symbol, decimals: 18, enabled: true }) as unknown as CustomToken;
const words = (g: Record<string, unknown>, o: Partial<Parameters<typeof allowedBy>[1]> = {}) => { const r = allowedBy(g as never, { coins: [], ...o }); return { list: r.list.map((l) => l.say), open: r.open.map((l) => l.say), where: r.where.map((l) => l.say), r }; };
describe("what a permission lets through", () => {
  it("today's kind: every stock, no money away, nothing out of the ordinary", () => { const w = words({ grantFeatures: [TRADEABLE_V2], grantTokens: [] }); assert.deepEqual(w.list, ["pmStocks", "pmPonsNo", "pmV4No", "pmSendNo"]); assert.deepEqual(w.open, []); assert.deepEqual(w.where, []); });
  it("an old one names its three", () => assert.equal(words({ grantFeatures: [], grantTokens: [] }).list[0], "pmStocksOld"));
  it("added coins by their names only when every one of them has one", () => {
    assert.deepEqual(words({ grantFeatures: [], grantTokens: [A, B] }, { coins: [coin(A, "PEPE"), coin(B, "FROG")] }).r.list[1], { say: "pmOwn", holes: { names: "PEPE, FROG" } });
    assert.deepEqual(words({ grantFeatures: [], grantTokens: [A, B] }, { coins: [coin(A, "PEPE")] }).r.list[1], { say: "pmOwnMany", holes: { n: 2 } }); assert.equal(words({ grantFeatures: [], grantTokens: [A] }).list[1], "pmOwnOne");
  });
  it("coins nobody named, a vault for new ones, and a router without limits stand in the open", () => {
    const w = words({ grantFeatures: [GRANT_PONS_CLASS, GRANT_TRENCHER, GRANT_V4], ponsClassVaultAddress: C, trencherVaultAddress: C, trencherFactoryAddress: D }); assert.deepEqual(w.open, ["pmOldRouter", "pmUnnamed", "pmVault"]); assert.deepEqual(w.where, ["pmAtApart", "pmAtLaunch"]); assert.ok(!w.list.includes("pmV4No"));
  });
  it("a mark without its address is no permission", () => { const w = words({ grantFeatures: [GRANT_PONS_CLASS, GRANT_PONS_ADAPTER, GRANT_V4_ADAPTER] }); assert.deepEqual(w.open, []); assert.deepEqual(w.list, ["pmStocksOld", "pmPonsNo", "pmV4No", "pmSendNo"]); });
  it("the way into Uniswap v4: in it, in it but Settings names another, only in Settings, not at all", () => {
    const g = { grantFeatures: [GRANT_V4_ADAPTER], v4AdapterAddress: C }; assert.ok(words(g).list.includes("pmV4")); assert.ok(!words(g, { v4: C.toUpperCase().replace("0X", "0x") }).list.includes("pmV4Other")); assert.ok(words(g, { v4: A }).list.includes("pmV4Other")); assert.ok(words({ grantFeatures: [] }, { v4: A }).list.includes("pmV4Waits")); assert.ok(words({ grantFeatures: [] }).list.includes("pmV4No"));
  });
  it("one that may send money away says so in the open; the mark alone, from later, does not count", () => {
    const old = words({ grantFeatures: [GRANT_TRANSFER], grantedAt: WITHDRAWAL_ALLOWLIST_LANDED_AT - 1 }), later = words({ grantFeatures: [GRANT_TRANSFER], grantedAt: WITHDRAWAL_ALLOWLIST_LANDED_AT + 1 }); assert.ok(old.open.includes("pmSend")); assert.ok(!old.list.includes("pmSendNo")); assert.ok(!later.open.includes("pmSend")); assert.ok(later.list.includes("pmSendNo"));
  });
});
