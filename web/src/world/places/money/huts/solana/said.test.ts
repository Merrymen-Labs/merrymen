/** SUMS OF THE SOLANA HUT. Cut for the eye and never rounded up, never a nought where something is, and nothing said about a trade that nobody knows. */
import "../stand-in";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SOLANA_USDG_MINT } from "../../../../../../../packages/core/src/ids";
import { WSOL } from "../../../../logic/useSolanaDesk";
import { nights } from "../../../../logic/at";
import { berthOf, raftOf, shoreOf } from "./ford";
import { above, byDay, full, lastWord, nameOfMint, placesOf, REQUESTED, result, same, settled, short, spanOf, stageOf, toldOf, typed } from "./said";
import { tiltOf } from "./seesaw";
import { written } from "./numbers";

const BONK = "4kXqD9sR2nVb7wYt5PmLc3HgJ8eZaQf6UxTo1KiNsWvA";

describe("an amount in a sentence", () => {
  it("is never more than what there is", () => { assert.equal(short("812409999", 6), "812.40"); assert.equal(short("2043999999", 9), "2.0439"); assert.equal(short("999999", 6), "0.99"); assert.equal(short("1999999999999", 6), "1,999,999.99"); });
  it("is never a nought where something is", () => { assert.equal(short("12300", 9), "0.0000123"); assert.equal(short("1", 9), "0.000000001"); assert.equal(short("1", 6), "0.000001"); assert.equal(short("0", 6), "0"); });
  it("says nothing about what is no amount", () => { for (const no of [null, undefined, "", "-1", "1.5", "abc", "1e9", {}, 12]) assert.equal(short(no, 6), null, String(no)); assert.equal(full("x", 6), null); });
  it("to the last digit it leaves out none", () => { assert.equal(full("49285714", 9), "0.049285714"); assert.equal(full("1234567890123", 6), "1,234,567.890123"); assert.equal(full("5000000", 6), "5"); });
  it("knows how many places a coin has", () => { assert.equal(placesOf(SOLANA_USDG_MINT), 6); assert.equal(placesOf(WSOL), 9); });
});

describe("what somebody typed", () => {
  it("is shown as it was typed, or not at all", () => { assert.equal(typed("1200.50"), "1,200.50"); assert.equal(typed(" 7 "), "7"); for (const no of ["", ".5", "01", "1,000", "1e3", "-2", "abc", "1."]) assert.equal(typed(no), null, no); });
  it("is compared to the last unit", () => { assert.ok(same("0.5", 500_000n, 6)); assert.ok(same("0.500000", 500_000n, 6)); assert.ok(!same("0.5000001", 500_000n, 6), "more places than the coin has"); assert.ok(above("1.000001", 1_000_000n, 6)); assert.ok(!above("1", 1_000_000n, 6)); assert.ok(!above("nonsense", 0n, 6), "what is no amount is not called too much"); });
});

describe("what closed trades came to", () => {
  it("has a way and no sign", () => { assert.deepEqual(result("1240000"), { way: "up", n: "1.24" }); assert.deepEqual(result("-430000"), { way: "down", n: "0.43" }); assert.deepEqual(result("0"), { way: "even", n: "0" }); assert.deepEqual(result("-0"), { way: "even", n: "0" }); });
  it("a tiny loss is still a loss", () => assert.deepEqual(result("-1"), { way: "down", n: "0.000001" }));
  it("what is no such number is not said", () => { for (const no of [null, undefined, "", "1.2", 5]) assert.equal(result(no), null); });
});

describe("a recorded trade", () => {
  const buy = { side: "buy", createdAtMs: 1_800_000_000_000, inputAmountRaw: "9820000", outputAmountRaw: "48700000", intent: { inputMint: SOLANA_USDG_MINT, outputMint: WSOL } };
  it("has an amount only where its places are known", () => {
    assert.deepEqual(toldOf(buy, []), { side: "buy", from: { mint: SOLANA_USDG_MINT, n: "9.82" }, to: { mint: WSOL, n: "0.0487" }, atMs: 1_800_000_000_000 });
    const odd = { ...buy, intent: { inputMint: SOLANA_USDG_MINT, outputMint: BONK } }; assert.equal(toldOf(odd, []).to?.n, null); assert.equal(toldOf(odd, [{ mint: BONK, decimals: 5 }]).to?.n, "487"); assert.equal(toldOf(odd, [{ mint: BONK, decimals: 99 }]).to?.n, null);
  });
  it("leaves out what is malformed instead of guessing", () => { assert.deepEqual(toldOf({}, []), { side: null, from: null, to: null, atMs: null }); assert.deepEqual(toldOf({ side: "swap", createdAtMs: NaN, intent: null }, []), { side: null, from: null, to: null, atMs: null }); });
  it("calls a coin without a name by the ends of its address", () => { assert.equal(nameOfMint(SOLANA_USDG_MINT), "USDG"); assert.equal(nameOfMint(WSOL), "SOL"); assert.equal(nameOfMint(BONK), "4kXq…sWvA"); });
  it("stays with its day, and without a time it stands by itself", () => {
    const now = new Date(2027, 0, 13, 13, 0).getTime(), h = 3_600_000, t = (id: string, atMs: number | null) => ({ id, atMs });
    assert.deepEqual(byDay([t("a", now - h), t("b", now - 2 * h), t("c", now - 24 * h), t("d", null)], now, nights).map((g) => [g.ago, g.list.map((x) => x.id)]), [[0, ["a", "b"]], [1, ["c"]], [-1, ["d"]]]);
  });
});

describe("where a trade stands", () => {
  const p = (movedFrom?: string) => ({ quote: {}, deadline: 0, ...(movedFrom ? { movedFrom } : {}) }) as never;
  it("is one of six, and written down is not the same as sent", () => {
    assert.equal(stageOf({ preview: null, quoteFresh: false, receipt: null }), "form"); assert.equal(stageOf({ preview: p(), quoteFresh: true, receipt: null }), "offer"); assert.equal(stageOf({ preview: p("49"), quoteFresh: true, receipt: null }), "moved"); assert.equal(stageOf({ preview: p("49"), quoteFresh: false, receipt: null }), "ended", "over is over, also for a price that had moved");
    assert.equal(stageOf({ preview: null, quoteFresh: false, receipt: { mode: "paper" } as never }), "recorded"); assert.equal(stageOf({ preview: null, quoteFresh: false, receipt: { mode: "live" } as never }), "requested");
  });
  it("the server's own list has the last word", () => {
    const live = { pending: [{ requestId: "r1", status: "pending" }], history: [{ requestId: "r1", status: "finalized" }, { requestId: "r2", signature: "s2", status: "expired" }] } as never;
    assert.equal(lastWord({ mode: "live", requestId: "r2" } as never, live), "expired"); assert.equal(lastWord({ mode: "live", signature: "s2" } as never, live), "expired"); assert.equal(lastWord({ mode: "live", requestId: "r9", status: "pending" } as never, live), "pending"); assert.equal(lastWord({ mode: "live" } as never, undefined), null); assert.equal(lastWord({ mode: "live" } as never, live), null, "two that say nothing are not the same one");
  });
  it("only the chain's word settles it", () => { assert.ok(settled("finalized")); for (const s of ["pending", "confirmed", "recorded", "sent", "", null]) assert.ok(!settled(s), String(s)); assert.deepEqual(Object.keys(REQUESTED).sort(), ["expired", "failed", "finalized", "pending"]); });
});

describe("the drawn things", () => {
  it("the raft always lies in the water, at either bank, on the narrowest phone and on a wide page", () => { for (const w of [280, 320, 390, 560, 900]) { const half = raftOf(w) / 2; for (const at of ["usdg", "sol", "mid"] as const) { const x = berthOf(w, at); assert.ok(x - half >= shoreOf(w) && x + half <= w - shoreOf(w), `${w} ${at}`); } assert.ok(berthOf(w, "usdg") < berthOf(w, "sol")); } });
  it("the seesaw is level when both sides are even, and the heavier end hangs lower", () => { assert.equal(tiltOf(50), 0); assert.ok(tiltOf(80) > 0 && tiltOf(20) < 0); assert.equal(tiltOf(80), -tiltOf(20)); assert.equal(tiltOf(900), tiltOf(100)); });
  it("a number goes back into its field written out", () => { assert.equal(written(0.0001, 4), "0.0001"); assert.equal(written(0.1 + 0.2, 4), "0.3"); assert.equal(written(5, 2), "5"); assert.equal(written(1e-7, 4), "0"); });
  it("hours read as days, and nothing is rounded away", () => { assert.deepEqual(spanOf("168"), { days: 7, hours: 0 }); assert.deepEqual(spanOf("123"), { days: 5, hours: 3 }); assert.deepEqual(spanOf("1.5"), { days: 0, hours: 1.5 }); for (const no of ["", "0", "-3", "x"]) assert.equal(spanOf(no), null); });
});
