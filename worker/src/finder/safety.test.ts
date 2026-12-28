import assert from "node:assert/strict";
import test from "node:test";
import { brotliDecompressSync } from "node:zlib";
import { decodeFunctionData, encodeFunctionResult, multicall3Abi, type Hex } from "viem";
import { base58Decode, base58Encode, CHAINS } from "../../../packages/core/src/ids";
import { UNISWAP } from "../../../packages/core/src/protocols";
import { CASH } from "../../../packages/core/src/tokens";
import { poolId } from "../venues/uniswap-v4";
import { Service } from "./ask";
import { borrows, codeShape, pointsTo, READ, whatItLets } from "./coin-code";
import type { FinderCtx } from "./parts";
import { FAILED, Line, Refused, type Call } from "./rpc";
import { SafetyReader, type CoinToCheck } from "./safety";
import { blocksOf, checkRobinhood, shareOf, trySales } from "./safety-robinhood";
import { checkSolana, mintSays, poolSays, trySale } from "./safety-solana";

const addr = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as const, w = (n: number | bigint) => BigInt.asUintN(256, BigInt(n)).toString(16).padStart(64, "0"), data = (...n: (number | bigint)[]) => `0x${n.map(w).join("")}`;
const USDG = CASH.USDG.toLowerCase(), COIN = addr(0xc1), OWNER = addr(0xee), META = "a2".padEnd(100, "0") + "0033";

test("two coins of the same code have one shape, whatever they carry in the places named, and nowhere else", () => {
  const code = (own: number, meta = META, asks = 5) => `0x6001${"7f" + w(own)}${"7f" + w(asks)}00${meta}`;
  assert.equal(codeShape(code(1), [2]), codeShape(code(2), [2]));
  assert.notEqual(codeShape(code(1), [2]), codeShape(code(1, META, 6), [2]), "another address that it asks is another code");
  assert.notEqual(codeShape(code(1)), codeShape(code(2)));
  assert.equal(codeShape(code(1)), codeShape(code(1, `a3${META.slice(2)}`)), "the compiler's note does not count");
  assert.notEqual(codeShape(code(1)), codeShape(`0x6002${code(1).slice(6)}`), "another small number is another code");
});

test("code nobody has read is not known, however harmless it looks", () => {
  const plain = { code: "0x60016002", kept: null, owner: null };
  assert.deepEqual([whatItLets(plain).mint[0], whatItLets(plain).stop[0]], ["unknown", "unknown"]);
  // mint(address,uint256) and pause(), as a contract compares them.
  const has = { code: "0x6340c10f1914638456cb5914", kept: null, owner: OWNER };
  assert.deepEqual([whatItLets(has).mint[0], whatItLets(has).stop[0]], ["yes", "yes"]);
  for (const owner of [null, addr(0), addr(0xdead)]) assert.deepEqual([whatItLets({ ...has, owner }).mint[0], whatItLets({ ...has, owner }).stop[0]], ["unknown", "unknown"], "nobody in charge, or nobody known");
  // The same four letters as a mere number are no function.
  assert.equal(whatItLets({ code: "0x6340c10f1900", kept: null, owner: OWNER }).mint[1], "its code is not one that was read");
  for (const kept of [[true, false, true], [false, true, false]]) assert.equal(whatItLets({ ...plain, kept }).stop[0], "yes", "its code can be replaced");
  assert.equal(whatItLets({ ...plain, kept: [true, false, false] }).stop[0], "unknown");
});

/** The code of a launchpad's coin as it lies on the chain, with what is each coin's own set to nothing. */
const PONS = brotliDecompressSync(Buffer.from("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", "base64")).toString("hex");
test("a launchpad's coin that asks somebody else's exchange about each move is a trap, not known code", () => {
  const says = (code: string) => { const s = whatItLets({ code: `0x${code}`, kept: null, owner: null }); return [s.mint[0], s.stop[0]]; }, exchange = `7f${w(BigInt(UNISWAP.v3Factory))}`;
  assert.deepEqual(says(PONS), ["no", "no"]);
  assert.deepEqual(says(PONS.replace(`7f${w(0)}`, `7f${w(BigInt(OWNER))}`)), ["no", "no"], "another maker is the same code");
  assert.equal(PONS.split(exchange).length, 4);
  assert.deepEqual(says(PONS.replaceAll(exchange, `7f${w(BigInt(OWNER))}`)), ["unknown", "unknown"]);
  assert.deepEqual(says(PONS.replace(exchange, `7f${w(BigInt(OWNER))}`)), ["unknown", "unknown"], "one place is enough");
});
test("a coin made from shared code: before it has begun somebody may still make all of it", async () => {
  READ.push({ name: "shared", shapes: [codeShape("0x60016002")], begins: true });
  const shared = addr(0xd0), begun = async (slot: string | null) => {
    const at = (a: string) => (a === shared ? "0x60016002" : `0x3d3d3d3d363d3d37363d73${shared.slice(2)}5af43d3d93803e602a57fd5bf3`);
    const line = { now: async (calls: readonly Call[]) => calls.map(([m, p]) => (m === "eth_getCode" ? at(p[0] as string) : null)), ride: async (calls: Call[]) => calls.map(([m]) => (m === "eth_getStorageAt" ? slot : data(BigInt(OWNER)))) };
    return (await checkRobinhood(line, [{ id: 1, address: addr(0xd1), creator: null, pool: null }], 2000)).find((x) => x.fact === "mint")?.answer;
  };
  try { assert.deepEqual([await begun(data(2)), await begun(data(0)), await begun(null)], ["no", "unknown", undefined]); } finally { READ.pop(); }
});

test("a pointer to other code, and code that borrows", () => {
  assert.equal(pointsTo(`0x363d3d373d3d3d363d73${OWNER.slice(2)}5af43d82803e903d91602b57fd5bf3`), OWNER);
  assert.equal(pointsTo("0x6001"), null);
  assert.equal(pointsTo(`0x363d3d373d3d3d363d73${OWNER.slice(2)}5af4506000600060006000`), null, "what stands behind the pointer has the last word");
  assert.equal(borrows("0x60f400"), false, "a number is no instruction");
  assert.equal(borrows("0x6001f4"), true);
});

test("how much of a pool one position holds at today's price", () => {
  const pos = { low: -100, high: 100, liquidity: 90 };
  assert.equal(shareOf(0, 100, pos), 0.9);
  assert.equal(shareOf(100, 100, pos), null, "beside the price it is not in the pool now");
  assert.equal(shareOf(0, 0, pos), null);
});

// ── the try-out ──────────────────────────────────────────────────────────────

const v3 = (id: number, address: string): CoinToCheck => ({ id, address, creator: null, pool: { address: addr(0xa0 + id), venue: "uniswap-v3", quote: USDG, fee: 0.003, hook: null, spacing: 60, coinFirst: true } });
const block = (number: number, time: number, calls: [boolean, bigint?][]) => ({ number: `0x${number.toString(16)}`, timestamp: `0x${time.toString(16)}`, calls: calls.map(([ok, out]) => ({ status: ok ? "0x1" : "0x0", returnData: out === undefined ? "0x" : data(out) })) });
/** A chain that buys 500 coins for ten dollars; `sale` says what the sale does. */
function market(sale: (coin: string) => "ok" | "refused" | "nothing" | "silent" | "other", buys = true) {
  const asked: { method: string; at: unknown; who: string[] }[] = [];
  return { asked, now: async (calls: readonly Call[]) => calls.map(([method, p]) => {
    const { blockStateCalls: b } = p[0] as { blockStateCalls: { calls: { to: string; from: string }[] }[] };
    asked.push({ method, at: p[1], who: [...new Set(b.flatMap((x) => x.calls.map((c) => c.from)))] });
    const coin = b[0]!.calls.at(-1)!.to, got = 500n, first = (n: number) => block(100, 1000, [[true], [buys], [true, n ? BigInt(n) : 0n]]);
    if (b.length === 1) return [first(buys ? 500 : 0)];
    const how = sale(coin);
    if (how === "silent") return null;
    const back = how === "ok" ? 9_700_000n : 0n;
    return [first(how === "other" ? 499 : Number(got)), block(101, 1060, [[true, 5n], [true], [how !== "refused"], [true, 5n + back]])];
  }) };
}
test("a coin is bought and sold again in one breath, on the block where it was bought", async () => {
  const line = market(() => "ok"), got = await trySales(line, [v3(1, COIN)], null);
  assert.deepEqual(got.get(1), ["yes", "97% came back"]);
  assert.deepEqual(line.asked.map((a) => [a.method, a.at]), [["eth_simulateV1", "latest"], ["eth_simulateV1", "0x63"]]);
  await trySales(line, [v3(1, COIN)], null);
  const who = line.asked.map((a) => a.who);
  assert.deepEqual([who[0], who[2]], [who[1], who[3]], "the same one sells who bought");
  assert.notDeepEqual(who[0], who[2], "and the next time it is somebody else: a coin could let one known address sell");
});
test("a refused sale is a no, and only a no", async () => {
  assert.equal((await trySales(market(() => "refused"), [v3(1, COIN)], null)).get(1)![0], "no");
  assert.deepEqual((await trySales(market(() => "nothing"), [v3(1, COIN)], null)).get(1), ["no", "0% came back"]);
  assert.equal((await trySales(market(() => "ok", false), [v3(1, COIN)], null)).get(1)![0], "unknown", "who could not buy has not tried to sell");
  for (const how of ["silent", "other"] as const) assert.equal((await trySales(market(() => how), [v3(1, COIN)], null)).size, 0, "no answer is no answer");
});
test("one bad coin spoils nobody's try-out, and a pool of another kind is not known", async () => {
  const bad = addr(0xbad), got = await trySales(market((c) => (c === bad ? "refused" : "ok")), [v3(1, COIN), v3(2, bad), { ...v3(3, addr(0xc3)), pool: { ...v3(3, COIN).pool!, venue: "aerodrome" } }, { ...v3(4, addr(0xc4)), pool: null }], null);
  assert.deepEqual([1, 2, 3, 4].map((i) => got.get(i)![0]), ["yes", "no", "unknown", "unknown"]);
  assert.equal((await trySales(market(() => "ok"), [{ ...v3(5, COIN), pool: { ...v3(5, COIN).pool!, quote: CASH.WETH.toLowerCase() } }], null)).get(5)![0], "unknown", "without a price of ether nobody knows what ten dollars are");
});
test("the sale is tried in the pool agents go through, unless next to nothing is in it", async () => {
  const main = v3(1, COIN), inPool = async (way: CoinToCheck["way"]) => {
    const fees = new Set<string>(), line = market(() => "ok"), now = line.now;
    await trySales({ now: (calls) => { fees.add(JSON.stringify(calls).includes("2710".padStart(64, "0")) ? "1%" : "0.3%"); return now(calls); } }, [{ ...main, way }], null);
    return [...fees];
  }, way = { pool: addr(0xb1), fee: 0.01, quote: USDG, sizeUsd: 30_000, madeAt: null };
  assert.deepEqual([await inPool(way), await inPool({ ...way, sizeUsd: 6 }), await inPool({ ...way, sizeUsd: null }), await inPool(null), await inPool(undefined)], [["1%"], ["0.3%"], ["0.3%"], ["0.3%"], ["0.3%"]]);
});
test("the chain's answer must have the shape that was asked for", () => {
  assert.equal(blocksOf([block(1, 1, [[true]])], [2]), null);
  assert.equal(blocksOf([{ number: "0x1", timestamp: "0x1", calls: [{}] }], [1]), null);
  assert.equal(blocksOf([block(1, 1, [[true, 7n]])], [1])![0]!.calls[0]!.out, 7n);
});

const HOOK = "0xe5e702641ea86f4ae6cc3cdaed2b886f976be044", LOCKER = "0x267444d099b10fb5ed7c3cc7b7c767adca574952";
test("a launchpad's lock: the position must be the locker's, in this very pool, and nearly all of it", async () => {
  const key = { currency0: addr(0), currency1: COIN, fee: 10_000, tickSpacing: 200, hooks: HOOK } as const, id = poolId(key), coin: CoinToCheck = { id: 1, address: COIN, creator: null, pool: { address: id, venue: "uniswap-v4", quote: addr(0), fee: 0.01, hook: HOOK, spacing: 200, coinFirst: false } };
  const ask = async (over: { owner?: string; pool?: string; mine?: number; token?: number; silent?: boolean } = {}) => {
    const said = (to: string, d: string): string | null => {
      if (to === LOCKER) return data(over.token ?? 7);
      if (to === UNISWAP.v4StateView.toLowerCase()) return d.startsWith("0xc815641c") ? data(1n, 0) : over.silent ? null : data(1000);
      if (to === UNISWAP.v4PositionManager.toLowerCase()) return d.startsWith("0x6352211e") ? data(BigInt(over.owner ?? LOCKER)) : d.startsWith("0x1efeed33") ? data(over.mine ?? 990) : `${(over.pool ?? id).slice(0, 52)}${"0186a0"}${"fe7960"}00`;
      return null;
    };
    const line = { now: async (calls: readonly Call[]) => calls.map(() => null), ride: async (calls: Call[]) => calls.map(([, p]) => {
      const { data: d } = p[0] as { data: Hex };
      if (!d.startsWith("0x82ad56cb")) return null;
      const asks = decodeFunctionData({ abi: multicall3Abi, data: d }).args![0] as readonly { target: string; callData: string }[];
      return encodeFunctionResult({ abi: multicall3Abi, functionName: "aggregate3", result: asks.map((a) => { const x = said(a.target.toLowerCase(), a.callData); return { success: x !== null, returnData: (x ?? "0x") as Hex }; }) });
    }) };
    return (await checkRobinhood(line, [coin], 2000)).find((x) => x.fact === "lock");
  };
  assert.deepEqual([(await ask())!.answer, (await ask())!.value], ["yes", "99% locked by its launchpad"]);
  assert.equal((await ask({ mine: 400 }))!.answer, "no");
  assert.equal((await ask({ owner: OWNER }))!.answer, "unknown");
  assert.equal((await ask({ pool: `0x${w(5)}` }))!.answer, "unknown", "a position somewhere else");
  assert.equal((await ask({ token: 0 }))!.answer, "unknown");
  assert.equal(await ask({ silent: true }), undefined, "half an answer is none");
});

// ── Solana ───────────────────────────────────────────────────────────────────

const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", key = (n: number) => base58Encode(new Uint8Array(32).fill(n)), SOLCOIN = key(7);
const mint = (info: object, owner = TOKEN) => ({ owner, data: { parsed: { type: "mint", info: { mintAuthority: null, freezeAuthority: null, supply: "0", ...info } } } });
test("a Solana coin: who can make more of it, stop it or tax it", () => {
  const says = (info: object) => { const s = mintSays(mint(info))!; return [s.mint[0], s.stop[0]]; }, ext = (extension: string, state: object) => ({ extensions: [{ extension, state }] });
  assert.deepEqual(says({}), ["no", "no"]);
  assert.deepEqual(says({ mintAuthority: key(1), freezeAuthority: key(1) }), ["yes", "yes"]);
  assert.deepEqual(says(ext("tokenMetadata", {})), ["no", "no"]);
  assert.deepEqual(says(ext("transferFeeConfig", { newerTransferFee: { transferFeeBasisPoints: 300 } })), ["no", "yes"]);
  assert.deepEqual(says(ext("permanentDelegate", { delegate: key(2) })), ["no", "yes"]);
  assert.deepEqual(says(ext("transferHook", { authority: key(2), programId: null })), ["no", "yes"]);
  assert.deepEqual(says(ext("somethingNew", {})), ["unknown", "unknown"]);
  assert.equal(mintSays(null), null);
  assert.equal(mintSays(mint({}, key(9))), null, "not a coin of the two programs we know");
});
const PUMP = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA", pool = (made: bigint, coin = SOLCOIN) => { const b = Buffer.alloc(300); b.set(base58Decode(coin)!, 43); b.set(base58Decode(key(8))!, 107); b.writeBigUInt64LE(made, 203); return { owner: PUMP, data: [b.toString("base64"), "base64"] }; };
test("a pool's account must hold the coin before it is believed", () => {
  assert.deepEqual(poolSays(pool(100n), SOLCOIN), { shares: { mint: key(8), made: 100n, locker: false } });
  assert.deepEqual(poolSays(pool(100n, key(3)), SOLCOIN), {});
  assert.deepEqual(poolSays({ ...pool(100n), owner: key(4) }, SOLCOIN), {});
  assert.equal(poolSays(null, SOLCOIN), null);
});
test("a pool whose shares are burnt is locked; one whose shares lie in wallets is not known", async () => {
  const run = async (left: string) => {
    let i = 0;
    const answers = [[mint({})], [pool(1000n)], [mint({ supply: left }), null]], rpc = new Service("Solana", 0, {}, (async () => new Response(JSON.stringify({ result: { value: answers[i++] } }))) as typeof fetch);
    return (await checkSolana(rpc, "http://sol", [{ id: 1, address: SOLCOIN, creator: null, pool: { address: key(5), venue: "pumpswap", quote: key(6), fee: null, hook: null, spacing: null, coinFirst: true } }])).find((x) => x.fact === "lock")!;
  };
  assert.deepEqual([(await run("50")).answer, (await run("50")).value], ["yes", "95% burnt"]);
  assert.equal((await run("900")).answer, "unknown");
});
test("ten dollars there and back at Jupiter", async () => {
  const run = (there: [number, object], back: [number, object] = [500, {}]) => { let i = 0; return trySale(new Service("Jupiter", 0, {}, (async () => { const [status, body] = [there, back][i++]!; return new Response(JSON.stringify(body), { status }); }) as typeof fetch), SOLCOIN); };
  assert.deepEqual(await run([200, { outAmount: "500" }], [200, { outAmount: "9800000" }]), ["yes", "98% would come back"]);
  assert.equal((await run([200, { outAmount: "500" }], [200, { outAmount: "2000000" }]))![0], "no");
  assert.equal((await run([200, { outAmount: "500" }], [400, { errorCode: "NO_ROUTES_FOUND" }]))![0], "no");
  assert.equal((await run([400, { errorCode: "TOKEN_NOT_TRADABLE" }]))![0], "unknown", "who could not buy has not tried to sell");
  assert.equal(await run([200, { outAmount: "500" }], [400, { error: "something else" }]), null);
});

// ── whose turn it is ─────────────────────────────────────────────────────────

test("a coin that breaks what is asked of it has answered; only silence is none", async () => {
  const said = ["execution reverted", "invalid opcode: INVALID", "invalid jump destination", "stack underflow (0 <=> 1)", "service busy"];
  const line = new Line([{ url: "http://rh", bundle: 9, span: 1, far: false }], 0, (async () => new Response(JSON.stringify(said.map((message, id) => ({ id, error: { message } }))))) as typeof fetch);
  assert.deepEqual(await line.now(said.map((): Call => ["eth_call", []])), [FAILED, FAILED, FAILED, FAILED, null]);
});

/** The reader beside a store that is only a list. The made-up clock goes on by itself where `go` says so. */
function round(by: ConstructorParameters<typeof SafetyReader>[0], line: object = {}) {
  let now = 1_790_000_000;
  const coins: { id: number; chain: string; address: string }[] = [], kept = new Map<number, Map<string, number>>();
  const db = { exec: async () => {}, prepare: (sql: string) => ({
    get: async () => ({ block: 1, hash: "0x1", at: now, since: now, ethUsd: 2000 }),
    run: async (x: string) => { if (/INSERT INTO coin_safety/.test(sql)) for (const f of JSON.parse(x)) (kept.get(f.coinId) ?? kept.set(f.coinId, new Map()).get(f.coinId)!).set(f.fact, f.checkedAt); },
    all: async () => (/FROM coin_now n JOIN coin c/.test(sql) ? coins.map((c) => { const f = kept.get(c.id); return { ...c, creator: null, pool: null, holders: null, maker_at: null, facts: f?.size ?? 0, oldest: f ? Math.min(...f.values()) : null, sell_at: f?.get("sell") ?? null }; }) : []),
  }) };
  const reader = new SafetyReader(by, () => now), ctx = { db, write: (fn: (d: typeof db) => unknown) => fn(db), say: () => {}, line: { far: async () => [], ...line } } as unknown as FinderCtx;
  return { coins, kept, get now() { return now; }, pass: async (s = 4) => { await reader.pass(ctx).catch(() => {}); now += s; } };
}
/** A service without its pauses. */
const quick = (say: (u: string, body: any) => unknown) => { const count = { asked: 0 }, one = async (u: string, body?: unknown) => { count.asked++; return { status: 200, body: say(u, body), at: 0 }; }; return { count, s: { resting: false, get: one, post: one } as unknown as Service }; };
const none = () => quick(() => ({})).s, SOLANA = CHAINS.solana, ROBINHOOD = CHAINS.robinhood;

test("Solana's answers are read again in time, however many new coins come meanwhile", async () => {
  const chain = quick((_u, q) => ({ result: { value: q.params[0].map(() => mint({})) } })), t = round({ rpc: chain.s, rpcUrl: "http://sol", jupiter: none(), gecko: none() });
  t.coins.push({ id: 1, chain: SOLANA, address: SOLCOIN });
  let oldest = 0, n = 1;
  const from = t.now;
  while (t.now - from < 7200) {
    if (t.now - from >= n * 300) t.coins.push({ id: ++n, chain: SOLANA, address: key(n) });
    await t.pass();
    oldest = Math.max(oldest, t.now - (t.kept.get(1)?.get("mint") ?? 0));
  }
  assert.ok(oldest <= 640, `an answer was ${oldest} s old`);
  assert.ok(chain.count.asked <= 130, "and the chain is asked once a minute at most");
  assert.equal([...t.kept.values()].filter((f) => f.has("mint")).length, n);
});
test("a refused hundred holds up nobody else, and comes again", async () => {
  const bad = key(1), chain = quick((_u, q) => { if (q.params[0].includes(bad)) throw new Refused("no"); return { result: { value: q.params[0].map(() => mint({})) } }; }), t = round({ rpc: chain.s, rpcUrl: "http://sol", jupiter: none(), gecko: none() });
  for (let i = 1; i <= 250; i++) t.coins.push({ id: i, chain: SOLANA, address: key(i) });
  for (let i = 0; i < 4; i++) await t.pass();
  assert.deepEqual([t.kept.has(1), t.kept.has(101), t.kept.has(250)], [false, true, true]);
  const before = chain.count.asked;
  for (let i = 0; i < 20; i++) await t.pass();
  assert.equal(chain.count.asked, before + 1);
});
test("coins that never answer do not keep the others from being asked", async () => {
  const asked = new Map<string, number>(), mute = new Set<string>(), t = round({ rpc: none(), jupiter: none(), gecko: none() }, {
    now: async (calls: readonly Call[]) => calls.map(() => "0x60016002"),
    ride: async (calls: Call[]) => calls.map(([, p]) => { const { to } = p[0] as { to: string }; asked.set(to, (asked.get(to) ?? 0) + 1); return mute.has(to) ? null : FAILED; }),
  });
  for (let i = 1; i <= 40; i++) { t.coins.push({ id: i, chain: ROBINHOOD, address: addr(i) }); if (i <= 10) mute.add(addr(i)); }
  for (let i = 0; i < 900; i++) await t.pass();
  assert.ok(t.coins.slice(10).every((c) => t.kept.get(c.id)?.size === 4 && asked.get(c.address)! >= 2), "every good one has its four answers, more than once");
  assert.ok(t.coins.slice(0, 10).every((c) => asked.get(c.address)! >= 2 && asked.get(c.address)! <= 6), `the silent ones are asked now and then: ${asked.get(addr(1))} times in an hour`);
});
test("a service that is left alone puts off nobody who was not asked", async () => {
  for (const [who, chain] of [["gecko", ROBINHOOD], ["jupiter", SOLANA]] as const) {
    let sent = 0;
    const refuses = new Service("Somebody", 0, {}, (async () => { sent++; return new Response("", { status: 429, headers: { "retry-after": "60" } }); }) as typeof fetch), urls: string[] = [], by = { rpc: none(), jupiter: none(), gecko: none(), [who]: refuses }, t = round(by, { now: async () => { throw new Refused("no"); }, ride: async () => { throw new Refused("no"); } });
    for (let i = 1; i <= 30; i++) t.coins.push({ id: i, chain, address: chain === SOLANA ? key(i) : addr(i) });
    for (let i = 0; i < 20; i++) await t.pass(1);
    assert.equal(sent, 1);
    by[who] = quick((u) => (urls.push(u), {})).s;
    await t.pass(1);
    assert.ok(urls[0]!.includes(t.coins[1]!.address), `${who}: only the one that was asked steps aside`);
    for (let i = 0; i < 80; i++) await t.pass(1);
    assert.ok(urls.some((u) => u.includes(t.coins[0]!.address)), "and it comes again");
  }
});
