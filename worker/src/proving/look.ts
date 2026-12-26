/**
 * ONE LOOK AT THE CHAIN FOR ALL WAYS: price, liquidity and earnings of every pool on the list, in a single question, and
 * a glance at the last hundred blocks for pools that are not on it yet.
 *
 * IT HAS A LINE OF ITS OWN (`Line`): one address, one question at a time, at least a second apart, and so many a day at
 * most. It is not the address the agents use, so nothing here can take an answer from an agent. It only reads.
 */
import { decodeAbiParameters, decodeFunctionResult, encodeFunctionData, multicall3Abi } from "viem";
import { CASH, instrumentClassOf, MERRYMEN_TOKEN, UNISWAP } from "../../../packages/core/src/index";
import { STEADY_SWAP_GAS_UNITS } from "../execution-cost";
import { namedLikeACoin } from "../thrift";
import { depthOf, type Coin, type Look, type Seen } from "./market";
import { timeOf } from "./rules";

/** The free public address this reads from unless the house names another one. */
export const PROVING_RPC = "https://robinhood.drpc.org";
export const QUESTIONS_A_DAY = 3_000;
const GAP_MS = 1_000;

/** The chain said no to the call itself: a quote nobody can fill, a pool that is not there. An answer, not a fault. */
export class Refused extends Error {}
/** No answer was to be had. Ask again later. */
export class Unanswered extends Error {}
/** The question used up all the work one may cost, so there is no answer to any part of it. */
export class TooMuch extends Unanswered {}

export interface LineDeps { fetch: typeof fetch; now: () => number; sleep: (ms: number) => Promise<void> }

export class Line {
  private free = 0;
  private day = -1;
  private asked = 0;
  constructor(private readonly url: string, private readonly d: LineDeps, private readonly aDay = QUESTIONS_A_DAY) {}

  async ask(method: string, params: unknown[]): Promise<unknown> {
    let why = "", no = 0, much = 0;
    for (const pause of [0, 2_000, 6_000, 20_000]) {
      if (pause) await this.d.sleep(pause);
      await this.turn();
      let said: { result?: unknown; error?: { code?: number; message?: string } };
      try {
        const r = await this.d.fetch(this.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(30_000) });
        said = (await r.json()) as typeof said;
      } catch (e) { why = e instanceof Error ? e.name : "no answer"; continue; }
      if (said.result !== undefined && said.result !== null) return said.result;
      why = String(said.error?.message ?? "an empty answer").slice(0, 120);
      // Said twice before it is believed: a node that is behind says the same of a pool it has not met yet.
      if (/revert/i.test(why) && ++no >= 2) throw new Refused(why);
      if (/out of gas/i.test(why) && ++much >= 2) throw new TooMuch(why);
    }
    throw new Unanswered(why);
  }

  private async turn(): Promise<void> {
    const now = this.d.now(), today = Math.floor(now / 86_400_000);
    if (today !== this.day) { this.day = today; this.asked = 0; }
    if (this.asked >= this.aDay) throw new Unanswered("today's questions are used up");
    this.asked += 1;
    const at = Math.max(now, this.free);
    this.free = at + GAP_MS;
    if (at > now) await this.d.sleep(at - now);
  }
}

const MULTICALL3 = "0xcA11bde05977b3631167028862bE2a173976CA11";
type Call = readonly [to: string, data: string];
const hex = (n: number) => `0x${n.toString(16)}`;
/** The `i`-th word of an answer. */
const word = (data: string | null, i = 0): bigint => (data && data.length >= 66 + 64 * i ? BigInt(`0x${data.slice(2 + 64 * i, 66 + 64 * i)}`) : 0n);
const addressIn = (data: string | null): string => `0x${word(data).toString(16).padStart(40, "0")}`;
const arg = (x: string | number) => (typeof x === "number" ? x.toString(16) : x.slice(2).toLowerCase()).padStart(64, "0");

/** Many small questions as one. Null where one of them was refused. */
export async function together(line: Line, calls: readonly Call[], block: number | "latest"): Promise<(string | null)[]> {
  const data = encodeFunctionData({ abi: multicall3Abi, functionName: "aggregate3", args: [calls.map(([to, callData]) => ({ target: to as `0x${string}`, allowFailure: true, callData: callData as `0x${string}` }))] });
  const said = await line.ask("eth_call", [{ to: MULTICALL3, data }, block === "latest" ? block : hex(block)]);
  return decodeFunctionResult({ abi: multicall3Abi, functionName: "aggregate3", data: said as `0x${string}` }).map((r) => (r.success && r.returnData.length >= 66 ? r.returnData : null));
}

/**
 * The same questions to many strangers at once, a row of answers each. ANY OF THEM MAY BE MADE TO USE UP THE WORK OF THE
 * WHOLE QUESTION: then there is no answer at all, or those behind it seem to have said nothing. So one that was too much
 * is asked again in halves, and whoever left something unsaid behind another who did is asked again without that one.
 */
async function each(line: Line, strangers: readonly (readonly Call[])[], block: number): Promise<(string | null)[][]> {
  let said: (string | null)[], at = 0;
  try { said = await together(line, strangers.flat(), block); } catch (e) {
    if (!(e instanceof TooMuch)) throw e;
    if (strangers.length === 1) return [strangers[0]!.map(() => null)];
    const half = strangers.length >> 1;
    return [...(await each(line, strangers.slice(0, half), block)), ...(await each(line, strangers.slice(half), block))];
  }
  const rows = strangers.map((s) => said.slice(at, (at += s.length))), first = rows.findIndex((r) => r.includes(null));
  const again = rows.flatMap((r, i) => (first >= 0 && i > first && r.includes(null) ? [i] : []));
  if (again.length) (await each(line, again.map((i) => strangers[i]!), block)).forEach((r, k) => { rows[again[k]!] = r; });
  return rows;
}

const SLOT0 = "0x3850c7bd", LIQUIDITY = "0x1a686502", EARNED0 = "0xf3058399", EARNED1 = "0x46141319", TOKEN0 = "0x0dfe1681", TOKEN1 = "0xd21220a7", FEE = "0xddca3f43";
/** What every look asks besides the pools: the block's number and time, the network's price for a unit of work, and the ether pool. */
const ETHER_POOL = "0x69bfaf19c9f377bb306a89aed9f6b07e2c1a8d9a";
const ABOUT: readonly Call[] = [
  ["0x0000000000000000000000000000000000000064", "0xa3b1b31d"], // ArbSys.arbBlockNumber: Multicall3's own answer is the parent chain's
  [MULTICALL3, "0x0f28c97d"], // getCurrentBlockTimestamp
  ["0x000000000000000000000000000000000000006c", "0x41b247a8"], // ArbGasInfo.getPricesInWei: block.basefee reads as 0 in a call
  [ETHER_POOL, SLOT0],
];
const WETH = CASH.WETH.toLowerCase(), USDG = CASH.USDG.toLowerCase();
/** What one trade of ours is charged for of the network's work, measured, and a tenth on top for whoever carries it there. */
const WORK = Number(STEADY_SWAP_GAS_UNITS), CARRIED = 1.1;

const digits = (x: number) => Number(x.toPrecision(12));
const seenIn = (slot0: string | null, liquidity: string | null, earned0: string | null, earned1: string | null): Seen | null => {
  const root = Number(word(slot0)) / 2 ** 96;
  return root > 0 ? [digits(root), digits(Number(word(liquidity))), digits(Number(word(earned0)) / 2 ** 128), digits(Number(word(earned1)) / 2 ** 128)] : null;
};
const fourOf = (pool: string): Call[] => [[pool, SLOT0], [pool, LIQUIDITY], [pool, EARNED0], [pool, EARNED1]];

/** The look `n`, read as the chain stood at `block`. */
export async function readLook(line: Line, n: number, coins: readonly Coin[], block: number | "latest"): Promise<Look> {
  const said = await together(line, [...ABOUT, ...coins.flatMap((c) => fourOf(c.pool))], block);
  const number = Number(word(said[0]!)), at = Number(word(said[1]!)), price = Number(word(said[2]!, 5)), root = Number(word(said[3]!)) / 2 ** 96;
  if (!number || !at || !price || !root) throw new Unanswered("the block could not say when it was");
  const ether = digits((WETH < USDG ? root * root : 1 / (root * root)) * 1e12), seen = new Map<number, Seen>();
  coins.forEach((c, i) => { const s = seenIn(said[4 + 4 * i]!, said[5 + 4 * i]!, said[6 + 4 * i]!, said[7 + 4 * i]!); if (s) seen.set(c.id, s); });
  return { n, block: number, at, ether, gas: digits(WORK * price * 1e-18 * ether * CARRIED), seen };
}

const SWAP = "0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67";
/** The pools somebody traded in within the hundred blocks up to `block`: about ten seconds, as many as the free address reads at once. */
export async function tradedAround(line: Line, block: number): Promise<string[]> {
  const logs = (await line.ask("eth_getLogs", [{ topics: [SWAP], fromBlock: hex(block - 99), toBlock: hex(block) }])) as { address?: string }[];
  return [...new Set(logs.map((l) => String(l.address ?? "").toLowerCase()).filter((a) => /^0x[0-9a-f]{40}$/.test(a)))];
}

/** A pool that may go on the list, with how it stands at the block it was read at. Its age is not known yet. */
export type Paper = Omit<Coin, "id" | "born" | "supply"> & { seen: Seen };
export interface Papers { good: Paper[]; /** Addresses that will never be a coin against cash. */ never: string[] }

const PAPERS = [TOKEN0, TOKEN1, FEE, SLOT0, LIQUIDITY, EARNED0, EARNED1];
/** What stands behind these addresses: coins against dollars or ether, at least `minDepth` dollars deep. */
export async function papersOf(line: Line, addresses: readonly string[], about: Pick<Look, "block" | "ether">, minDepth: number): Promise<Papers> {
  const good: Paper[] = [], never: string[] = [];
  for (let from = 0; from < addresses.length; from += 100) {
    const some = addresses.slice(from, from + 100), said = await each(line, some.map((a) => PAPERS.map((d): Call => [a, d])), about.block);
    some.forEach((pool, i) => {
      const at = (k: number) => said[i]![k]!, t0 = addressIn(at(0)), t1 = addressIn(at(1)), fee = Number(word(at(2)));
      const cashFirst = t0 === WETH || t0 === USDG, token = cashFirst ? t1 : t0, cash = cashFirst ? t0 : t1;
      if (!at(0) || !at(1) || !(fee > 0) || (cash !== WETH && cash !== USDG) || token === WETH || token === USDG || instrumentClassOf(token) !== "memecoin" || token === MERRYMEN_TOKEN.address.toLowerCase()) return void never.push(pool);
      const seen = seenIn(at(3), at(4), at(5), at(6)), keeps = Number((word(at(3), 5) >> (cashFirst ? 0n : 4n)) & 15n);
      if (!seen) return;
      const paper: Paper = { pool, token, cashFirst, weth: cash === WETH, fee, part: keeps > 0 ? 1 - 1 / keeps : 1, seen };
      if (depthOf({ n: 0, at: 0, gas: 0, ...about, seen: new Map([[0, seen]]) }, { ...paper, id: 0, born: null, supply: null }) >= minDepth) good.push(paper);
    });
  }
  return { good, never };
}

const textIn = (data: string | null): string | null => { try { return data ? String(decodeAbiParameters([{ type: "string" }], data as `0x${string}`)[0]) : null; } catch { return null; } };
/** Is it the exchange's own pool, and is it a coin by its name? One that does not say both its names is left alone, as the agents leave it. With how much of the coin there is. */
export async function provenOf(line: Line, papers: readonly Paper[], block: number): Promise<{ good: (Paper & { supply: number | null })[]; never: string[] }> {
  const good: (Paper & { supply: number | null })[] = [], never: string[] = [];
  for (let from = 0; from < papers.length; from += 100) {
    const some = papers.slice(from, from + 100);
    const said = await each(line, some.map((p): Call[] => [[UNISWAP.v3Factory, `0x1698ee82${arg(p.token)}${arg(p.weth ? WETH : USDG)}${arg(p.fee)}`], [p.token, "0x18160ddd"], [p.token, "0x95d89b41"], [p.token, "0x06fdde03"]]), block);
    some.forEach((p, i) => {
      const at = (k: number) => said[i]![k]!, supply = Number(word(at(1))), symbol = textIn(at(2)), name = textIn(at(3));
      if (addressIn(at(0)) !== p.pool || symbol === null || name === null || !namedLikeACoin({ symbol, name })) never.push(p.pool);
      else good.push({ ...p, supply: supply > 0 ? supply : null });
    });
  }
  return { good, never };
}

/** How far back in blocks it is asked whether a pool was there: from five minutes to about fifty days, each step a twentieth further. */
const BACK = Array.from({ length: 202 }, (_, k) => Math.round(2_500 * 1.05 ** k));
/**
 * SINCE WHEN IS EACH POOL SURELY THERE? Found by halving, all pools at once where they meet. The answer is a moment at
 * which it was there, never one before it: a pool may be up to a twentieth older than it is taken for, never younger.
 * Past fifty days nobody asks further.
 */
export async function bornOf(line: Line, pools: readonly string[], now: Pick<Look, "block" | "at">): Promise<Map<string, number>> {
  const born = new Map(pools.map((p) => [p, now.at])), left = new Map(pools.map((p) => [p, { there: -1, gone: BACK.length, next: BACK.length - 1 }]));
  while (left.size) {
    const step = [...left.values()][0]!.next, some = [...left].filter(([, s]) => s.next === step).slice(0, 200), block = now.block - BACK[step]!;
    const said = block > 0 ? await together(line, [ABOUT[1]!, ...some.map(([p]): Call => [p, SLOT0])], block).catch((e) => { if (e instanceof Refused) return []; throw e; }) : [];
    const at = Number(word(said[0] ?? null));
    some.forEach(([pool, s], i) => {
      if (at && word(said[i + 1] ?? null) > 0n) { born.set(pool, at); s.there = step; } else s.gone = step;
      if (s.gone - s.there <= 1) left.delete(pool); else s.next = Math.floor((s.there + s.gone) / 2);
    });
  }
  return born;
}

/** The block that stood at the time of look `n`, as far as the blocks can say whose times are known. The chain makes eight to ten a second. */
export function blockNear(n: number, known: readonly Pick<Look, "block" | "at">[]): number {
  const t = timeOf(n), all = [...known].sort((a, b) => a.at - b.at), later = all.findIndex((x) => x.at >= t);
  const b = all[later < 0 ? all.length - 1 : Math.max(1, later)] ?? all[0]!, a = all[all.indexOf(b) - 1] ?? b;
  const pace = b.at > a.at ? (b.block - a.block) / (b.at - a.at) : 9;
  return Math.round(b.block - (b.at - t) * pace);
}
/** Find that block and read it. A guess that is more than a minute off is made again from what it taught. */
export async function readPast(line: Line, n: number, coins: readonly Coin[], known: Pick<Look, "block" | "at">[]): Promise<Look> {
  for (let k = 0; ; k++) {
    const look = await readLook(line, n, coins, blockNear(n, known));
    known.push({ block: look.block, at: look.at });
    if (Math.abs(look.at - timeOf(n)) <= 60 || k === 3) return look;
  }
}
