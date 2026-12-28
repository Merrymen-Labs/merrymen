/**
 * The way to the copy. A contract's "no" comes back in the words of a real node, and four things do not go straight on:
 * the price of gas is the network's fee and nothing on top of it; eth_simulateV1, which Hardhat does not know, is answered here; a read that sets itself no limit gets one, for the copy
 * records every step of it; and no coin was launched lately, for each of dozens would be read slot by slot while the
 * coins of the run wait. Reads go one after the other: the copy works that way anyhow, and the records of twenty at
 * once are gigabytes.
 */
import { createServer, type Server } from "node:http";
import { concatHex, createPublicClient, http, numberToHex, size, type Address, type Hex, type PublicClient } from "viem";
import { UNISWAP } from "../../packages/core/src/index";
import { robinhoodChain } from "../../packages/core/src/chain";
import { PONS_V2_FACTORY } from "../src/venues/pons";
import { listen, push, readBody } from "./source";

/** Twice what a quote through two living pools uses. One that walks through all of an empty pool ends here, and a price asked for in twenty pools at once comes within the worker's ten seconds. */
const QUOTE_GAS = 500_000n, READ_GAS = 3_000_000n;
const QUOTERS = new Set<string | undefined>([UNISWAP.v3QuoterV2, UNISWAP.v4Quoter].map((a) => a.toLowerCase()));

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
type Call = { to: Address; data: Hex; value?: bigint };
type Override = { address: Address; code?: Hex; balance?: bigint; stateDiff?: { slot: Hex; value: Hex }[] };

/**
 * Calls made by `who` one after the other, each on what the ones before it left behind, and nothing of it stays: for
 * the length of one read its address carries code that makes them, and tells of each what it used and what came back.
 */
export async function inOneRead(client: PublicClient, who: Address, calls: readonly Call[], more: { blockNumber?: bigint; overrides?: Override[] } = {}): Promise<{ used: bigint; ok: boolean; data: Hex }[]> {
  const M = 0x40000;
  let code = push(M), at = 0;
  for (const { to, data, value = 0n } of calls) {
    const n = size(data);
    code += `${push(n)}${push(at)}${push(0)}375a${push(0)}${push(0)}${push(n)}${push(0)}${push(value)}73${to.slice(2)}5af1`  // copy its data in, gas, call
      + "5a82038352" + `82${push(32)}0152` + "50"                       // gas used, whether it worked
      + `3d81${push(64)}0152` + `3d${push(0)}82${push(96)}013e`          // how much came back, and what
      + `3d01${push(96)}01`;
    at += n;
  }
  code += `${push(M)}9003${push(M)}f3`;
  const { data: out = "0x" } = await client.call({
    to: who, data: concatHex(calls.map((c) => c.data)), gas: 29_900_000n, ...(more.blockNumber === undefined ? {} : { blockNumber: more.blockNumber }),
    stateOverride: [...(more.overrides ?? []).filter((o) => !same(o.address, who)), { ...more.overrides?.find((o) => same(o.address, who)), address: who, code: `0x${code}` }],
  });
  const word = (i: number) => BigInt(`0x${out.slice(2 + i * 2, 66 + i * 2)}`);
  let p = 0;
  return calls.map(() => {
    const [used, ok, n] = [word(p), word(p + 32) === 1n, Number(word(p + 64))], data = `0x${out.slice(194 + p * 2, 194 + (p + n) * 2)}` as Hex;
    p += 96 + n;
    return { used, ok, data };
  });
}

type Block = { stateOverrides?: Record<Address, { balance?: Hex; stateDiff?: Record<Hex, Hex> }>; calls: { from: Address; to: Address; data: Hex; value?: Hex }[] };
/** As a node answers it, but for the clock and the network fee: all blocks are run at those of the copy's last one. */
async function simulate(client: PublicClient, [{ blockStateCalls: blocks }, tag]: [{ blockStateCalls: Block[] }, string]): Promise<unknown> {
  const { number, timestamp } = await client.getBlock(tag === "latest" ? {} : { blockNumber: BigInt(tag) });
  const overrides = blocks.flatMap((b) => Object.entries(b.stateOverrides ?? {}).map(([address, o]) => ({ address: address as Address, ...(o.balance ? { balance: BigInt(o.balance) } : {}), stateDiff: Object.entries(o.stateDiff ?? {}).map(([slot, value]) => ({ slot: slot as Hex, value })) })));
  const calls = blocks.flatMap((b) => b.calls), done = await inOneRead(client, calls[0]!.from, calls.map((c) => ({ to: c.to, data: c.data, value: BigInt(c.value ?? 0) })), { blockNumber: number, overrides });
  return blocks.map((b, i) => ({
    number: numberToHex(number + BigInt(i + 1)), timestamp: numberToHex(timestamp + BigInt(i + 1)),
    calls: done.splice(0, b.calls.length).map((c) => ({ status: c.ok ? "0x1" : "0x0", returnData: c.data, gasUsed: numberToHex(c.used), logs: [], ...(c.ok ? {} : { error: { code: 3, message: "execution reverted", data: c.data } }) })),
  }));
}

/** Hardhat has words of its own for a contract's "no". The worker goes by those of a real node, and takes others for no answer. */
function asANode(a: { error?: { message: string; data?: { data?: Hex } } }): unknown {
  const data = a.error?.data?.data;
  return data === undefined || /out of gas/.test(a.error!.message) ? a : { ...a, error: { code: 3, message: "execution reverted", data } };
}

export async function openDoor(copyUrl: string): Promise<{ url: string; server: Server }> {
  const client = createPublicClient({ chain: robinhoodChain, transport: http(copyUrl, { timeout: 120_000, retryCount: 0 }) }) as PublicClient;
  type Question = { id: unknown; method: string; params: unknown[] };
  let line: Promise<unknown> = Promise.resolve();
  const one = (q: Question): Promise<unknown> => (/^eth_(call|simulateV1|estimateGas)$/.test(q.method) ? (line = line.catch(() => {}).then(() => ask(q))) : ask(q));
  const ask = async (q: Question): Promise<unknown> => {
    if (q.method === "eth_call") q.params[0] = { gas: numberToHex(QUOTERS.has((q.params[0] as { to?: string }).to?.toLowerCase()) ? QUOTE_GAS : READ_GAS), ...(q.params[0] as object) };
    // Hardhat adds a gwei of its own to the network's fee, fifty times the fee itself, and the worker holds every trade against it.
    if (q.method === "eth_maxPriorityFeePerGas") return { jsonrpc: "2.0", id: q.id, result: "0x0" };
    if (q.method === "eth_gasPrice") return { jsonrpc: "2.0", id: q.id, result: numberToHex((await client.getBlock()).baseFeePerGas ?? 0n) };
    if (q.method === "eth_getLogs" && (q.params[0] as { address?: string }).address?.toLowerCase() === PONS_V2_FACTORY.toLowerCase()) return { jsonrpc: "2.0", id: q.id, result: [] };
    if (q.method !== "eth_simulateV1") return asANode(await (await fetch(copyUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(q) })).json());
    return simulate(client, q.params as never).then((result) => ({ jsonrpc: "2.0", id: q.id, result }), (e: Error) => ({ jsonrpc: "2.0", id: q.id, error: { code: -32000, message: e.message.slice(0, 300) } }));
  };
  const server = createServer(async (req, res) => {
    try {
      const q = JSON.parse(await readBody(req)) as Question | Question[];
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(Array.isArray(q) ? await Promise.all(q.map(one)) : await one(q)));
    } catch { res.statusCode = 502; res.end(); }
  });
  return { url: await listen(server), server };
}
