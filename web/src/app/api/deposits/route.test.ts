/**
 * MONEY FROM ANOTHER NETWORK, asked of the real route with a Relay and a chain put together by hand, in the shapes of
 * Relay's own documents: whose address it is, that a wrong one is never shown, one address for two tabs, what a deposit is
 * called and when, and that the key stays where it is.
 */
import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import { CASH } from "@merrymen/core";
import { ACCOUNT_A, ACCOUNT_B, grantOf, openTestInstall, OWNER_A, OWNER_B, OWNER_NONE, type TestInstall } from "@/lib/route-testing";
import { isAddressOf, NETWORKS, networkOf, type DepositAnswer, type DepositRow } from "@/lib/deposit-networks";
import { DEPOSIT_SOURCES } from "@/lib/deposit-math";
import { quoteFor, readAddress } from "@/lib/relay-address";
import { parseRelayPrice, priceRequest } from "@/lib/relay-deposit";
import { getGrantStore } from "../../../../../worker/src/grant-store";

const KEY = "relay-key-for-a-test", WALLET = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM", WALLET2 = "7nYB5oUbdFGvZ1nVx4d6cGzJsHkRfqg5EoMNbWYbWfdo";
const hex = (n: number, long: number) => `0x${n.toString(16).padStart(long, "0")}`, tx = (n: number) => hex(n, 64);
type Bag = Record<string, any>;
interface Ask { url: string; key: string | null; body: Bag | null }
let arrivedIn: typeof import("@/lib/deposits").arrivedIn, GET: (r: Request) => Promise<Response>, POST: typeof GET, PRICE: typeof GET;
let it: TestInstall, asks: Ask[] = [], count = 0, bend: (answer: Bag) => void = () => {}, requests: Bag[] = [], receipts: Record<string, Bag> = {}, down = false, no = "SERVICE_UNAVAILABLE", now = 0, said: string[] = [];
const quoteAnswer = (b: Bag, address: string): Bag => {
  const net = networkOf(b.originChainId)!, usd = Number(BigInt(b.amount) / 10n ** BigInt(net.like.decimals)), out = String(Math.round((usd - 0.05) * 1e6));
  return {
    requestId: tx(9_000 + count), steps: b.indicativeQuote ? [] : [{ id: "deposit", kind: "transaction", depositAddress: { address, type: "open", depositor: null, depositTxHash: null, recoveryAddress: null } }],
    details: { recipient: b.recipient.toLowerCase(), timeEstimate: 1, currencyIn: { currency: { chainId: b.originChainId, address: b.originCurrency, decimals: net.like.decimals }, amount: b.amount }, currencyOut: { currency: { chainId: 4663, address: CASH.USDG.toLowerCase(), symbol: "USDG", decimals: 6 }, amount: out } },
    protocol: { v2: { orderData: { inputs: [{ payment: { chainId: "there" }, refunds: [{ chainId: "there", recipient: b.refundTo }, { chainId: "robinhood", recipient: b.recipient }] }], output: { payments: [{ recipient: b.recipient, currency: CASH.USDG }] } } } },
  };
};
const relay = async (url: string, init?: RequestInit): Promise<Response> => {
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  if (!url.startsWith("https://api.relay.link")) return Response.json((Array.isArray(body) ? body : [body]).map((r: Bag) => ({ jsonrpc: "2.0", id: r.id, result: r.method === "eth_getTransactionReceipt" ? receipts[r.params[0]] ?? null : "0x1" })));
  asks.push({ url, key: new Headers(init?.headers).get("x-api-key"), body }); if (down) return Response.json({ message: `no ${KEY}`, errorCode: no }, { status: 503 });
  if (url.endsWith("/currencies/v2")) return Response.json([["USDC", true], ["ETH", true], ["USDT", false], ["SCAM", true]].map(([symbol, verified]) => ({ chainId: body.chainIds[0], symbol, metadata: { verified } })));
  if (url.includes("/requests/v3?")) return Response.json({ requests });
  const answer = quoteAnswer(body, body.originChainId === NETWORKS.solana.chainId ? WALLET.replace(/M$/, "123456789ABCDEFG"[++count]!) : hex(0xd0_0000 + ++count, 40)); bend(answer); await new Promise((r) => setTimeout(r, 5)); return Response.json(answer);
};
before(async () => {
  it = await openTestInstall(["MERRYMEN_RELAY_KEY"]); const real = Date.now; mock.method(Date, "now", () => real() + now); mock.method(globalThis, "fetch", (u: unknown, i?: RequestInit) => relay(String(u), i)); for (const how of ["log", "info", "warn", "error"] as const) mock.method(console, how, (...a: unknown[]) => { said.push(a.map(String).join(" ")); });
  // Only now: how often one may ask is counted by the clock above.
  ({ GET, POST } = await import("./route")); ({ GET: PRICE } = await import("./price/route")); ({ arrivedIn } = await import("@/lib/deposits")); });
beforeEach(() => { it.hosted(true); process.env.MERRYMEN_RELAY_KEY = KEY; asks = []; bend = () => {}; requests = []; receipts = {}; down = false; no = "SERVICE_UNAVAILABLE"; now += 120_000; });
after(() => { mock.restoreAll(); it.close(); });

const look = async (as: `0x${string}` | null, network = "") => { const res = await GET(it.request(`/api/deposits${network && `?network=${network}`}`, as)); return { status: res.status, body: (await res.json()) as DepositAnswer & { code?: string } }; };
const make = async (as: `0x${string}` | null, body: unknown) => { const res = await POST(it.request("/api/deposits", as, { method: "POST", body: JSON.stringify(body) })); return { status: res.status, body: (await res.json()) as DepositAnswer & { code?: string } }; };
const move = async (tenant: `0x${string}`, account: string, over = {}) => { await getGrantStore("spot").put(tenant, grantOf(account as `0x${string}`, over)); };
/** A deposit as Relay lists it. */
const request = (n: number, address: string, account: string, status: string, over: Bag = {}, data: Bag = {}): Bag => ({
  id: tx(n), status, recipient: account, supersededByRequestId: null, depositAddress: { address, type: "open", depositTxHash: tx(n + 1) }, ...over,
  data: { failReason: null, refundFailReason: null, inTxs: [], outTxs: [], ...data, route: { quoted: { origin: { inputCurrency: { currency: { symbol: "USDC", chainId: 8453 }, amountFormatted: "50.0", amountUsd: "49.99" } }, destination: { outputCurrency: { amount: "49940000" } } } } },
});
const paid = (n: number) => ({ outTxs: [{ txHash: tx(n), chainId: 4663, status: "success" }] });
const receipt = (account: string, ...sums: number[]): Bag => ({ status: "0x1", type: "0x2", blockNumber: "0x1", transactionIndex: "0x0", logs: sums.map((s, i) => ({ address: CASH.USDG, logIndex: hex(i, 1), topics: ["0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", `0x${"0".repeat(24)}${"f7".repeat(20)}`, `0x${"0".repeat(24)}${account.slice(2)}`], data: tx(s) })) });
const quotes = () => asks.filter((a) => a.url.endsWith("/quote/v3") && !a.body!.indicativeQuote), lists = () => asks.filter((a) => a.url.includes("/requests/v3?"));

test("without the key, signed out, without an agent or on one's own machine: off, and nobody is asked", async () => {
  delete process.env.MERRYMEN_RELAY_KEY; assert.deepEqual((await look(OWNER_A, "base")).body, { on: false }); assert.deepEqual((await make(OWNER_A, { network: "base" })).body, { on: false });
  process.env.MERRYMEN_RELAY_KEY = KEY; for (const as of [null, OWNER_NONE]) { assert.deepEqual((await look(as)).body, { on: false }); assert.deepEqual((await make(as, { network: "base" })).body, { on: false }); }
  it.hosted(false); assert.deepEqual((await look(null)).body, { on: false }); assert.deepEqual(asks, []);
});

test("the address: for this owner's account and USDG on our chain, paid back to the wallet they are signed in with, made once", async () => {
  assert.equal((await look(OWNER_A, "base")).body.address, null, "looking makes none"); assert.deepEqual(quotes(), []);
  const [one, two] = await Promise.all([make(OWNER_A, { network: "base" }), make(OWNER_A, { network: "base" })]); assert.equal(one.status, 200); assert.ok(isAddressOf("evm", one.body.address!));
  assert.equal(one.body.address, two.body.address, "two tabs, one address"); assert.equal(one.body.account, ACCOUNT_A); assert.equal(one.body.refundTo, OWNER_A);
  const sent = quotes()[0]!; assert.equal(sent.key, KEY); assert.deepEqual([sent.body!.recipient, sent.body!.destinationChainId, sent.body!.destinationCurrency, sent.body!.refundTo, sent.body!.useDepositAddress], [ACCOUNT_A, 4663, CASH.USDG, OWNER_A, true]); assert.equal(sent.body!.strict, undefined);
  const before = quotes().length; for (const network of ["base", "arbitrum", "ethereum", "bnb"]) assert.equal((await make(OWNER_A, { network })).body.address, one.body.address, "one for every network of its kind"); assert.equal(quotes().length, before);
  assert.equal((await look(OWNER_A, "bnb")).body.address, one.body.address); const other = await make(OWNER_B, { network: "base" }); assert.notEqual(other.body.address, one.body.address); assert.equal(other.body.account, ACCOUNT_B);
  // Whoever names somebody else's wallet, account or receiver is not heard.
  assert.equal((await make(OWNER_A, { network: "base", refundTo: OWNER_B, account: ACCOUNT_B, recipient: ACCOUNT_B })).body.refundTo, OWNER_A);
});

test("a new account means a new address, and the old one is not shown any more", async () => {
  const old = (await make(OWNER_B, { network: "base" })).body.address, next = "0x00000000000000000000000000000000000000c3"; await move(OWNER_B, next);
  try {
    assert.equal((await look(OWNER_B, "base")).body.address, null); const fresh = await make(OWNER_B, { network: "base" }); assert.notEqual(fresh.body.address, old); assert.equal(fresh.body.account, next); assert.equal(quotes()[0]!.body!.recipient, next);
    await move(OWNER_B, next, { chainId: 46630 }); assert.deepEqual((await look(OWNER_B, "base")).body, { on: false }, "nor any for an account on the test network");
  } finally { await move(OWNER_B, ACCOUNT_B); }
  assert.equal((await look(OWNER_B, "base")).body.address, old, "and it was not mixed up with the other");
});

test("Solana asks for a wallet of one's own, whole, and lets it be put right", async () => {
  for (const refundTo of [undefined, "", "abc", OWNER_A, WALLET.slice(0, -3), "11111111111111111111111111111111", NETWORKS.solana.like.address]) { now += 10_000; assert.equal((await make(OWNER_A, { network: "solana", refundTo })).body.code, "deposits-no-wallet", String(refundTo)); }
  assert.deepEqual(quotes(), []); const one = await make(OWNER_A, { network: "solana", refundTo: ` ${WALLET} ` }); assert.equal(one.body.refundTo, WALLET); assert.ok(isAddressOf("solana", one.body.address!)); assert.equal(quotes()[0]!.body!.user, WALLET);
  now += 1_000; const two = await make(OWNER_A, { network: "solana", refundTo: WALLET2 }); assert.notEqual(two.body.address, one.body.address); assert.equal((await look(OWNER_A, "solana")).body.refundTo, WALLET2, "the last one that was chosen"); 
  now += 1_000; assert.equal((await make(OWNER_A, { network: "solana", refundTo: WALLET })).body.address, one.body.address, "and going back makes none");
});

test("one thing in Relay's answer that is not as it was asked for, and there is no address", async () => {
  const wrong: Record<string, (a: Bag) => void> = {
    "another receiver": (a) => { a.details.recipient = OWNER_B; }, "no receiver": (a) => { delete a.details.recipient; }, "another chain": (a) => { a.details.currencyOut.currency.chainId = 8453; }, "another coin": (a) => { a.details.currencyOut.currency.address = CASH.WETH; }, "other decimals": (a) => { a.details.currencyOut.currency.decimals = 18; },
    "from another network": (a) => { a.details.currencyIn.currency.chainId = 1; }, "with another coin": (a) => { a.details.currencyIn.currency.address = CASH.USDG; }, "the order pays somebody else": (a) => { a.protocol.v2.orderData.output.payments[0].recipient = OWNER_B; }, "the order pays another coin": (a) => { a.protocol.v2.orderData.output.payments[0].currency = CASH.WETH; },
    "paid back to somebody else": (a) => { a.protocol.v2.orderData.inputs[0].refunds[0].recipient = OWNER_B; }, "on another chain paid back to somebody else": (a) => { a.protocol.v2.orderData.inputs[0].refunds[1].recipient = OWNER_B; }, "for one deposit only": (a) => { a.steps[0].depositAddress.type = "strict"; }, "no address": (a) => { a.steps = []; }, "two addresses": (a) => { a.steps.push({ depositAddress: { address: hex(77, 40), type: "open" } }); },
    "not an address": (a) => { a.steps[0].depositAddress.address = "0x12"; }, "the account itself": (a) => { a.steps[0].depositAddress.address = a.details.recipient; }, "the coin itself": (a) => { a.steps[0].depositAddress.address = NETWORKS.base.like.address; },
  };
  const want = { network: NETWORKS.base, account: ACCOUNT_A, refundTo: OWNER_A }, right = () => quoteAnswer(quoteFor(want, 50), hex(5, 40)); assert.equal(readAddress(right(), want), hex(5, 40));
  for (const [what, how] of Object.entries(wrong)) { const a = right(); how(a); assert.equal(readAddress(a, want), null, what); }
  await move(OWNER_B, "0x00000000000000000000000000000000000000d4"); bend = wrong["another receiver"]!; const none = await make(OWNER_B, { network: "base" }); assert.equal(none.body.code, "deposits-none"); assert.equal(none.body.address, undefined);
  bend = () => {}; assert.equal((await look(OWNER_B, "base")).body.address, null, "nor was it kept"); assert.equal((await make(OWNER_B, { network: "base" })).status, 200); await move(OWNER_B, ACCOUNT_B);
});

test("a deposit is on its way until our own chain has it, and then it is here for good", async () => {
  const address = (await make(OWNER_A, { network: "base" })).body.address!, waiting = { ...request(1, address, ACCOUNT_A, "waiting"), depositAddress: { address, type: "open", depositTxHash: null } };
  const row = async (r: Bag[]) => { requests = r; now += 20_000; return (await look(OWNER_A, "base")).body.rows!; }, first = async (r: Bag) => (await row([r, waiting]))[0]!;
  assert.deepEqual(await row([waiting]), [], "the request an address was made with is no deposit"); assert.equal((await first(request(100, address, ACCOUNT_A, "depositing"))).state, "seen");
  const way = await first(request(100, address, ACCOUNT_A, "pending")); assert.deepEqual({ ...way, atMs: 0 }, { id: tx(100), state: "way", chainId: 8453, coin: "USDC", sum: "50.0", usd: 49.99, got: null, txIn: tx(101), txOut: null, backTo: OWNER_A, atMs: 0 } satisfies DepositRow);
  const done = request(100, address, ACCOUNT_A, "success", {}, paid(102)); assert.equal((await first(done)).state, "way", "Relay's word alone is not enough"); assert.equal((await first(done)).got, null);
  receipts[tx(102)] = { ...receipt(ACCOUNT_A, 49_940_000), status: "0x0" }; assert.equal((await first(done)).state, "way", "nor a transaction that was turned down"); receipts[tx(102)] = receipt(ACCOUNT_B, 49_940_000); assert.equal((await first(done)).state, "way", "nor one that paid somebody else");
  receipts[tx(102)] = receipt(ACCOUNT_A, 49_940_000); const here = await first(done); assert.deepEqual([here.state, here.got, here.txOut, here.atMs], ["here", 49.94, tx(102), way.atMs]);
  assert.deepEqual(await first(request(100, address, ACCOUNT_A, "refund")), here, "nothing changes it any more"); down = true; now += 20_000; assert.deepEqual((await look(OWNER_A, "base")).body.rows, [here], "Relay is silent: what was known is shown"); down = false;
  assert.deepEqual((await look(OWNER_B)).body.rows, [], "and nobody else sees it");
});

test("what went wrong is said, with where the money is; what is not this owner's is left out", async () => {
  const address = (await make(OWNER_A, { network: "base" })).body.address!, back = { outTxs: [{ txHash: tx(210), chainId: 8453, status: "success" }, { txHash: tx(211), chainId: 1, status: "success" }] };
  requests = [request(200, address, ACCOUNT_A, "refund", {}, back), request(220, address, ACCOUNT_A, "failure"), request(230, address, ACCOUNT_A, "failure", {}, { refundFailReason: "REFUND_RECIPIENT_BLOCKED" }), request(240, address, ACCOUNT_B, "pending"), request(250, hex(3, 40), ACCOUNT_A, "pending"), request(260, address, ACCOUNT_A, "pending", { supersededByRequestId: tx(1) }), request(270, address, ACCOUNT_A, "sleeping"),
    request(280, address, ACCOUNT_A, "failure", {}, { failReason: "AMOUNT_TOO_LOW_TO_REFUND" }), request(290, address, ACCOUNT_A, "failure", {}, { refundFailReason: "NEGATIVE_NEW_AMOUNT_AFTER_FEES" })];
  now += 20_000; const rows = (await look(OWNER_A, "base")).body.rows!.filter((r) => r.state !== "here"); assert.deepEqual(rows.map((r) => [r.id, r.state, r.txOut]).sort(), [[tx(200), "back", tx(210)], [tx(220), "held", null], [tx(230), "stuck", null], [tx(280), "little", null], [tx(290), "little", null]]);
});

test("a deposit is as old as its sending, not as our first look at it, and never from tomorrow", async () => {
  const address = (await make(OWNER_A, { network: "base" })).body.address!, at = Math.floor(Date.now() / 1000) - 86_400;
  requests = [request(400, address, ACCOUNT_A, "pending", {}, { inTxs: [{ txHash: tx(401), timestamp: at }] }), request(410, address, ACCOUNT_A, "pending", {}, { inTxs: [{ txHash: tx(411), timestamp: at + 9 * 86_400 }] })];
  now += 20_000; const rows = (await look(OWNER_A, "base")).body.rows!, of = (n: number) => rows.find((r) => r.id === tx(n))!.atMs; assert.equal(of(400), at * 1000); assert.ok(of(410) <= Date.now());
});

test("one transaction with two payments: a deposit takes the one of its own sum, and where none is, it is not claimed", () => {
  const log = (r: Bag) => ({ ...r, status: "success" }) as never; assert.equal(arrivedIn(log(receipt(ACCOUNT_A, 5, 7)), ACCOUNT_A, 7n), 7n); assert.equal(arrivedIn(log(receipt(ACCOUNT_A, 5, 7)), ACCOUNT_A, 12n), null); assert.equal(arrivedIn(log(receipt(ACCOUNT_A, 5)), ACCOUNT_A, 7n), 5n); assert.equal(arrivedIn(log(receipt(ACCOUNT_A)), ACCOUNT_A, null), null);
  assert.equal(arrivedIn(log({ logs: receipt(ACCOUNT_A, 5).logs.map((l: Bag) => ({ ...l, address: CASH.WETH })) }), ACCOUNT_A, 5n), null);
});

test("many tabs ask Relay once; a page that only shows the list asks seldom; nobody waits for a silent Relay", async () => {
  await make(OWNER_A, { network: "base" }); asks = []; await Promise.all(Array.from({ length: 6 }, () => look(OWNER_A, "base"))); const addresses = new Set(lists().map((a) => new URL(a.url).searchParams.get("depositAddress"))); assert.equal(lists().length, addresses.size, "once for each address");
  asks = []; now += 20_000; await look(OWNER_A); assert.deepEqual(lists(), []); now += 40_000; await look(OWNER_A); assert.equal(lists().length, addresses.size); assert.ok(lists().every((a) => a.key === KEY));
});

test("coins, smallest sum, time and cost are Relay's, asked once for everybody, and what it does not say is missing", async () => {
  now += 7 * 3_600_000; const { terms } = (await look(OWNER_A, "arbitrum")).body; assert.deepEqual(terms, { coins: ["USDC", "ETH"], leastUsd: 2, ofUsd: 50, comesUsd: 49.95, seconds: 1 });
  asks = []; await look(OWNER_B, "arbitrum"); assert.equal(asks.filter((a) => !a.url.includes("/requests/")).length, 0); down = true; const dark = (await look(OWNER_A, "ethereum")).body; assert.equal(dark.on, true); assert.ok(!dark.terms?.coins && !dark.terms?.comesUsd && !dark.terms?.leastUsd, JSON.stringify(dark.terms));
});

const price = async (as: `0x${string}` | null, q = "source=eth-base&amount=20000000000000000") => { const res = await PRICE(it.request(`/api/deposits/price?${q}`, as)); return { status: res.status, body: (await res.json()) as Bag }; };
test("a price: for the session's own account, only asked and never made, and read by the page as it was asked for", async () => {
  const source = DEPOSIT_SOURCES["eth-base"], amount = 20_000_000_000_000_000n, eth = { chainId: 8453, address: source.currency, symbol: "ETH", decimals: 18 };
  bend = (a) => { Object.assign(a, { fees: { execution: { usd: "-0.02", amount: "5000" }, swap: { usd: "0", amount: "0" }, platform: { usd: "-0.03", amount: "10000" }, app: { usd: "0", amount: "0" }, sponsored: { usd: "0", amount: "0" }, currency: eth }, originGas: { currency: eth, amount: "2100", amountUsd: "0.00007" } }); Object.assign(a.details, { slippageTolerance: { total: "50" }, totalImpact: null }); a.details.currencyIn = { currency: eth, amount: String(amount), amountUsd: null }; Object.assign(a.details.currencyOut, { amount: "35850921", minimumAmount: "35671666" }); };
  const { body } = await price(OWNER_A, "source=eth-base&amount=20000000000000000&recipient=0x1"), sent = asks[0]!; assert.equal(asks.length, 1); assert.equal(sent.key, KEY); assert.deepEqual(sent.body, { ...priceRequest(source, amount, ACCOUNT_A), indicativeQuote: true });
  assert.deepEqual(Object.keys(body.price).sort(), ["details", "fees", "originGas"]); const read = parseRelayPrice(body.price, { source, amount, agent: ACCOUNT_A }); assert.ok(read.ok);
  assert.deepEqual([read.quote.expectedOut, read.quote.minOut, read.quote.sourceNetworkFee, read.quote.impactPercent, read.quote.amountInUsd], [35_850_921n, 35_671_666n, 2_100n, null, null]); assert.deepEqual(read.quote.fees.map((f) => [f.kind, f.amount]), [["relay", 15_000n], ["network", 2_100n]]);
  assert.equal(parseRelayPrice(body.price, { source, amount, agent: ACCOUNT_B }).ok, false, "nor is it anybody else's");
});
test("no price: off without a key or an account, a refusal by its code alone, and nothing where nobody answered", async () => {
  for (const as of [null, OWNER_NONE]) assert.deepEqual((await price(as)).body, { on: false }); delete process.env.MERRYMEN_RELAY_KEY; assert.deepEqual((await price(OWNER_A)).body, { on: false }); process.env.MERRYMEN_RELAY_KEY = KEY;
  for (const q of ["", "source=eth-moon&amount=1", "source=toString&amount=1", "source=eth-base&amount=0", "source=eth-base&amount=-1", "source=eth-base&amount=0.1"]) assert.equal((await price(OWNER_A, q)).status, 400, q); assert.deepEqual(asks, []);
  down = true; now += 60_000; assert.deepEqual((await price(OWNER_A)).body, { on: true, price: null }); no = "AMOUNT_TOO_LOW"; assert.deepEqual((await price(OWNER_A)).body, { on: true, price: { errorCode: "AMOUNT_TOO_LOW" } });
});
test("whoever types sums all day leaves an address for somebody else", async () => {
  await move(OWNER_B, "0x00000000000000000000000000000000000000e5"); const all = await Promise.all([OWNER_A, OWNER_B].flatMap((as) => Array.from({ length: 14 }, () => price(as)))); assert.equal(all.filter((a) => a.status === 429).length, 4); assert.equal(asks.length, 20); assert.equal((await make(OWNER_B, { network: "base" })).status, 200); await move(OWNER_B, ACCOUNT_B);
});

test("the key is in no answer and in no log", async () => {
  down = true; const all = JSON.stringify([await look(OWNER_A, "base"), await make(OWNER_A, { network: "solana", refundTo: "So11111111111111111111111111111111111111112" }), await make(OWNER_A, {}), await price(OWNER_A), said]); assert.ok(!all.includes(KEY)); assert.ok(said.some((s) => s.includes("Relay answered /requests/v3 with 503")), "though that it refused is said");
});
