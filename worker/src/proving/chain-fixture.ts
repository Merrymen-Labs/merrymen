/**
 * FOR THE TESTS ONLY: a chain that is made up, and the proving ground run against it (ground.test.ts on sqlite,
 * store.postgres.test.ts on Postgres). Nothing that runs imports this.
 */
import { decodeFunctionData, encodeAbiParameters, encodeFunctionResult, multicall3Abi } from "viem";
import { CASH, STOCK_TOKENS, UNISWAP } from "../../../packages/core/src/index";
import type { Db } from "../db";
import type { Trade } from "./book";
import { flip } from "./gate";
import { Ground, type Known } from "./ground";
import { Line } from "./look";
import { bought, sold, type Coin, type Look } from "./market";
import { lookAt, RULES, wayId } from "./rules";
import { lookOf, readPage, saveBatch, type Batch, type KeptLook, type Way } from "./store";

export const START = 1_798_200_000, HEAD = 146_000_000;
const PACE = 9, WETH = CASH.WETH.toLowerCase(), USDG = CASH.USDG.toLowerCase();
const word = (x: bigint | number) => BigInt(typeof x === "number" ? Math.floor(x) : x).toString(16).padStart(64, "0");
const address = (n: number, kind: string) => `0x${kind.repeat(4)}${n.toString(16).padStart(36, "0")}`;

interface Pool { pool: string; token: string; cash: string; fee: number; born: number; deep: number; aDay: number; symbol?: string; false?: boolean }
/** Ten coins of different size and age, and four things that are none. */
export const POOLS: Pool[] = [
  ...Array.from({ length: 10 }, (_, i): Pool => ({ pool: address(i + 1, "a"), token: address(i + 1, i % 3 ? "1" : "f"), cash: i % 2 ? WETH : USDG, fee: [3_000, 10_000, 3_000, 500][i % 4]!, born: START - [60, 40, 20, 9, 8, 100, 4, 30, 5, 2][i]! * 86_400, deep: 30_000 + 12_000 * i, aDay: i < 5 ? 260_000 : 9_000 })),
  { pool: address(20, "a"), token: address(20, "2"), cash: USDG, fee: 3_000, born: START - 9e6, deep: 4_000, aDay: 5_000 },
  { pool: address(21, "a"), token: STOCK_TOKENS[0]!.address.toLowerCase(), cash: USDG, fee: 3_000, born: START - 9e6, deep: 90_000, aDay: 5_000 },
  { pool: address(22, "a"), token: address(22, "2"), cash: USDG, fee: 100, born: START - 9e6, deep: 90_000, aDay: 5_000, symbol: "USDe" },
  { pool: address(23, "a"), token: address(23, "2"), cash: USDG, fee: 3_000, born: START - 9e6, deep: 90_000, aDay: 5_000, false: true },
];

/** A chain of nine blocks a second whose prices stand still between two looks. */
export class Chain {
  asked: string[] = [];
  /** So many questions from now on are refused; and the node that says what is newest is so many seconds behind. */
  down = 0;
  behind = 0;
  /** Contracts that use up all the work of a question they are asked in; and one that leaves nothing for those behind it. */
  burns = new Set<string>();
  starves = "";
  constructor(readonly clock: { ms: number }) {}
  timeOf = (block: number) => START + Math.floor((block - HEAD) / PACE);
  /** Square root of the price, liquidity, and the earnings of both sides, as the contract keeps them. */
  state(p: Pool, block: number) {
    const t = this.timeOf(block), n = lookAt(t), i = POOLS.indexOf(p);
    if (t < p.born) return null;
    const dip = (n + i * 97) % 260, price = 0.002 * (1 + i) * Math.exp(0.02 * Math.sin(n / (9 + i)) + 0.03 * (flip(i, n) - 0.5)) * (dip < 30 ? 1 - 0.011 * dip : 0.7 + 0.3 * Math.min(1, (dip - 30) / 40));
    const unit = p.cash === WETH ? 1_600e-18 : 1e-6, cashFirst = p.cash < p.token, raw = (price * 1e-18) / unit, root = cashFirst ? 1 / Math.sqrt(raw) : Math.sqrt(raw);
    const root0 = cashFirst ? 1 / Math.sqrt((0.002 * (1 + i) * 1e-18) / unit) : Math.sqrt((0.002 * (1 + i) * 1e-18) / unit), L = cashFirst ? (p.deep / unit) * root0 : p.deep / unit / root0;
    const share = ((n - lookAt(p.born)) * (p.aDay / 360) * (p.fee / 1e6) * 0.75) / 2 / L, cash = share / unit, coins = share / (0.002 * (1 + i) * 1e-18);
    return { root, L, earned: cashFirst ? [cash, coins] : [coins, cash], cashFirst };
  }
  one(to: string, data: string, block: number): string | null {
    const sig = data.slice(0, 10), t = this.timeOf(block), p = POOLS.find((x) => x.pool === to), of = POOLS.find((x) => x.token === to);
    if (to.endsWith("0064") && sig === "0xa3b1b31d") return word(block);
    if (sig === "0x0f28c97d") return word(t);
    if (to.endsWith("006c") && sig === "0x41b247a8") return [0, 0, 0, 0, 0, 20_000_000].map(word).join("");
    if (to === "0x69bfaf19c9f377bb306a89aed9f6b07e2c1a8d9a") return word(BigInt(Math.floor(Math.sqrt(1_600e-12) * 2 ** 48)) << 48n);
    if (to === UNISWAP.v3Factory.toLowerCase()) { const pool = POOLS.find((x) => !x.false && data.includes(x.token.slice(2)) && data.includes(x.cash.slice(2)) && data.endsWith(word(x.fee))); return word(BigInt(pool?.pool ?? 0)); }
    if (of) return sig === "0x18160ddd" ? word(10n ** 27n) : encodeAbiParameters([{ type: "string" }], [of.symbol ?? "COIN"]).slice(2);
    const s = p && this.state(p, block);
    if (!p || !s) return null;
    if (sig === "0x0dfe1681") return word(BigInt(s.cashFirst ? p.cash : p.token));
    if (sig === "0xd21220a7") return word(BigInt(s.cashFirst ? p.token : p.cash));
    if (sig === "0xddca3f43") return word(p.fee);
    if (sig === "0x3850c7bd") return [BigInt(Math.floor(s.root * 2 ** 40)) << 56n, 0, 0, 0, 0, 68, 1].map(word).join("");
    if (sig === "0x1a686502") return word(BigInt(Math.floor(s.L)));
    return word(BigInt(Math.floor(s.earned[sig === "0xf3058399" ? 0 : 1]! * 2 ** 60)) << 68n);
  }
  fetch = (async (_url: string, init: { body: string }) => {
    const { method, params } = JSON.parse(init.body) as { method: string; params: [Record<string, string>, string] };
    this.clock.ms += 150;
    this.asked.push(method);
    const say = (x: object) => ({ json: async () => x }) as Response, now = HEAD + Math.floor((this.clock.ms / 1000 - START) * PACE);
    if (this.down-- > 0) return say({ error: { code: 429, message: "too many" } });
    if (method === "eth_getLogs") { const from = parseInt(params[0].fromBlock!, 16); return say({ result: POOLS.filter((p) => flip(from, POOLS.indexOf(p)) < 0.4 && this.state(p, from)).map((p) => ({ address: p.pool })) }); }
    const block = params[1] === "latest" ? now - this.behind * PACE : parseInt(params[1], 16);
    if (block > now) return say({ error: { code: -32_000, message: "header not found" } });
    const { to, data } = params[0] as { to: string; data: `0x${string}` };
    if (to.toLowerCase() === UNISWAP.v3QuoterV2.toLowerCase()) {
      const w = (i: number) => data.slice(10 + 64 * i, 74 + 64 * i), from = `0x${w(0).slice(24)}`, into = `0x${w(1).slice(24)}`, p = POOLS.find((x) => (x.token === from && x.cash === into) || (x.token === into && x.cash === from))!, s = this.state(p, block)!;
      const c = { id: 1, cashFirst: s.cashFirst, weth: p.cash === WETH, fee: p.fee } as Coin, l = { ether: 1_600, seen: new Map([[1, [s.root, s.L, 0, 0]]]) } as unknown as Look, amount = Number(BigInt(`0x${w(2)}`)), unit = c.weth ? 1_600e-18 : 1e-6, leg = c.weth ? 1 - 0.0005 : 1;
      return say({ result: `0x${word(from === p.cash ? bought(l, c, (amount * unit) / leg) : sold(l, c, amount) / unit / leg)}${word(0)}` });
    }
    const [calls] = decodeFunctionData({ abi: multicall3Abi, data }).args as unknown as [{ target: string; callData: string }[]];
    // As the chain's own nodes say it: a contract that never stops, asked three times or more, leaves no answer to anybody.
    if (calls.filter((c) => this.burns.has(c.target.toLowerCase())).length > 2) return say({ error: { code: -32_000, message: "out of gas" } });
    const spent = calls.findIndex((c) => c.target.toLowerCase() === this.starves);
    return say({ result: encodeFunctionResult({ abi: multicall3Abi, functionName: "aggregate3", result: calls.map((c, i) => { const x = spent >= 0 && i >= spent ? null : this.one(c.target.toLowerCase(), c.callData, block); return { success: x !== null, returnData: `0x${x ?? ""}` as `0x${string}` }; }) }) });
  }) as unknown as typeof fetch;
}
export const lineOf = (chain: Chain, clock: { ms: number }, aDay?: number) => new Line("https://chain.test", { fetch: chain.fetch, now: () => clock.ms, sleep: async (ms) => { clock.ms += ms; } }, aDay);

export async function known(db: Db): Promise<Known> {
  const all = async <T>(asked: Parameters<typeof readPage>[1], before: (string | number)[], next: (x: T) => string | number) => { const out: T[] = []; for (let after = before; ; ) { const rows = (await readPage(db, asked, after)) as T[]; out.push(...rows); if (!rows.length) return out; after = [...before.slice(0, -1), next(rows.at(-1)!)]; } };
  const trades: Trade[] = [];
  for (const r of RULES) trades.push(...(await all<Trade>("trades", [wayId(r), -1], (t) => t.no)));
  return { trades, coins: await all<Coin>("coins", [0], (c) => c.id), ways: await all<Way>("ways", [""], (w) => w.way), looks: (await all<KeptLook>("looks", [0], (l) => l.n)).map((l) => ({ ...lookOf(l), judged: l.judged })) };
}
class Killed extends Error {}
/** So many looks from the first start on. `kill` says before and after every save and at every question whether the process is stopped there; then a new one takes up from the tables. `begun`: the ways were asked at a look already. */
export async function live(db: Db, looks: number, kill: (begun: boolean) => boolean = () => false) {
  const clock = { ms: START * 1_000 }, said: string[] = [], last = lookAt(START) + looks;
  let begun = false, stops = 0;
  const chain = new Chain(clock), real = chain.fetch;
  chain.fetch = (async (...a: Parameters<typeof fetch>) => { if (kill(begun)) throw new Killed(); return real(...a); }) as typeof fetch;
  for (;;) {
    // A stop is no answer the line may ask for again: it goes through everything, as the end of a process does.
    let dead = false;
    const line = lineOf(chain, clock), ask = line.ask.bind(line);
    line.ask = async (m, p) => { if (dead) throw new Killed(); try { return await ask(m, p); } catch (e) { throw dead ? new Killed() : e; } };
    const guarded = chain.fetch, stop = () => { dead = true; stops++; return new Killed(); };
    chain.fetch = (async (...a: Parameters<typeof fetch>) => { try { return await guarded(...a); } catch (e) { if (e instanceof Killed) stop(); throw e; } }) as typeof fetch;
    (line as unknown as { d: { fetch: typeof fetch } }).d.fetch = (...a) => chain.fetch(...a);
    const save = async (b: Batch) => { if (dead || kill(begun)) throw stop(); await saveBatch(db, b); if (b.look) begun = true; if (kill(begun)) throw stop(); };
    try {
      const g = new Ground(await known(db), { line, save, now: () => clock.ms, sleep: async (ms) => { clock.ms += Math.max(0, ms); }, say: (x) => said.push(x), trees: { base: 0.05, rate: 1, trees: [[[0]]] } });
      await g.prepare();
      while (g.next <= last) await g.pass();
      return { db, chain, clock, stops, said };
    } catch (e) {
      chain.fetch = guarded;
      if (!(e instanceof Killed)) throw e;
    }
  }
}
