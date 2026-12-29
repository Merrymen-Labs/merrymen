/**
 * What a new drawing leans on and the old one does not show by itself: the
 * phase, that an answer for an older amount never stands under a newer one,
 * that nothing is watched for before there is something to sign, and that a
 * plain USDG deposit can be watched for with the same two hooks. Everything
 * else is held through the old drawing, in terminal/deposit-ways.test.ts.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { act, createElement } from "react";
import { CASH } from "@merrymen/core";
import { ETH_SOURCES } from "@/lib/deposit-math";
import type { DepositQuote } from "@/lib/relay-deposit";
import { testDom } from "@/terminal/test-dom";
import { useArrival, useArrivalWatch } from "./useArrivalWatch";
import { useConvert } from "./useConvert";

const AGENT = "0x12aB000000000000000000000000000000c0DEF0";
const OTHER = "0x3333333333333333333333333333333333333333";
type Asked = { amount: string; answer: (response: Response) => void };
let ui: ReturnType<typeof testDom>;
let asked: Asked[];
let left: DepositQuote[];
/** Every page ever drawn: the amount on it, and the amount the price on it is for. */
let drawn: { typed: bigint | null; priced: bigint | null }[];

beforeEach(() => {
  ui = testDom();
  asked = [];
  left = [];
  drawn = [];
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, writable: true, value: ui.dom.window.sessionStorage });
});
afterEach(async () => {
  await ui.close();
  Reflect.deleteProperty(globalThis, "sessionStorage");
});

const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });

/** Relay's price for that many wei: one dollar for each 0.001 ETH, whatever the day says. */
function price(amount: string): Response {
  const currency = { chainId: 1, address: "0x0000000000000000000000000000000000000000", symbol: "ETH", decimals: 18 };
  const out = BigInt(amount) / 1_000_000_000n;
  return Response.json({
    fees: { gas: { currency, amount: "1", amountUsd: "0" } },
    details: {
      recipient: AGENT,
      currencyIn: { currency, amount, amountUsd: "1" },
      currencyOut: { currency: { chainId: 4663, address: CASH.USDG, symbol: "USDG", decimals: 6 }, amount: String(out), minimumAmount: String((out * 995n) / 1000n) },
      totalImpact: { percent: "0" }, slippageTolerance: { total: "50" }, timeEstimate: 1,
    },
  });
}

/** Relay, answering only when told to. */
const relay = ((_url: string, init?: RequestInit) => new Promise<Response>((answer) => {
  asked.push({ amount: String((JSON.parse(String(init?.body)) as { amount: string }).amount), answer });
})) as unknown as typeof fetch;

async function convert(sponsored = true) {
  const seen: { api: ReturnType<typeof useConvert> | null } = { api: null };
  function Probe() {
    const api = seen.api = useConvert({ sources: ETH_SOURCES, agent: AGENT, gasSponsored: sponsored, defaultFrom: "", fetchImpl: relay, onLeave: (q) => left.push(q) });
    drawn.push({ typed: api.amount, priced: api.priced?.amountIn ?? null });
    return null;
  }
  await ui.render(createElement(Probe));
  return () => seen.api!;
}

describe("a conversion", () => {
  it("is without an amount, then asks, then has a price, and each is told apart", async () => {
    const api = await convert();
    assert.equal(api().phase, "no-amount");
    assert.equal(api().relayHref, null, "nothing to sign yet");
    await act(async () => api().leave());
    assert.equal(left.length, 0, "and so nothing to watch for");

    await act(async () => api().setAmountText("0.05"));
    assert.equal(api().phase, "loading");
    assert.equal(api().relayHref, null);
    await wait(430);
    assert.deepEqual(asked.map((a) => a.amount), ["50000000000000000"]);
    await act(async () => asked[0]!.answer(price(asked[0]!.amount)));
    await wait(0);
    assert.equal(api().phase, "ok");
    const link = new URL(api().relayHref!);
    assert.equal(link.searchParams.get("toAddress"), AGENT);
    assert.equal(link.searchParams.get("amount"), "0.05");
    assert.equal(api().gasAsk, null, "a sponsored agent is not asked for a fee");
    await act(async () => api().leave());
    assert.deepEqual(left.map((q) => q.amountIn), [50_000_000_000_000_000n]);

    await act(async () => api().setAmountText(""));
    assert.equal(api().phase, "no-amount");
    assert.equal(api().relayHref, null, "an emptied amount takes the link away with it");
  });

  it("never shows an answer for an older amount under a newer one", async () => {
    const api = await convert();
    await act(async () => api().setAmountText("0.05"));
    await wait(430);
    await act(async () => api().setAmountText("0.07"));
    await wait(430);
    assert.equal(asked.length, 2);
    // The first answer is late: the amount it is for is no longer on the page.
    await act(async () => asked[0]!.answer(price(asked[0]!.amount)));
    await wait(0);
    assert.equal(api().phase, "loading");
    assert.equal(api().priced, null);
    await act(async () => asked[1]!.answer(price(asked[1]!.amount)));
    await wait(0);
    assert.equal(api().priced!.amountIn, 70_000_000_000_000_000n);
    await act(async () => api().setAmountText("0.09"));
    assert.deepEqual(drawn.filter((d) => d.priced !== null && d.priced !== d.typed), [], "not even for one frame");
  });

  it("asks again when told to, after a refusal, and the old refusal is gone while it does", async () => {
    const api = await convert();
    await act(async () => api().setAmountText("0.05"));
    await wait(430);
    await act(async () => asked[0]!.answer(Response.json({ errorCode: "AMOUNT_TOO_LOW" }, { status: 400 })));
    await wait(0);
    assert.equal(api().phase, "error");
    assert.match((api().current as { reason: string }).reason, /below what Relay will convert/);
    assert.equal(api().relayHref, null);
    await act(async () => api().priceAgain());
    assert.equal(api().phase, "loading");
    await wait(430);
    assert.equal(asked.length, 2);
  });
});

describe("watching for the money", () => {
  let at = 1_000_000;
  async function watch(agent: string, cashUsdg: string | null) {
    const seen: { api: ReturnType<typeof useArrivalWatch> | null; note: ReturnType<typeof useArrival> | null } = { api: null, note: null };
    function Note({ api }: { api: ReturnType<typeof useArrivalWatch> }) {
      seen.note = useArrival({ watch: api.watch!, current: api.agentUsdg, now: () => at });
      return null;
    }
    function Probe({ agent: who, cash }: { agent: string; cash: string | null }) {
      const api = seen.api = useArrivalWatch({ agent: who, chainId: 4663, balances: { ethWei: "1", cashUsdg: cash, vaultUsdg: "0" }, now: () => at });
      if (!api.watch) seen.note = null;
      return api.watch ? createElement(Note, { api }) : null;
    }
    const show = (cash: string | null) => ui.render(createElement(Probe, { key: agent, agent, cash }));
    await show(cashUsdg);
    return { seen, show };
  }

  it("a plain USDG deposit can be watched for: any rise is the money, and a failed read is not a nothing", async () => {
    at = 1_000_000;
    const { seen, show } = await watch(AGENT, "5000000");
    const kind = () => seen.note!.arrival.kind;
    await act(async () => seen.api!.setWatch({ baseline: seen.api!.agentUsdg, minOut: 1n, openedAt: at }));
    assert.equal(kind(), "waiting");
    await show(null);
    assert.equal(kind(), "unread");
    assert.equal(seen.note!.lookOnRelay, null, "Relay knows nothing about our read");
    at += 16 * 60_000;
    await show("5000000");
    assert.equal(kind(), "late");
    assert.ok(seen.note!.lookOnRelay);
    await show("29800000");
    assert.deepEqual(seen.note!.arrival, { kind: "arrived", rise: 24_800_000n });
    assert.equal(seen.note!.settled, true);
    assert.equal(seen.note!.lookOnRelay, null);
    await act(async () => seen.api!.stopWatching());
    assert.equal(seen.api!.watch, null);
    assert.equal(ui.dom.window.sessionStorage.length, 0, "and the tab forgets it too");
  });

  it("one agent's deposit is never told of another", async () => {
    const first = await watch(AGENT, "5000000");
    await act(async () => first.seen.api!.setWatch({ baseline: 5_000_000n, minOut: 1n, openedAt: at }));
    const second = await watch(OTHER, "5000000");
    assert.equal(second.seen.api!.watch, null);
    const back = await watch(AGENT, "5000000");
    assert.equal(back.seen.api!.watch!.baseline, 5_000_000n);
  });
});
